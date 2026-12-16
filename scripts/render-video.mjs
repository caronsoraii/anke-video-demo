import fs from "node:fs";
import path from "node:path";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createDemoServer } from "../src/server.mjs";
import { DEMO_TEXT } from "../src/core/sample.mjs";
import { parseSource } from "../src/core/parser.mjs";
import { deriveTimeline } from "../src/core/timeline.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith("--")) continue;
    const name = key.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) args[name] = true;
    else {
      args[name] = next;
      i += 1;
    }
  }
  return args;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe"
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error("找不到可用于逐帧渲染的 Chrome 或 Edge 浏览器");
  return found;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const started = Date.now();
  let project;
  if (args.project) {
    project = JSON.parse(fs.readFileSync(path.resolve(args.project), "utf8"));
  } else {
    project = parseSource(DEMO_TEXT, { style: args.style || "novel" });
  }
  const imageData = project.imageData && typeof project.imageData === "object" && !Array.isArray(project.imageData) ? project.imageData : {};
  delete project.imageData;
  const width = Number(args.width) || Number(project.export?.width) || 1920;
  const height = Number(args.height) || Math.round((width * 9) / 16);
  const fps = Number(args.fps) || Number(project.export?.fps) || 30;
  if (![1920, 1280].includes(width) || height !== Math.round((width * 9) / 16)) {
    throw new Error("演示导出只支持 1920×1080 或 1280×720 的横向画幅");
  }
  if (![24, 30].includes(fps)) throw new Error("演示导出只支持每秒 24 或 30 帧");
  const defaultOut = path.join(ROOT, "exports", `${(project.title || "安科短片").replace(/[\\/:*?"<>|]/g, " ").trim()}-视觉小说-M0样片.mp4`);
  const outPath = path.resolve(args.out || defaultOut);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const timeline = deriveTimeline(project);
  const total = timeline.total;
  const frameCount = Math.ceil(total * fps - 0.0001);
  if (!frameCount || frameCount > 12000) throw new Error("这部片子的时长不在演示导出的安全范围内");

  process.stdout.write(`准备导出：${project.title || "未命名安科"}｜${width}×${height}｜${fps} 帧/秒｜${total.toFixed(1)} 秒｜约 ${frameCount} 帧\n`);
  const server = createDemoServer({ root: ROOT });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  let browser = null;
  let ffmpeg = null;
  let ffmpegError = "";
  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: findChrome(),
      args: ["--hide-scrollbars", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--force-color-profile=srgb"]
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on("pageerror", (error) => process.stderr.write(`渲染页面异常：${error.message}\n`));
    await page.addInitScript((value) => { window.__PROJECT__ = value; }, project);
    await page.goto(`http://127.0.0.1:${port}/export.html?width=${width}&height=${height}`, { waitUntil: "load" });
    await page.waitForFunction(() => window.RenderWorker && window.RenderWorker.info());
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (const weight of [400, 500, 600, 700, 800]) {
        try { await document.fonts.load(`${weight} 30px "Noto Sans SC"`); } catch { /* 系统字体不提供可变字重时使用后备字体 */ }
      }
      try { await document.fonts.load('500 30px "STKaiti"'); } catch { /* 调用系统楷体作为标题字 */ }
    });
    await page.evaluate(async (data) => { await window.RenderWorker.loadImages(data); }, imageData);

    ffmpeg = spawn("ffmpeg", [
      "-y", "-hide_banner", "-loglevel", "error", "-nostats",
      "-f", "image2pipe", "-framerate", String(fps), "-vcodec", "mjpeg", "-i", "pipe:0",
      // 画布输出的是全范围 JPEG；转成标准受限范围 BT.709，保证浏览器和播放器都能解码。
      "-vf", "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv",
      "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
      "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      "-r", String(fps), "-movflags", "+faststart", "-an", outPath
    ], { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
    ffmpeg.stderr.setEncoding("utf8");
    ffmpeg.stderr.on("data", (chunk) => { ffmpegError = (ffmpegError + chunk).slice(-5000); });
    const ffmpegClosed = new Promise((resolve, reject) => {
      ffmpeg.once("error", reject);
      ffmpeg.once("close", (code, signal) => resolve({ code, signal }));
    });
    ffmpeg.stdin.on("error", (error) => { ffmpegError = `${ffmpegError}\n${error.message}`; });

    // 进度最多约 40 条，让服务端仍能平滑更新，又不会把整段日志灌进上下文。
    const reportEvery = Math.max(1, Math.ceil(frameCount / 40));
    for (let frame = 0; frame < frameCount; frame += 1) {
      const url = await page.evaluate(({ time }) => {
        window.RenderWorker.renderAt(time);
        return window.RenderWorker.jpeg(0.955);
      }, { time: frame / fps });
      const comma = url.indexOf(",");
      if (comma < 0) throw new Error("画布没有返回有效的帧数据");
      const buffer = Buffer.from(url.slice(comma + 1), "base64");
      if (!ffmpeg.stdin.write(buffer)) await once(ffmpeg.stdin, "drain");
      if (frame % reportEvery === 0 || frame === frameCount - 1) {
        process.stdout.write(`PROGRESS ${((frame + 1) / frameCount).toFixed(4)}\n`);
      }
    }
    ffmpeg.stdin.end();
    const exit = await ffmpegClosed;
    if (exit.code !== 0) throw new Error(`视频编码器退出码 ${exit.code}：${ffmpegError.trim().split(/\r?\n/).slice(-3).join(" ")}`);
    if (!fs.existsSync(outPath)) throw new Error("编码器没有写出成片文件");
    const stat = fs.statSync(outPath);
    if (stat.size < 1024) throw new Error("成片文件过小，导出没有完成");
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    process.stdout.write(`完成：${outPath}\n${width}×${height}｜${fps} 帧/秒｜${frameCount} 帧｜${(stat.size / 1024 / 1024).toFixed(2)} MB｜用时 ${seconds} 秒\n`);
    return outPath;
  } finally {
    if (ffmpeg && ffmpeg.exitCode === null) {
      try { ffmpeg.stdin.destroy(); } catch { /* 已关闭 */ }
      try { ffmpeg.kill(); } catch { /* 已结束 */ }
    }
    if (browser) await browser.close().catch(() => {});
    await new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    });
  }
}

run().catch((error) => {
  process.stderr.write(`导出失败：${error.message}\n`);
  process.exitCode = 1;
});
