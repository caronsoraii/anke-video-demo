import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createNgaLinkManager } from "./server-nga-link.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, "..");

// 图片导出时，当前页面会话绑定的本地图片会转成 data URL 随请求提交；只给 /api/export 放宽上限。
const EXPORT_BODY_LIMIT = 160 * 1024 * 1024;

// W7h：NGA 正文图片代理的固定安全边界。全部是模块常量，不能由 options 或 query 覆盖。
export const NGA_IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const NGA_IMAGE_DEFAULT_TIMEOUT_MS = 15000;
export const NGA_IMAGE_MAX_CONCURRENT = 2;
// W8：链接导入 API 只收小 JSON；不提供任意 URL/host/路径参数。
const NGA_LINK_REQUEST_LIMIT = 16 * 1024;
const NGA_IMAGE_HOST = "img.nga.cn";
const NGA_IMAGE_MAX_REDIRECTS = 3;
const NGA_IMAGE_MAX_URL_LENGTH = 2048;
// 仅做 HTTP 头兼容：NGA 图片站对非浏览器 UA 返回 567（W7p 实测 Chrome UA 的图片 GET 200）。
// 不携带 Referer、Cookie 或登录态，不构造 rand，不绕过 403/验证码。
export const NGA_IMAGE_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const NGA_IMAGE_MEDIA_TYPE = /^image\/[a-z0-9!#$&^_.+-]+$/i;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml"
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

function safeName(title) {
  const cleaned = String(title || "安科短片").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 36);
  return cleaned || "安科短片";
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("提交的数据过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// 白名单只认 img.nga.cn；拒绝相对地址、凭据、非默认端口与非 http(s)。
function validateNgaImageUrl(value) {
  const invalid = (status, message) => ({ ok: false, status, message });
  if (typeof value !== "string" || !value || value.length > NGA_IMAGE_MAX_URL_LENGTH) {
    return invalid(400, "图片地址无效：缺少 url，或完整地址超过 2048 个字符。");
  }
  if (/[\u0000-\u0020\u007f]/.test(value) || !/^https?:\/\//i.test(value)) {
    return invalid(400, "图片地址无效：只接受 https://img.nga.cn 开头的完整绝对地址。");
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return invalid(400, "图片地址无效：无法解析这个绝对地址。");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return invalid(403, "图片地址不在允许范围内：只接受 http(s) 地址。");
  }
  const authority = value.slice(value.indexOf("://") + 3).split(/[/?#\\]/, 1)[0];
  if (authority.includes("@") || url.username !== "" || url.password !== "") {
    return invalid(403, "图片地址不在允许范围内：不接受带用户信息的地址。");
  }
  if (url.hostname !== NGA_IMAGE_HOST) {
    return invalid(403, "图片地址不在允许范围内：hostname 必须严格等于 img.nga.cn。");
  }
  if (url.port !== "") {
    return invalid(403, "图片地址不在允许范围内：不接受非默认端口。");
  }
  return { ok: true, url };
}

// 同源证据：Origin（有则必须等于由 Host 推出的 http://<host>）或 Sec-Fetch-Site: same-origin。
// 两者都缺失、或任何一个出现但不合格都拒绝；同源 Referer 不能作为唯一放行依据。
function hasSameOriginEvidence(req) {
  const origin = req.headers.origin;
  const fetchSite = req.headers["sec-fetch-site"];
  if (origin === undefined && fetchSite === undefined) return false;
  if (origin !== undefined) {
    const host = req.headers.host;
    if (typeof origin !== "string" || typeof host !== "string" || !host) return false;
    if (origin !== `http://${host.toLowerCase()}`) return false;
  }
  if (fetchSite !== undefined && String(fetchSite).trim().toLowerCase() !== "same-origin") return false;
  return true;
}

function abortError() {
  const error = new Error("请求已中止");
  error.name = "AbortError";
  return error;
}

// 即使注入的 fake fetch 不响应 AbortSignal，客户端也能按超时/取消退出并释放并发槽。
function waitWithAbort(promise, signal) {
  if (signal.aborted) {
    Promise.resolve(promise).catch(() => {});
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      settle(value);
    };
    const onAbort = () => finish(reject, abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    Promise.resolve(promise).then((value) => finish(resolve, value), (error) => finish(reject, error));
  });
}

function waitForResponseDrain(res, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    let settled = false;
    const cleanup = () => {
      signal.removeEventListener("abort", onAbort);
      res.off("drain", onDrain);
      res.off("close", onClose);
    };
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      settle(value);
    };
    const onAbort = () => finish(reject, abortError());
    const onDrain = () => finish(resolve);
    const onClose = () => finish(reject, new Error("连接已关闭"));
    signal.addEventListener("abort", onAbort, { once: true });
    res.once("drain", onDrain);
    res.once("close", onClose);
  });
}

async function discardResponseBody(response) {
  try {
    await response?.body?.cancel();
  } catch {
    // 丢弃上游错误正文失败不影响对客户端的错误响应。
  }
}

/**
 * 本地演示服务：只监听回环地址；导出脚本从服务端启动，不接受任意命令或路径。
 */
export function createDemoServer(options = {}) {
  const root = path.resolve(options.root || DEFAULT_ROOT);
  const exportsDir = path.join(root, "exports");
  const jobsDir = path.join(exportsDir, "jobs");
  fs.mkdirSync(jobsDir, { recursive: true });
  const jobs = new Map();
  // W7h：仅供测试注入 fake fetch 与短超时。默认生产始终走 Node 内置 fetch；白名单/上限不是可注入项。
  const ngaImageFetch = typeof options.testOnlyNgaImageFetch === "function" ? options.testOnlyNgaImageFetch : globalThis.fetch;
  const injectedTimeout = Number(options.testOnlyNgaImageTimeoutMs);
  const ngaImageTimeoutMs = Number.isFinite(injectedTimeout) && injectedTimeout > 0 ? injectedTimeout : NGA_IMAGE_DEFAULT_TIMEOUT_MS;
  let ngaImageActive = 0;
  const ngaLink = createNgaLinkManager({
    testOnlyNgaLinkProfileDir: options.testOnlyNgaLinkProfileDir,
    testOnlyNgaLinkAcquirePage: options.testOnlyNgaLinkAcquirePage,
    testOnlyNgaLinkOpenBrowser: options.testOnlyNgaLinkOpenBrowser,
    testOnlyNgaLinkCloseBrowser: options.testOnlyNgaLinkCloseBrowser,
    testOnlyNgaLinkPageTimeoutMs: options.testOnlyNgaLinkPageTimeoutMs,
    testOnlyNgaLinkMinGapMs: options.testOnlyNgaLinkMinGapMs,
    testOnlyNgaLinkPollMs: options.testOnlyNgaLinkPollMs,
    testOnlyNgaLinkStablePolls: options.testOnlyNgaLinkStablePolls,
    testOnlyNgaLinkChromePath: options.testOnlyNgaLinkChromePath,
    ...(options.testOnlyNgaLinkChromium ? { chromium: options.testOnlyNgaLinkChromium } : {})
  });

  const NGA_LINK_JOB_ID = /^[0-9a-f]{16,32}$/;

  function sendNgaLinkResult(res, result) {
    if (!result || typeof result !== "object") return sendJson(res, 500, { ok: false, error: "链接导入服务返回了无效结果。" });
    const { status, ...body } = result;
    return sendJson(res, Number.isInteger(status) ? status : 200, body);
  }

  async function readNgaLinkJson(req) {
    const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      return { ok: false, status: 415, error: "链接导入 API 只接受 application/json 请求。" };
    }
    const declaredLength = Number(req.headers["content-length"]);
    if (Number.isFinite(declaredLength) && declaredLength > NGA_LINK_REQUEST_LIMIT) {
      return { ok: false, status: 413, error: "链接导入请求的数据过大。" };
    }
    let raw;
    try {
      raw = await readBody(req, NGA_LINK_REQUEST_LIMIT);
    } catch {
      return { ok: false, status: 400, error: "链接导入请求的数据无法读取或过大。" };
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return { ok: false, status: 400, error: "链接导入请求体必须是 JSON。" };
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, status: 400, error: "链接导入请求体必须是 JSON 对象。" };
    }
    return { ok: true, data };
  }

  function validJobId(value) {
    return typeof value === "string" && NGA_LINK_JOB_ID.test(value);
  }

  async function handleNgaLinkRoute(req, res, parsed) {
    if (!hasSameOriginEvidence(req)) {
      return sendJson(res, 403, { ok: false, error: "无法确认同源请求（缺少同源证据或来自其他站点）；请从本页面重试。" });
    }
    const sub = parsed.pathname.slice("/api/nga-link/".length);
    if (sub === "status") {
      if (req.method !== "GET") return sendJson(res, 405, { ok: false, error: "查询链接导入状态只支持 GET" });
      const ids = parsed.searchParams.getAll("jobId");
      if (ids.length !== 1 || !validJobId(ids[0])) return sendJson(res, 400, { ok: false, error: "缺少或无效的 jobId。" });
      for (const key of parsed.searchParams.keys()) {
        if (key !== "jobId") return sendJson(res, 400, { ok: false, error: "链接导入查询不接受 jobId 以外的参数。" });
      }
      return sendNgaLinkResult(res, ngaLink.jobStatus(ids[0]));
    }
    const allowed = new Set(["start", "next", "cancel", "browser/open", "browser/clear"]);
    if (!allowed.has(sub)) return sendJson(res, 404, { ok: false, error: "找不到链接导入接口。" });
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, error: "链接导入接口只支持 POST JSON" });
    const body = await readNgaLinkJson(req);
    if (!body.ok) return sendJson(res, body.status, { ok: false, error: body.error });
    if (sub === "start") {
      return sendNgaLinkResult(res, ngaLink.startJob({ url: body.data.url, startPage: body.data.startPage, endPage: body.data.endPage }));
    }
    if (sub === "browser/open") return sendNgaLinkResult(res, await ngaLink.openLoginBrowser());
    if (sub === "browser/clear") return sendNgaLinkResult(res, await ngaLink.clearLoginBrowser());
    if (!validJobId(body.data.jobId)) return sendJson(res, 400, { ok: false, error: "缺少或无效的 jobId。" });
    if (sub === "cancel") return sendNgaLinkResult(res, ngaLink.cancelJob(body.data.jobId));
    return sendNgaLinkResult(res, await ngaLink.nextPage(body.data.jobId));
  }

  async function proxyNgaImage(req, res, parsed) {
    if (!hasSameOriginEvidence(req)) {
      return sendJson(res, 403, { ok: false, error: "无法确认同源请求（缺少同源证据或来自其他站点）；请使用新版 Chrome/Edge 从本页面重试。" });
    }
    const values = parsed.searchParams.getAll("url");
    if (values.length !== 1) {
      return sendJson(res, 400, { ok: false, error: "请在查询参数 url 中提供一个完整的图片地址。" });
    }
    const rawUrl = values[0];
    const checked = validateNgaImageUrl(rawUrl);
    if (!checked.ok) return sendJson(res, checked.status, { ok: false, error: checked.message });
    if (ngaImageActive >= NGA_IMAGE_MAX_CONCURRENT) {
      return sendJson(res, 429, { ok: false, error: "同时拉取的正文图片已达 2 张上限，请稍后重试。" });
    }
    if (typeof ngaImageFetch !== "function") {
      return sendJson(res, 503, { ok: false, error: "当前 Node 不支持内置 fetch；请使用 Node 18 或更高版本。" });
    }
    ngaImageActive += 1;
    const controller = new AbortController();
    let timedOut = false;
    let clientGone = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ngaImageTimeoutMs);
    const onClientClose = () => {
      if (!res.writableEnded) {
        clientGone = true;
        controller.abort();
      }
    };
    res.once("close", onClientClose);
    try {
      let currentUrl = checked.url;
      let redirects = 0;
      let upstream = null;
      while (!upstream) {
        let response;
        try {
          const request = Promise.resolve().then(() => ngaImageFetch(currentUrl.href, {
            method: "GET",
            redirect: "manual",
            headers: { "User-Agent": NGA_IMAGE_USER_AGENT, "Accept": "image/*" },
            signal: controller.signal
          }));
          response = await waitWithAbort(request, controller.signal);
        } catch {
          if (clientGone) return;
          if (timedOut) return sendJson(res, 504, { ok: false, error: "拉取图片超时，请稍后重试。" });
          return sendJson(res, 502, { ok: false, error: "无法连接图片站，请检查网络后重试。" });
        }
        if (timedOut || controller.signal.aborted) {
          await discardResponseBody(response);
          if (!clientGone) return sendJson(res, 504, { ok: false, error: "拉取图片超时，请稍后重试。" });
          return;
        }
        if (!response || typeof response.status !== "number" || !response.headers) {
          await discardResponseBody(response);
          return sendJson(res, 502, { ok: false, error: "图片站返回了无法识别的响应，未取得图片。" });
        }
        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get("location");
          await discardResponseBody(response);
          if (!location) return sendJson(res, 502, { ok: false, error: "图片站返回了没有目标地址的跳转，无法继续。" });
          if (redirects >= NGA_IMAGE_MAX_REDIRECTS) {
            return sendJson(res, 502, { ok: false, error: `图片站跳转次数超过 ${NGA_IMAGE_MAX_REDIRECTS} 次，已停止。` });
          }
          let next;
          try {
            // 相对 Location 以当前 hop 为 base 解析，下一跳仍须通过同一白名单校验。
            next = new URL(location, currentUrl.href);
          } catch {
            return sendJson(res, 502, { ok: false, error: "图片站返回了无法解析的跳转地址，已停止。" });
          }
          const nextChecked = validateNgaImageUrl(next.href);
          if (!nextChecked.ok) return sendJson(res, 403, { ok: false, error: "图片站跳转到了不允许的地址，已拒绝且没有发出下一跳。" });
          currentUrl = nextChecked.url;
          redirects += 1;
          continue;
        }
        upstream = response;
      }

      const upstreamStatus = upstream.status;
      if (upstreamStatus !== 200) {
        await discardResponseBody(upstream);
        const status = upstreamStatus >= 400 && upstreamStatus <= 599 ? upstreamStatus : 502;
        return sendJson(res, status, { ok: false, error: `图片站返回 ${upstreamStatus}，未取得这张图片，请稍后重试。`, upstreamStatus });
      }
      const contentType = upstream.headers.get("content-type") || "";
      const mediaType = contentType.split(";")[0].trim().toLowerCase();
      if (!NGA_IMAGE_MEDIA_TYPE.test(mediaType)) {
        await discardResponseBody(upstream);
        return sendJson(res, 415, { ok: false, error: "图片站返回的不是 image/* 图片（或缺少类型），已拒绝，未下载。" });
      }
      const contentEncoding = upstream.headers.get("content-encoding");
      if (contentEncoding && contentEncoding.trim().toLowerCase() !== "identity") {
        await discardResponseBody(upstream);
        return sendJson(res, 502, { ok: false, error: "图片站返回了不支持的压缩编码，未接收图片。" });
      }
      const lengthHeader = upstream.headers.get("content-length");
      let expectedLength = null;
      if (lengthHeader !== null) {
        const trimmedLength = String(lengthHeader).trim();
        if (!/^\d+$/.test(trimmedLength) || !Number.isSafeInteger(Number(trimmedLength))) {
          await discardResponseBody(upstream);
          return sendJson(res, 502, { ok: false, error: "图片站返回的 Content-Length 无效，未接收图片。" });
        }
        expectedLength = Number(trimmedLength);
        if (expectedLength > NGA_IMAGE_MAX_BYTES) {
          await discardResponseBody(upstream);
          return sendJson(res, 413, { ok: false, error: "图片超过 20 MB 上限，未下载，未绑定。" });
        }
      }
      if (clientGone) return;
      if (timedOut) {
        await discardResponseBody(upstream);
        return sendJson(res, 504, { ok: false, error: "拉取图片超时，请稍后重试。" });
      }

      const outHeaders = {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      };
      // 只透传上游有效的 Content-Length，供客户端核对 blob.size；绝不添加 Content-Disposition。
      if (expectedLength !== null) outHeaders["Content-Length"] = String(expectedLength);
      res.writeHead(200, outHeaders);
      if (!upstream.body) {
        // 没有响应体：声明了非零长度则必为截断；否则按已结束的空响应处理（前端也会拒绝空图）。
        if (expectedLength !== null && expectedLength !== 0) res.destroy();
        else res.end();
        return;
      }
      const reader = upstream.body.getReader();
      let received = 0;
      let heldTail = null;
      try {
        while (true) {
          const { done, value } = await waitWithAbort(reader.read(), controller.signal);
          if (done) break;
          if (!value || value.byteLength === 0) continue;
          const nextSize = received + value.byteLength;
          // 已经发出 200 头后才发现越界或超出声明长度：立刻中断客户端连接，绝不把它当完整的 200 结束。
          if (nextSize > NGA_IMAGE_MAX_BYTES || (expectedLength !== null && nextSize > expectedLength)) {
            controller.abort();
            res.destroy();
            try { void reader.cancel().catch(() => {}); } catch {}
            return;
          }
          received = nextSize;
          // 只扣住最后 1 字节直到上游正常结束且长度核对通过：否则浏览器可能在收到恰好
          // Content-Length 字节时就先让 blob() 成功，而我们还不知道上游稍后会否报错/多给字节。
          // 同时至少先写出部分头/字节，避免“零字节关闭”被浏览器当作可自动重试的陈旧连接。
          if (heldTail) {
            if (!res.write(heldTail)) await waitForResponseDrain(res, controller.signal);
            heldTail = null;
          }
          if (value.byteLength > 1) {
            if (!res.write(value.subarray(0, value.byteLength - 1))) await waitForResponseDrain(res, controller.signal);
            heldTail = Buffer.from(value.subarray(value.byteLength - 1));
          } else {
            heldTail = Buffer.from(value);
          }
        }
      } catch {
        controller.abort();
        if (!res.destroyed) res.destroy();
        try { void reader.cancel().catch(() => {}); } catch {}
        return;
      }
      if (expectedLength !== null && received !== expectedLength) {
        // 上游提前结束/只给了部分字节：绝不能以正常 chunked 结束冒充成功。
        controller.abort();
        if (!res.destroyed) res.destroy();
        return;
      }
      if (heldTail && !res.write(heldTail)) await waitForResponseDrain(res, controller.signal);
      res.end();
    } finally {
      clearTimeout(timer);
      res.off("close", onClientClose);
      ngaImageActive -= 1;
    }
  }

  function serveFile(res, filePath, downloadName = null) {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return sendJson(res, 404, { ok: false, error: "找不到文件" });
    const ext = path.extname(filePath).toLowerCase();
    const headers = { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-cache", "Accept-Ranges": "bytes" };
    if (downloadName) headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`;
    const stat = fs.statSync(filePath);
    const range = res?.req?.headers?.range;
    if (range) {
      const m = range.match(/^bytes=(\d*)-(\d*)$/);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
        if (start <= end && start < stat.size) {
          res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": end - start + 1 });
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }
    }
    res.writeHead(200, { ...headers, "Content-Length": stat.size });
    fs.createReadStream(filePath).pipe(res);
  }

  async function startExport(req, res) {
    let project;
    try {
      const raw = await readBody(req, EXPORT_BODY_LIMIT);
      project = JSON.parse(raw);
    } catch (error) {
      return sendJson(res, 400, { ok: false, error: `项目数据无法读取：${error.message}` });
    }
    if (!project || project.schema !== "dice-reel.project/0.1" || !Array.isArray(project.nodes)) {
      return sendJson(res, 400, { ok: false, error: "项目格式不受支持" });
    }
    const active = [...jobs.values()].filter((j) => j.status === "rendering").length;
    if (active >= 2) return sendJson(res, 429, { ok: false, error: "已有两个导出任务在进行，请稍候再试。" });
    const id = `${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
    const projectPath = path.join(jobsDir, `${id}.json`);
    const outPath = path.join(exportsDir, `${safeName(project.title)}-${id.slice(-4)}.mp4`);
    fs.mkdirSync(jobsDir, { recursive: true });
    fs.writeFileSync(projectPath, JSON.stringify(project, null, 2), "utf8");
    const job = { id, status: "rendering", progress: 0, title: project.title || "未命名安科", startedAt: Date.now(), download: null, error: null };
    jobs.set(id, job);
    const width = [1920, 1280].includes(Number(project.export?.width)) ? Number(project.export.width) : 1920;
    const height = Math.round(width * 9 / 16);
    const fps = [24, 30].includes(Number(project.export?.fps)) ? Number(project.export.fps) : 30;
    const script = path.join(root, "scripts", "render-video.mjs");
    const child = spawn(process.execPath, [script, "--project", projectPath, "--out", outPath, "--width", String(width), "--height", String(height), "--fps", String(fps)], {
      cwd: root,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stderr = "";
    let buffer = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        const m = line.match(/^PROGRESS\s+([\d.]+)/);
        if (m) job.progress = Math.max(0, Math.min(1, Number(m[1])));
      }
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-6000);
    });
    child.on("error", (error) => {
      job.status = "failed";
      job.error = `无法启动渲染进程：${error.message}`;
    });
    child.on("close", (code) => {
      if (code === 0 && fs.existsSync(outPath)) {
        job.status = "done";
        job.progress = 1;
        job.download = `/exports/${path.basename(outPath)}`;
        job.finishedAt = Date.now();
      } else {
        job.status = "failed";
        job.error = `渲染失败（退出码 ${code}）。${stderr.split(/\r?\n/).filter(Boolean).slice(-2).join(" ")}`.slice(0, 500);
        job.finishedAt = Date.now();
      }
    });
    return sendJson(res, 202, { ok: true, job: { id: job.id, status: job.status, progress: 0 } });
  }

  const server = http.createServer(async (req, res) => {
    res.req = req;
    try {
      const parsed = new URL(req.url, "http://127.0.0.1");
      const pathname = parsed.pathname;
      if (pathname.startsWith("/api/nga-link/")) return await handleNgaLinkRoute(req, res, parsed);
      if (pathname === "/api/nga-image") {
        if (req.method !== "GET") return sendJson(res, 405, { ok: false, error: "拉取正文图片代理只支持 GET" });
        return await proxyNgaImage(req, res, parsed);
      }
      if (req.method === "GET" && pathname === "/api/health") return sendJson(res, 200, { ok: true, name: "骰幕 · 安科视频工坊", version: "0.1.0", demo: "M0" });
      if (req.method === "POST" && pathname === "/api/export") return await startExport(req, res);
      if (req.method === "GET" && pathname.startsWith("/api/export/")) {
        const job = jobs.get(pathname.slice("/api/export/".length));
        if (!job) return sendJson(res, 404, { ok: false, error: "找不到导出任务" });
        return sendJson(res, 200, { ok: true, job });
      }
      if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { ok: false, error: "不支持的请求方法" });
      if (pathname === "/") return serveFile(res, path.join(root, "src", "web", "index.html"));
      if (pathname === "/export.html") return serveFile(res, path.join(root, "src", "web", "export.html"));
      if (pathname === "/favicon.ico") {
        res.writeHead(204);
        return res.end();
      }
      if (pathname.startsWith("/src/web/") || pathname.startsWith("/src/core/")) {
        let decoded;
        try {
          decoded = decodeURIComponent(pathname);
        } catch {
          return sendJson(res, 400, { ok: false, error: "路径格式错误" });
        }
        const full = path.resolve(root, `.${decoded}`);
        const allowed = `${path.join(root, "src")}${path.sep}`;
        if (!full.startsWith(allowed)) return sendJson(res, 403, { ok: false, error: "拒绝访问" });
        return serveFile(res, full);
      }
      if (pathname.startsWith("/exports/")) {
        let decoded;
        try {
          decoded = decodeURIComponent(pathname);
        } catch {
          return sendJson(res, 400, { ok: false, error: "导出文件名编码不合法" });
        }
        const prefix = "/exports/";
        const name = decoded.startsWith(prefix) ? decoded.slice(prefix.length) : "";
        // 只允许 exports 目录内的平铺文件名；分隔符、空字节都拒绝，避免路径穿越。
        if (!name || /[\/\\\u0000]/.test(name) || !/\.(mp4|json|png|jpg|jpeg|webp|mp3|wav)$/iu.test(name)) return sendJson(res, 400, { ok: false, error: "导出文件名不合法" });
        const full = path.join(exportsDir, name);
        const download = parsed.searchParams.get("download") === "1" ? name : null;
        return serveFile(res, full, download);
      }
      return sendJson(res, 404, { ok: false, error: "页面不存在" });
    } catch (error) {
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: `服务端错误：${error.message}` });
      else res.destroy();
    }
  });
  server.jobs = jobs;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const portArg = process.argv.indexOf("--port");
  const port = portArg >= 0 ? Number(process.argv[portArg + 1]) : 4316;
  const server = createDemoServer();
  server.listen(port, "127.0.0.1", () => {
    console.log(`骰幕演示已就绪：http://127.0.0.1:${port}`);
  });
}
