import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, "..");

// 图片导出时，当前页面会话绑定的本地图片会转成 data URL 随请求提交；只给 /api/export 放宽上限。
const EXPORT_BODY_LIMIT = 160 * 1024 * 1024;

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

/**
 * 本地演示服务：只监听回环地址；导出脚本从服务端启动，不接受任意命令或路径。
 */
export function createDemoServer(options = {}) {
  const root = path.resolve(options.root || DEFAULT_ROOT);
  const exportsDir = path.join(root, "exports");
  const jobsDir = path.join(exportsDir, "jobs");
  fs.mkdirSync(jobsDir, { recursive: true });
  const jobs = new Map();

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
