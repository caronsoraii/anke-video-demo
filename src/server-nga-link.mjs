// W8：NGA 链接导入的服务端状态机（CDP 专用 Chrome → page.goto → 等站点自己渲染 → page.content）。
// 这里只负责导航/等待/任务状态与登录浏览器生命周期；逐页 DOMParser/extractBlocks 与事务提交在前端。
// 不读 Cookie 库、不调用 cookies()/storageState()，不记录页面内容，不落盘页面。

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chromium as defaultChromium } from "playwright-core";
import {
  NGA_LINK_HOST,
  parseNgaLink,
  validateNgaRange,
  buildNgaLinkPlan
} from "./core/nga-link.js";

export const NGA_LINK_CDP_PORT = 9333;
export const NGA_LINK_CDP_ENDPOINT = `http://127.0.0.1:${NGA_LINK_CDP_PORT}`;
export const NGA_LINK_PAGE_TIMEOUT_MS = 15000;
export const NGA_LINK_MIN_GAP_MS = 1100;
export const NGA_LINK_POLL_MS = 150;
export const NGA_LINK_STABLE_POLLS = 2;
export const NGA_LINK_JOB_RETENTION_MS = 30000;
export const NGA_LINK_IDLE_TIMEOUT_MS = 120000;
export const NGA_LINK_LOGIN_URL = `https://${NGA_LINK_HOST}/`;
export const NGA_LINK_PROFILE_NAME = "nga-browser-profile";
export const NGA_LINK_PROFILE_OWNER = "骰幕";

class NgaLinkFailure extends Error {}

function abortError() {
  const error = new Error("链接导入已取消");
  error.name = "AbortError";
  return error;
}

function withAbort(promise, signal) {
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

function sleepAbortable(ms, signal) {
  if (signal.aborted) return Promise.reject(abortError());
  if (ms <= 0) {
    if (signal.aborted) return Promise.reject(abortError());
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => finish(resolve), ms);
    const onAbort = () => finish(reject, abortError());
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      settle(value);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function defaultNgaBrowserProfileDir(env = process.env) {
  const localAppData = env.LOCALAPPDATA || path.join(env.USERPROFILE || os.homedir(), "AppData", "Local");
  return path.resolve(localAppData, NGA_LINK_PROFILE_OWNER, NGA_LINK_PROFILE_NAME);
}

/** 启动参数里绝不允许 --no-sandbox；调试端口只指向回环地址。 */
export function buildNgaBrowserArgs(profileDir) {
  return [
    `--remote-debugging-port=${NGA_LINK_CDP_PORT}`,
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${path.resolve(profileDir)}`,
    "--no-first-run",
    "--no-default-browser-check",
    NGA_LINK_LOGIN_URL
  ];
}

export function findNgaBrowserExecutable(env = process.env) {
  const candidates = [];
  if (typeof env.CHROME_PATH === "string" && env.CHROME_PATH) candidates.push(env.CHROME_PATH);
  if (process.platform === "win32") {
    const roots = [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean);
    for (const root of roots) {
      candidates.push(path.join(root, "Google", "Chrome", "Application", "chrome.exe"));
      candidates.push(path.join(root, "Microsoft", "Edge", "Application", "msedge.exe"));
    }
  } else if (process.platform === "darwin") {
    candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
    candidates.push("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge");
  } else {
    candidates.push("/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/microsoft-edge");
  }
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    } catch {
      // 继续找下一个候选。
    }
  }
  return null;
}

function comparablePath(value) {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

/**
 * 严格校验待删目录：必须是注入的测试目录或默认 %LOCALAPPDATA%\骰幕\nga-browser-profile，
 * 且 basename 必须恰为 nga-browser-profile、不能是符号链接/根目录/盘符。
 */
export function isDedicatedProfileDir(dir, { injected = false, env = process.env } = {}) {
  if (typeof dir !== "string" || !dir.trim()) return false;
  const resolved = path.resolve(dir);
  if (path.basename(resolved) !== NGA_LINK_PROFILE_NAME) return false;
  if (path.dirname(resolved) === resolved) return false;
  if (!injected && comparablePath(resolved) !== comparablePath(defaultNgaBrowserProfileDir(env))) return false;
  try {
    const stat = fs.lstatSync(resolved);
    if (stat.isSymbolicLink() || !stat.isDirectory()) return false;
  } catch (error) {
    if (error?.code !== "ENOENT") return false;
  }
  return true;
}

/** 只删除校验通过的专用 profile 目录；不存在时是成功空操作。 */
export function removeDedicatedProfileDir(dir, { injected = false, env = process.env } = {}) {
  if (!isDedicatedProfileDir(dir, { injected, env })) {
    return { ok: false, removed: false, error: "拒绝删除：路径不是骰幕专用 NGA 登录资料目录。" };
  }
  const resolved = path.resolve(dir);
  try {
    if (!fs.existsSync(resolved)) return { ok: true, removed: false };
    fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  } catch (error) {
    return { ok: false, removed: false, error: `清除专用登录资料失败（文件可能仍被占用）：${error?.message || error}` };
  }
  if (fs.existsSync(resolved)) return { ok: false, removed: false, error: "清除专用登录资料失败：目录仍存在。" };
  return { ok: true, removed: true };
}

function probeCdpHttp(timeoutMs = 500) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    let request;
    try {
      request = http.get({ host: "127.0.0.1", port: NGA_LINK_CDP_PORT, path: "/json/version", timeout: timeoutMs }, (response) => {
        response.resume();
        finish(response.statusCode === 200);
      });
    } catch {
      finish(false);
      return;
    }
    request.on("timeout", () => {
      request.destroy();
      finish(false);
    });
    request.on("error", () => finish(false));
  });
}

function isPortOpen(port, timeoutMs = 600) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = net.connect({ host: "127.0.0.1", port });
    const finish = (value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

export async function browserUsesProfile(browser, profileDir) {
  if (typeof browser?.newBrowserCDPSession !== "function") return false;
  let session = null;
  try {
    session = await browser.newBrowserCDPSession();
    let rawArg = null;
    try {
      const info = await session.send("Browser.getBrowserCommandLine");
      const args = Array.isArray(info?.arguments) ? info.arguments : [];
      rawArg = args.find((arg) => typeof arg === "string" && arg.startsWith("--user-data-dir=")) || null;
    } catch {
      // 普通可见 Chrome 没带 --enable-automation 时该命令会拒绝返回命令行；
      // 回退到无需 automation 的 SystemInfo.getInfo().commandLine，仍做同一严格路径比对。
    }
    if (!rawArg) {
      const info = await session.send("SystemInfo.getInfo");
      const commandLine = typeof info?.commandLine === "string" ? info.commandLine : "";
      const match = commandLine.match(/(?:^|\s)--user-data-dir=(?:"([^"]+)"|(\S+))/);
      if (match) rawArg = `--user-data-dir=${match[1] || match[2]}`;
    }
    if (!rawArg) return false;
    const value = rawArg.slice("--user-data-dir=".length).trim().replace(/^"(.*)"$/, "$1");
    return comparablePath(value) === comparablePath(profileDir);
  } catch {
    return false;
  } finally {
    try { await session?.detach?.(); } catch {}
  }
}

// 在页面内只读取“是否已渲染出帖子骨架”的计数，不提取正文、不回传整页文本给日志。
function readNgaPageState() {
  const body = document.body ? (document.body.innerText || "") : "";
  return {
    host: location.hostname,
    postboxes: document.querySelectorAll(".postbox").length,
    roots: document.querySelectorAll('.postcontent.ubbcode, [id^="postcontentandsubject"]').length,
    title: String(document.title || "").slice(0, 300),
    text: body.slice(0, 3000),
    textLength: body.length,
    htmlLength: document.documentElement ? document.documentElement.outerHTML.length : 0
  };
}

function describeUnreadablePage(state) {
  const haystack = `${state?.title || ""}\n${state?.text || ""}`;
  if (/验证码|安全验证|人机验证|captcha/i.test(haystack)) {
    return "该页无法读取（页面要求验证码，页码可能错误）；请打开专用登录浏览器手动处理后重试，本工具不会绕过验证码。";
  }
  if (/游客|请先登录|请登录|未登录|登录后|登录已失效|登录失效/.test(haystack)) {
    return "未登录或登录失效，请打开专用登录浏览器登录后重试。";
  }
  return "该页无法读取（等待帖子正文超时，页码可能错误）；若登录已失效，请打开专用登录浏览器登录后重试。";
}

/**
 * 创建链接导入管理器：任务状态全在内存，同一时刻只允许一个任务。
 * testOnly* 仅用于让自动测试注入假页面/临时 profile/短超时，不存在于 HTTP 入参。
 */
export function createNgaLinkManager(options = {}) {
  const chromium = options.chromium || defaultChromium;
  const env = options.env || process.env;
  const injectedProfileDir = typeof options.testOnlyNgaLinkProfileDir === "string" && options.testOnlyNgaLinkProfileDir;
  const profileDir = path.resolve(injectedProfileDir || defaultNgaBrowserProfileDir(env));
  const profileInjected = Boolean(injectedProfileDir);
  const pageTimeoutMs = Number.isFinite(Number(options.testOnlyNgaLinkPageTimeoutMs)) && Number(options.testOnlyNgaLinkPageTimeoutMs) > 0
    ? Number(options.testOnlyNgaLinkPageTimeoutMs)
    : NGA_LINK_PAGE_TIMEOUT_MS;
  const minGapMs = Number.isFinite(Number(options.testOnlyNgaLinkMinGapMs)) && Number(options.testOnlyNgaLinkMinGapMs) >= 0
    ? Number(options.testOnlyNgaLinkMinGapMs)
    : NGA_LINK_MIN_GAP_MS;
  const pollMs = Number.isFinite(Number(options.testOnlyNgaLinkPollMs)) && Number(options.testOnlyNgaLinkPollMs) > 0
    ? Number(options.testOnlyNgaLinkPollMs)
    : NGA_LINK_POLL_MS;
  const stablePolls = Number.isFinite(Number(options.testOnlyNgaLinkStablePolls)) && Number(options.testOnlyNgaLinkStablePolls) > 0
    ? Number(options.testOnlyNgaLinkStablePolls)
    : NGA_LINK_STABLE_POLLS;
  const jobs = new Map();
  let activeJobId = null;
  let launchedChild = null;

  async function connectDedicatedBrowser() {
    let browser;
    try {
      browser = await chromium.connectOverCDP(NGA_LINK_CDP_ENDPOINT, { timeout: 5000 });
    } catch {
      throw new NgaLinkFailure("无法连接骰幕专用登录浏览器（127.0.0.1:9333）。请先点「打开专用登录浏览器」，在该窗口手动登录 NGA 后重试。");
    }
    let dedicated = false;
    try {
      dedicated = await browserUsesProfile(browser, profileDir);
    } catch {
      dedicated = false;
    }
    if (!dedicated) {
      try { await browser.close(); } catch {}
      throw new NgaLinkFailure("端口 9333 上的 Chrome 不是骰幕专用登录浏览器（登录资料目录不匹配），已拒绝连接；本工具不会关闭其它浏览器。请先关闭占用端口 9333 的程序，再点「打开专用登录浏览器」。");
    }
    return browser;
  }

  async function acquireProductionPage() {
    const browser = await connectDedicatedBrowser();
    try {
      const contexts = browser.contexts();
      const context = contexts.find((item) => item.pages().length > 0) || contexts[0];
      if (!context) throw new NgaLinkFailure("专用登录浏览器里没有可用的默认上下文。请关闭它后重新点「打开专用登录浏览器」。");
      const page = await context.newPage();
      return {
        page,
        release: async () => {
          try { await page.close(); } catch {}
          try { await browser.close(); } catch {}
        }
      };
    } catch (error) {
      try { await browser.close(); } catch {}
      if (error instanceof NgaLinkFailure) throw error;
      throw new NgaLinkFailure("无法在骰幕专用登录浏览器中打开临时页面；请重试，或关闭专用浏览器后重新打开。");
    }
  }

  const acquirePage = typeof options.testOnlyNgaLinkAcquirePage === "function"
    ? options.testOnlyNgaLinkAcquirePage
    : acquireProductionPage;

  async function waitForRenderedPage(page, signal) {
    let lastSignature = null;
    let stable = 0;
    let lastState = null;
    const deadline = Date.now() + pageTimeoutMs;
    for (;;) {
      if (signal.aborted) throw abortError();
      let state = null;
      try {
        state = await withAbort(Promise.resolve(page.evaluate(readNgaPageState)), signal);
      } catch (error) {
        if (signal.aborted) throw abortError();
        state = null;
      }
      if (state && typeof state === "object") {
        lastState = state;
        if (state.host === NGA_LINK_HOST && Number(state.postboxes) > 0 && Number(state.roots) > 0) {
          const signature = `${state.postboxes}|${state.roots}|${state.textLength}|${state.htmlLength}`;
          if (signature === lastSignature) {
            stable += 1;
            if (stable >= stablePolls) return null;
          } else {
            lastSignature = signature;
            stable = 1;
          }
        } else {
          lastSignature = null;
          stable = 0;
        }
      } else {
        lastSignature = null;
        stable = 0;
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await sleepAbortable(Math.min(pollMs, remaining), signal);
    }
    return describeUnreadablePage(lastState);
  }

  function finishJob(job, status, errorMessage = null) {
    if (job.status !== "running") return;
    job.status = status;
    job.finishedAt = Date.now();
    job.error = errorMessage;
    job.busy = false;
    if (activeJobId === job.id) activeJobId = null;
    const timer = setTimeout(() => {
      if (jobs.get(job.id) === job) jobs.delete(job.id);
    }, NGA_LINK_JOB_RETENTION_MS);
    timer.unref?.();
    job.removalTimer = timer;
  }

  function sweepStaleJobs() {
    const now = Date.now();
    for (const job of jobs.values()) {
      if (job.status === "running" && now - job.lastActivityAt > NGA_LINK_IDLE_TIMEOUT_MS) {
        finishJob(job, "failed", "链接导入任务长时间没有操作，已自动停止并释放。");
        try { job.abort.abort(); } catch {}
      }
    }
  }

  function startJob({ url, startPage, endPage } = {}) {
    sweepStaleJobs();
    const link = parseNgaLink(url);
    if (!link.ok) return { ok: false, status: 400, error: link.error };
    const range = validateNgaRange(startPage, endPage);
    if (!range.ok) return { ok: false, status: 400, error: range.error };
    if (activeJobId && jobs.get(activeJobId)?.status === "running") {
      return { ok: false, status: 409, error: "已有一个链接导入任务在进行，请等待它完成或先取消。" };
    }
    const plan = buildNgaLinkPlan(link, range);
    const now = Date.now();
    const job = {
      id: randomBytes(9).toString("hex"),
      status: "running",
      createdAt: now,
      lastActivityAt: now,
      lastCompletedAt: 0,
      plan: plan.requests,
      planIndex: 0,
      totalPages: plan.totalPages,
      pagesFetched: 0,
      busy: false,
      abort: new AbortController(),
      error: null,
      finishedAt: null,
      removalTimer: null
    };
    jobs.set(job.id, job);
    activeJobId = job.id;
    return { ok: true, jobId: job.id, totalPages: plan.totalPages };
  }

  async function nextPage(jobId) {
    sweepStaleJobs();
    const job = jobs.get(jobId);
    if (!job) return { ok: false, status: 404, error: "找不到链接导入任务（可能已结束或已取消）。" };
    if (job.status !== "running") {
      return {
        ok: false,
        status: 409,
        finished: true,
        cancelled: job.status === "cancelled",
        error: job.status === "cancelled" ? "该链接导入任务已取消。" : "该链接导入任务已结束。"
      };
    }
    if (job.busy) return { ok: false, status: 409, error: "上一页还在抓取，请等待返回后再继续。" };
    if (job.planIndex >= job.plan.length) {
      finishJob(job, "completed");
      return { ok: false, status: 409, finished: true, error: "没有更多待抓取的页面。" };
    }
    job.busy = true;
    job.lastActivityAt = Date.now();
    const item = job.plan[job.planIndex];
    const signal = job.abort.signal;
    try {
      if (job.lastCompletedAt > 0) {
        const wait = Math.max(0, minGapMs - (Date.now() - job.lastCompletedAt));
        if (wait > 0) await sleepAbortable(wait, signal);
      }
      if (signal.aborted) throw abortError();
      let acquired;
      try {
        acquired = await acquirePage();
      } catch (error) {
        if (error instanceof NgaLinkFailure) throw error;
        throw new NgaLinkFailure(error?.message || "无法打开骰幕专用登录浏览器的临时页面。");
      }
      const page = acquired?.page;
      const release = acquired?.release;
      if (!page) throw new NgaLinkFailure("专用登录浏览器没有返回可用页面。");
      try {
        // 取消可能发生在 acquire（连接 CDP/开临时页）期间：拿到页后先检查，绝不开始下一页导航。
        if (signal.aborted) throw abortError();
        try {
          await withAbort(Promise.resolve(page.goto(item.url, { waitUntil: "commit", timeout: pageTimeoutMs })), signal);
        } catch (error) {
          if (signal.aborted) throw abortError();
          const message = String(error?.message || error);
          if (/ERR_ABORTED|Execution context was destroyed|frame was detached/i.test(message)) {
            // 站点自己的 JS 跳转可能打断首个文档的导航；继续轮询渲染后的 DOM，不重发请求。
          } else if (/timeout|超时/i.test(message)) {
            throw new NgaLinkFailure(`第 ${item.page} 页：该页无法读取（等待页面加载超时，页码可能错误）；若登录已失效，请打开专用登录浏览器登录后重试。`);
          } else {
            throw new NgaLinkFailure(`第 ${item.page} 页：该页无法读取（页面导航失败，页码可能错误），已停止导入。`);
          }
        }
        const unreadable = await waitForRenderedPage(page, signal);
        if (unreadable) throw new NgaLinkFailure(`第 ${item.page} 页：${unreadable}`);
        if (signal.aborted) throw abortError();
        let finalUrl = "";
        try { finalUrl = String(page.url() || ""); } catch {}
        let finalHost = "";
        try { finalHost = new URL(finalUrl).hostname; } catch {}
        if (finalHost !== NGA_LINK_HOST) {
          throw new NgaLinkFailure(`第 ${item.page} 页：该页无法读取（页面跳转到了 bbs.nga.cn 以外的地址，已停止导入）。`);
        }
        let html;
        try {
          html = await withAbort(Promise.resolve(page.content()), signal);
        } catch (error) {
          if (signal.aborted) throw abortError();
          throw new NgaLinkFailure(`第 ${item.page} 页：该页无法读取（取不到渲染后的页面，页码可能错误）。`);
        }
        if (signal.aborted) throw abortError();
        if (typeof html !== "string" || html.length === 0) {
          throw new NgaLinkFailure(`第 ${item.page} 页：该页无法读取（渲染后的页面为空，页码可能错误）。`);
        }
        job.planIndex += 1;
        job.pagesFetched += 1;
        job.lastCompletedAt = Date.now();
        job.lastActivityAt = Date.now();
        job.busy = false;
        const done = job.planIndex >= job.plan.length;
        if (done) finishJob(job, "completed");
        return { ok: true, kind: item.kind, page: item.page, html, done };
      } finally {
        try { await release?.(); } catch {}
      }
    } catch (error) {
      job.busy = false;
      if (signal.aborted || job.status !== "running") {
        return { ok: false, status: 200, cancelled: true, error: "链接导入已取消；当前项目未改动。" };
      }
      const message = error instanceof NgaLinkFailure
        ? error.message
        : `第 ${item.page} 页：该页无法读取（页面处理出现异常，页码可能错误），已停止导入。`;
      finishJob(job, "failed", message);
      return { ok: false, status: 200, error: message };
    }
  }

  function cancelJob(jobId) {
    const job = jobs.get(jobId);
    if (!job) return { ok: false, status: 404, error: "找不到链接导入任务（可能已结束或已取消）。" };
    if (job.status !== "running") return { ok: true, cancelled: false, status: job.status };
    finishJob(job, "cancelled", "链接导入已取消；当前项目未改动。");
    try { job.abort.abort(); } catch {}
    return { ok: true, cancelled: true };
  }

  function jobStatus(jobId) {
    sweepStaleJobs();
    const job = jobs.get(jobId);
    if (!job) return { ok: false, status: 404, error: "找不到链接导入任务（可能已结束或已取消）。" };
    return {
      ok: true,
      job: {
        id: job.id,
        status: job.status,
        pagesFetched: job.pagesFetched,
        totalPages: job.totalPages,
        error: job.error || null
      }
    };
  }

  async function closeDedicatedBrowser() {
    let closed = false;
    let browser = null;
    try {
      browser = await chromium.connectOverCDP(NGA_LINK_CDP_ENDPOINT, { timeout: 2500 });
    } catch {
      browser = null;
    }
    if (browser) {
      let dedicated = false;
      try { dedicated = await browserUsesProfile(browser, profileDir); } catch {}
      if (dedicated) {
        try {
          const session = await browser.newBrowserCDPSession();
          await session.send("Browser.close");
          closed = true;
        } catch {
          // 下面的 launchedChild 兜底只杀我们自己启动的进程。
        }
      }
      try { await browser.close(); } catch {}
    }
    if (launchedChild && launchedChild.exitCode === null) {
      try { launchedChild.kill(); } catch {}
      closed = true;
    }
    await sleep(250);
    return closed;
  }

  async function openLoginBrowser() {
    if (typeof options.testOnlyNgaLinkOpenBrowser === "function") return await options.testOnlyNgaLinkOpenBrowser();
    let browser = null;
    try {
      browser = await chromium.connectOverCDP(NGA_LINK_CDP_ENDPOINT, { timeout: 2500 });
    } catch {
      browser = null;
    }
    if (browser) {
      let dedicated = false;
      try { dedicated = await browserUsesProfile(browser, profileDir); } catch {}
      try { await browser.close(); } catch {}
      if (dedicated) {
        return { ok: true, alreadyOpen: true, message: "骰幕专用登录浏览器已经打开（端口 9333）。请切换到该窗口手动登录 NGA，完成后回到本页重试。" };
      }
      return { ok: false, status: 409, error: "端口 9333 上已有其它 Chrome，但不是骰幕专用登录浏览器（登录资料目录不匹配）。本工具不会关闭它；请先关闭占用的窗口后重试。" };
    }
    if (await isPortOpen(NGA_LINK_CDP_PORT)) {
      return { ok: false, status: 409, error: "端口 9333 已被其它程序占用；请先关闭占用 9333 的程序，再点「打开专用登录浏览器」。" };
    }
    const chromePath = options.testOnlyNgaLinkChromePath || findNgaBrowserExecutable(env);
    if (!chromePath) {
      return { ok: false, status: 503, error: "找不到本机的 Chrome 或 Edge。请安装 Chrome 后重试，本工具不会使用默认浏览器的登录资料。" };
    }
    try {
      fs.mkdirSync(profileDir, { recursive: true });
    } catch (error) {
      return { ok: false, status: 500, error: `无法创建专用登录资料目录：${error?.message || error}` };
    }
    let child;
    try {
      child = spawn(chromePath, buildNgaBrowserArgs(profileDir), { stdio: "ignore", windowsHide: false });
    } catch (error) {
      return { ok: false, status: 500, error: `无法启动专用登录浏览器：${error?.message || error}` };
    }
    launchedChild = child;
    let exited = false;
    child.once("exit", () => {
      exited = true;
      if (launchedChild === child) launchedChild = null;
    });
    child.once("error", () => { exited = true; });
    child.unref?.();
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      if (await probeCdpHttp(450)) {
        return { ok: true, alreadyOpen: false, message: "已打开骰幕专用登录浏览器（端口 9333，独立登录资料）。请在该窗口手动登录 NGA，完成后回到本页重试。" };
      }
      if (exited) break;
      await sleep(250);
    }
    if (launchedChild === child) {
      try { child.kill(); } catch {}
      launchedChild = null;
    }
    return { ok: false, status: 503, error: "专用登录浏览器未能打开（Chrome 启动失败或 9333 端口未就绪）。请确认本机已安装 Chrome 后重试。" };
  }

  async function clearLoginBrowser() {
    let closed = false;
    if (typeof options.testOnlyNgaLinkCloseBrowser === "function") {
      try {
        const result = await options.testOnlyNgaLinkCloseBrowser();
        closed = !(result && result.ok === false);
      } catch {
        closed = false;
      }
    } else {
      closed = await closeDedicatedBrowser();
    }
    const removal = removeDedicatedProfileDir(profileDir, { injected: profileInjected, env });
    if (!removal.ok) return { ok: false, status: 500, error: removal.error };
    return {
      ok: true,
      closedBrowser: closed,
      removedProfile: removal.removed,
      message: removal.removed
        ? "已退出骰幕专用登录浏览器并清除专用登录资料（只删除骰幕专用 profile）。"
        : "已退出骰幕专用登录浏览器；没有发现残留的骰幕专用登录资料。"
    };
  }

  return {
    profileDir,
    startJob,
    nextPage,
    cancelJob,
    jobStatus,
    openLoginBrowser,
    clearLoginBrowser
  };
}
