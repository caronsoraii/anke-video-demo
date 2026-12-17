// 低成本回归：真实浏览器走关键交互；加 --export 再通过界面导出短片并清理自检产物，加 --import 再验证单文件网页线性化。
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createDemoServer } from "../src/server.mjs";
import { crc32, parseStoredZip } from "../src/core/zip-store.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const withExport = process.argv.includes("--export");
const withImport = process.argv.includes("--import");
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error("找不到用于界面回归的 Chrome 或 Edge");
const exportsDir = path.join(root, "exports");
const jobsDir = path.join(exportsDir, "jobs");
const sweep = (dir) => new Set(fs.existsSync(dir) ? fs.readdirSync(dir) : []);
// 自制 1×1 合法 PNG：只用于自检绑定，不读取 samples/ 的真实样本。
const SELF_MADE_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP43+AAAARBAcAM0e2RAAAAAElFTkSuQmCC", "base64");
// W7h：给本地代理注入 fake 上游，只返回自制 PNG/合成截断；本脚本绝不访问真实 NGA。
const w7hMock = { requests: [], active: 0, maxActive: 0, attempts: new Map(), delayMs: 30 };
function w7hMockStream(chunks, delayMs, onClose) {
  let index = 0;
  let ended = false;
  let cancelled = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onClose();
  };
  return new ReadableStream({
    async pull(controller) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      if (cancelled) return;
      if (index >= chunks.length) {
        controller.close();
        finish();
        return;
      }
      controller.enqueue(chunks[index]);
      index += 1;
    },
    cancel() {
      cancelled = true;
      finish();
    }
  });
}
async function w7hMockFetch(url, init = {}) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "img.nga.cn" || !parsed.pathname.startsWith("/w7h-fixture/")) {
    throw new Error("W7h mock 只接受 img.nga.cn/w7h-fixture 合成地址");
  }
  const headers = {};
  for (const [key, value] of new Headers(init.headers)) headers[key] = value;
  w7hMock.requests.push({ url, path: parsed.pathname, headers, method: init.method, redirectMode: init.redirect });
  w7hMock.active += 1;
  w7hMock.maxActive = Math.max(w7hMock.maxActive, w7hMock.active);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    w7hMock.active -= 1;
  };
  const attempt = (w7hMock.attempts.get(parsed.pathname) || 0) + 1;
  w7hMock.attempts.set(parsed.pathname, attempt);
  // 第一次 retry-cut 只给 12 字节（Content-Length 声明完整长度）：服务端必须按截断失败断开。
  const cut = parsed.pathname.endsWith("/retry-cut.png") && attempt === 1;
  const chunks = cut ? [SELF_MADE_PNG.subarray(0, 12)] : [SELF_MADE_PNG.subarray(0, 20), SELF_MADE_PNG.subarray(20)];
  return new Response(w7hMockStream(chunks, w7hMock.delayMs, release), {
    status: 200,
    headers: { "Content-Type": "image/png", "Content-Length": String(SELF_MADE_PNG.length) }
  });
}
// W8：给本地链接导入注入 fake CDP page（合成 HTML，真正的 Chrome 页面只用于 DOMParser/evaluate）；
// 不连接 9333、不启动登录浏览器、不访问真实 NGA，登录资料用注入的临时目录。
const w8ProfileRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dice-reel-nga-profile-"));
const w8ProfileDir = path.join(w8ProfileRoot, "骰幕", "nga-browser-profile");
let w8MockPage = null;
const w8Mock = {
  gotos: [],
  acquired: 0,
  released: 0,
  handler: null,
  openCalls: 0,
  closeCalls: 0,
  async acquirePage() {
    w8Mock.acquired += 1;
    let current = null;
    const page = {
      async goto(url, options) {
        const at = Date.now();
        const spec = (w8Mock.handler ? await w8Mock.handler(url, w8Mock.gotos.length, options) : null) || {};
        w8Mock.gotos.push({ url, at });
        if (spec.gotoError) throw new Error(spec.gotoError);
        if (w8MockPage) await w8MockPage.setContent(spec.html ?? "<html><body></body></html>", { waitUntil: "domcontentloaded" });
        current = { url, spec };
        return { status: () => spec.status ?? 200 };
      },
      url() {
        if (!current) return "about:blank";
        if (current.spec.finalUrl) return current.spec.finalUrl;
        return current.spec.appendRand === false ? current.url : `${current.url}&rand=424242`;
      },
      evaluate: async (fn, arg) => {
        const result = await w8MockPage.evaluate(fn, arg);
        if (result && typeof result === "object" && "host" in result) {
          let host = "";
          try { host = current ? new URL(current.spec.finalUrl || current.url).hostname : ""; } catch {}
          return { ...result, host };
        }
        return result;
      },
      content: () => w8MockPage.content(),
      close: async () => {}
    };
    return { page, release: async () => { w8Mock.released += 1; } };
  }
};
const oldExports = sweep(exportsDir);
const oldJobs = sweep(jobsDir);
const server = createDemoServer({
  root,
  testOnlyNgaImageFetch: w7hMockFetch,
  testOnlyNgaImageTimeoutMs: 5000,
  testOnlyNgaLinkAcquirePage: w8Mock.acquirePage,
  testOnlyNgaLinkProfileDir: w8ProfileDir,
  testOnlyNgaLinkOpenBrowser: async () => {
    w8Mock.openCalls += 1;
    return { ok: true, message: "自检模拟：已打开骰幕专用登录浏览器，请在该窗口手动登录 NGA。" };
  },
  testOnlyNgaLinkCloseBrowser: async () => {
    w8Mock.closeCalls += 1;
    return { ok: true };
  },
  testOnlyNgaLinkMinGapMs: 0,
  testOnlyNgaLinkPollMs: 15,
  testOnlyNgaLinkPageTimeoutMs: 1200
});
await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, executablePath: chrome, args: ["--hide-scrollbars"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("dialog", (dialog) => dialog.accept());

let passed = 0;
let r2aBadArchiveRaw = null;
async function ok(name, condition) {
  if (!(await condition)) throw new Error(`断言失败：${name}`);
  passed += 1;
  console.log(`通过 · ${name}`);
}
const hashCanvas = async () => crypto.createHash("sha256").update(await page.evaluate(() => document.querySelector("#previewCanvas").toDataURL())).digest("hex").slice(0, 16);
const totalSeconds = async () => Number(await page.locator("#scrubber").getAttribute("max"));
// W7d：直接读浏览器 IndexedDB 的 bindings store，验证缓存的持久化与清理。
const readImageCacheRecords = (targetPage = page) => targetPage.evaluate(() => new Promise((resolve, reject) => {
  let request;
  try {
    request = indexedDB.open("dice-reel-image-bindings", 1);
  } catch (error) {
    reject(error);
    return;
  }
  request.onupgradeneeded = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains("bindings")) db.createObjectStore("bindings", { keyPath: "key" });
  };
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const db = request.result;
    if (!db.objectStoreNames.contains("bindings")) { db.close(); resolve([]); return; }
    const tx = db.transaction("bindings", "readonly");
    const all = tx.objectStore("bindings").getAll();
    all.onerror = () => { db.close(); reject(all.error); };
    all.onsuccess = () => {
      db.close();
      resolve((all.result || []).map((record) => ({
        key: record.key,
        name: record.file?.name || record.name || "",
        size: record.file?.size ?? record.size ?? 0,
        type: record.file?.type || record.type || "",
        hasFile: !!record.file
      })));
    };
  };
}));
async function waitForImageCache(predicate, label, timeout = 8000) {
  const deadline = Date.now() + timeout;
  let records = [];
  while (Date.now() < deadline) {
    records = await readImageCacheRecords();
    if (predicate(records)) return records;
    await page.waitForTimeout(60);
  }
  throw new Error(`等待本地图片缓存超时：${label}（当前 ${records.length} 条）`);
}
// W7f：回归脚本本地的 raw ZIP builder，只用来造写侧 buildStoredZip 会拒的越界条目名等坏包（不放松生产写侧）。
function buildW7fRawZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.name, "utf8");
    const data = Buffer.from(entry.data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc >>> 0, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc >>> 0, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralOffset = offset;
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  return Buffer.concat([...locals, ...centrals, eocd]);
}
const bindImageManually = async (assetId, name, buffer, mimeType = "image/png") => {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator(`#imageBindList [data-action="bind-image"][data-asset-id="${assetId}"]`).click()
  ]);
  await chooser.setFiles({ name, mimeType, buffer });
};

try {
  await page.goto(origin + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await ok("演示默认定位选项骰命中帧", (await page.locator(".shot-card.is-active").innerText()).includes("去还亮着灯的售票处"));
  await ok("右栏原文骰值只读为 1d10 = 2", (await page.locator(".lock-formula").innerText()).replace(/\s+/g, " ").includes("1d10 = 2"));
  await page.locator('.evidence-card[data-node-id="line-008"]').click();
  await page.waitForTimeout(200);
  await ok("证据卡切到数值检定并锁定成功结论", (await page.locator(".lock-result-line").innerText()).includes("检定成功 · 72 高于 60"));

  await page.locator('.shot-card[data-shot-id="line-001"]').click();
  await page.waitForTimeout(180);
  const beforeEdit = await hashCanvas();
  const original = await page.locator("#fieldText").inputValue();
  await page.locator("#fieldText").fill("雾港的雨，总在最后一班渡轮离港后才落下来。");
  await page.waitForTimeout(420);
  await ok("改字幕即时重绘画布", (await hashCanvas()) !== beforeEdit);
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
  await ok("展示字幕自动保存且原文证据不变", saved.nodes[0].text.includes("最后一班渡轮") && saved.nodes[0].raw.includes("总在末班船"));
  await page.click("#undoButton");
  await page.waitForTimeout(260);
  await ok("撤销恢复字幕与原画面", (await page.locator("#fieldText").inputValue()) === original && (await hashCanvas()) === beforeEdit);

  const novel = await hashCanvas();
  await page.locator('.style-switch button[data-style="collage"]').click();
  await page.waitForTimeout(260);
  await ok("切换漫画拼贴改变实际画面且不重掷数据", (await hashCanvas()) !== novel && await page.locator('.style-switch button[data-style="collage"]').evaluate((el) => el.classList.contains("is-active")));
  const beforeAside = await totalSeconds();
  await page.locator(".shot-card.is-offscreen").click();
  await page.waitForTimeout(150);
  await page.locator(".switch-row").click();
  await page.waitForTimeout(300);
  await ok("场外手记可上屏并只增加自身片长", (await totalSeconds()) > beforeAside + 4 && (await page.locator(".shot-card.is-offscreen").count()) === 0);
  await page.locator(".switch-row").click();
  await page.waitForTimeout(220);
  await page.click("#restartButton");
  await page.waitForTimeout(120);
  await page.click("#playButton");
  await page.waitForTimeout(650);
  await ok("从片头播放时时间码实际前进", (await page.locator("#timeNow").innerText()) !== "00:01.1" && await page.locator("#playButton").evaluate((el) => el.classList.contains("is-playing")));
  await page.click("#playButton");

  if (withExport) {
    const text = "# 导出自检\n\n年糕的直觉【1d100：42+18=60】（达到60就算成功）";
    await page.locator("#sourceInput").fill(text);
    await page.click("#parseButton");
    await page.waitForTimeout(500);
    await ok("重新拆解进入短检定项目", (await page.title()).includes("导出自检"));
    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    await page.locator("#exportWidth").selectOption("1280");
    await page.click("#exportStart");
    await page.waitForSelector("#exportDone:not([hidden])", { timeout: 150000 });
    const info = await page.locator("#exportVideo").evaluate((video) => new Promise((resolve, reject) => {
      const done = () => resolve({ width: video.videoWidth, height: video.videoHeight, duration: video.duration, ready: video.readyState });
      video.addEventListener("loadedmetadata", done, { once: true });
      video.addEventListener("error", () => reject(new Error("成片预览加载失败")), { once: true });
      if (video.readyState >= 1) done();
      else video.load();
    }));
    const href = await page.locator("#exportDownload").getAttribute("href");
    const response = await fetch(origin + href);
    await ok("界面真实导出1280×720短片并可回放下载", info.width === 1280 && info.height === 720 && info.ready >= 1 && Math.abs(info.duration - 11.6) < 0.4 && response.ok && response.headers.get("content-type").includes("video/mp4"));
    await page.click("#exportAgain");

    // W7b 含真实图片的短导出：自制 1×1 PNG 经本次请求临时提交（导出 imageData 与 IndexedDB 绑定缓存是两回事）。
    await page.locator("#sourceInput").fill("# 图片导出\n\n{{img:001}}");
    await page.click("#parseButton");
    await page.waitForTimeout(500);
    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    await ok("W7b 图片短导出未绑定时被拦下并提示编号",
      (await page.title()).includes("图片导出") &&
      Math.abs((await totalSeconds()) - 6.6) < 0.15 &&
      (await page.locator("#exportStart").isDisabled()) &&
      (await page.locator("#exportImageNotice").innerText()).includes("1 张图片未绑定") &&
      (await page.locator("#exportImageNotice").innerText()).includes("{{img:001}}"));
    await page.click("#exportCancel");
    await page.waitForSelector("#exportModal", { state: "hidden" });
    const [imageChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('#imageBindList [data-action="bind-image"]').first().click()
    ]);
    await imageChooser.setFiles({ name: "导出图片.png", mimeType: "image/png", buffer: SELF_MADE_PNG });
    await page.waitForTimeout(700);
    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    await ok("W7b 绑定本地图片后导出按钮可用",
      !(await page.locator("#exportStart").isDisabled()) &&
      (await page.locator("#exportImageNotice").innerText()).includes("已绑定 1 张图片"));
    await page.locator("#exportWidth").selectOption("1280");
    await page.click("#exportStart");
    await page.waitForSelector("#exportDone:not([hidden])", { timeout: 150000 });
    const imageInfo = await page.locator("#exportVideo").evaluate((video) => new Promise((resolve, reject) => {
      const done = () => resolve({ width: video.videoWidth, height: video.videoHeight, duration: video.duration, ready: video.readyState });
      video.addEventListener("loadedmetadata", done, { once: true });
      video.addEventListener("error", () => reject(new Error("图片成片预览加载失败")), { once: true });
      if (video.readyState >= 1) done();
      else video.load();
    }));
    await ok("W7b 含本地图片的 1280×720 短导出可回放",
      imageInfo.width === 1280 && imageInfo.height === 720 && imageInfo.ready >= 1 && Math.abs(imageInfo.duration - 6.6) < 0.4);
    const newJobNames = [...sweep(jobsDir)].filter((name) => !oldJobs.has(name) && name.endsWith(".json"));
    const latestJob = newJobNames
      .map((name) => ({ name, mtime: fs.statSync(path.join(jobsDir, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)[0];
    const exportedJob = latestJob ? JSON.parse(fs.readFileSync(path.join(jobsDir, latestJob.name), "utf8")) : null;
    const storedAfterExport = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1") || "");
    await ok("W7b 导出任务 JSON 携带本次会话的 imageData",
      !!exportedJob &&
      typeof exportedJob.imageData?.["001"] === "string" &&
      exportedJob.imageData["001"].startsWith("data:image/png;base64,") &&
      Array.isArray(exportedJob.nodes) &&
      exportedJob.nodes.some((node) => node.kind === "image") &&
      !storedAfterExport.includes("data:image") &&
      !storedAfterExport.includes("imageData"));
    await page.click("#exportAgain");
  }
  if (withImport) {
    const FIXTURE_HTML = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>测试帖 · 第 1 页</title></head>
<body>
<nav class="pager">上一页 下一页</nav>
<article class="post" data-floor="1" data-author="楼主甲">
  <h2>第一章 雨夜</h2>
  <p>雨下了整晚。<img src="images/01.png" alt="雨夜街口" width="640" height="360"></p>
  <p>年糕的夜视【1d100：57+15=72】（高于60就能看清）</p>
  <img src="images/02.png" alt="独立插图" width="800" height="450">
  <div class="signature">签名档：我的论坛签名</div>
</article>
<article class="post" data-floor="2" data-author="路人乙">
  <p>路人回复：催更！</p>
</article>
<article class="post" data-floor="3" data-author="楼主甲">
  <blockquote>引用 2 楼：催更！</blockquote>
  <p>【场景：旧邮局 · 柜台】</p>
  <p>年糕：今日收信一封……</p>
</article>
<footer>页脚版权</footer>
<script>console.log("不应被抓取")</script>
</body>
</html>`;
    const result = await page.evaluate(async ({ origin, html }) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const mod = await import(origin + "/src/core/html-blocks.js");
      const { blocks, floors } = mod.extractBlocks(doc);
      return mod.linearize(blocks, floors);
    }, { origin, html: FIXTURE_HTML });
    await ok("单文件网页楼层顺序与作者保留",
      result.floors.length === 3 &&
      result.floors.map((floor) => floor.author).join("|") === "楼主甲|路人乙|楼主甲");
    await ok("单文件网页图片按出现顺序保留元数据",
      result.assets.length === 2 &&
      result.assets[0].src === "images/01.png" &&
      result.assets[0].alt === "雨夜街口" &&
      result.assets[0].width === 640 &&
      result.assets[1].src === "images/02.png");
    await ok("单文件网页行内图与独立图占位位置正确",
      result.text.includes("雨下了整晚。{{img:001}}") &&
      result.text.split("\n").includes("{{img:002}}"));
    await ok("单文件网页不抓取跳过标签和签名档",
      !result.text.includes("签名档") &&
      !result.text.includes("上一页") &&
      !result.text.includes("页脚版权") &&
      !result.text.includes("不应被抓取"));
    await ok("单文件网页楼层区间首尾相接",
      result.floors[0].start === 0 &&
      result.floors.every((floor, index) => floor.end === (index + 1 < result.floors.length ? result.floors[index + 1].start : result.text.length)));
    await ok("单文件网页图片素材来源与占位偏移对应",
      result.assets[0].origin.floor === 1 &&
      result.assets[1].origin.floor === 1 &&
      result.assets[0].origin.offset === result.text.indexOf("{{img:001}}"));
    const brHtml = `<!doctype html><html><body><article data-floor="1"><div>角色甲：台词<br>角色乙：台词</div><p>甲<br><br>乙</p></article></body></html>`;
    const brResult = await page.evaluate(async ({ origin, html }) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const mod = await import(origin + "/src/core/html-blocks.js");
      const { blocks, floors } = mod.extractBlocks(doc);
      return mod.linearize(blocks, floors);
    }, { origin, html: brHtml });
    await ok("单文件网页的 br 保留为换行",
      brResult.text.includes("角色甲：台词\n角色乙：台词") &&
      brResult.text.includes("甲\n\n乙"));
    const gululuHtml = `<!doctype html><html><body>
<header>首页 安科 互动小说</header>
<div class="ContentCard_card__fixture" id="floor7">
  <h1>书名标题</h1>
  <div class="AuthorDetails_infoWrapper__fixture"><strong>楼主甲</strong><span>2022-01-22 20:38</span></div>
  <div class="AuthorDetails_extrasWrapper__fixture"><strong>7F</strong></div>
  <div class="Avatar_container__fixture"><img src="https://image.example/头像.png" alt=""></div>
  <div class="FloorContent_richText__fixture">
    <div class="RichTextParagraph_container__fixture">
      <p><span>第一段<b>加粗</b>文字</span><span class="RichTextParagraph_inlineCommentNumber__fixture"><span>23</span></span></p>
      <div class="RichTextParagraph_menuBtn__fixture"><span>菜单</span></div>
    </div>
    <img resize="900" src="https://image.example/正文一.png" alt="" loading="lazy">
    <div class="RichTextParagraph_container__fixture">
      <p><span>第二段</span><br><span>换行</span><span class="RichTextParagraph_inlineCommentNumber__fixture"><span>4</span></span></p>
      <div class="RichTextParagraph_menuBtn__fixture"><span>菜单</span></div>
    </div>
  </div>
  <button class="ContentCard_comment__fixture">12条评论</button>
</div>
<div class="ContentCard_card__fixture" id="floor8">
  <div class="AuthorDetails_infoWrapper__fixture"><strong>路人乙</strong><span>2022-01-22 20:39</span></div>
  <div class="FloorContent_richText__fixture">
    <div class="RichTextParagraph_container__fixture">
      <p><span>第三段</span></p>
      <div class="RichTextParagraph_menuBtn__fixture"><span>菜单</span></div>
    </div>
  </div>
  <button class="ContentCard_comment__fixture">1条评论</button>
</div>
</body></html>`;
    const gululuResult = await page.evaluate(async ({ origin, html }) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const mod = await import(origin + "/src/core/html-blocks.js");
      const { blocks, floors } = mod.extractBlocks(doc);
      return mod.linearize(blocks, floors);
    }, { origin, html: gululuHtml });
    await ok("骨碌碌式楼层卡按 floor 编号与作者栏提取",
      gululuResult.floors.map((floor) => floor.index).join("|") === "7|8" &&
      gululuResult.floors.map((floor) => floor.author).join("|") === "楼主甲|路人乙");
    await ok("骨碌碌式正文保留段落、加粗文字与 br 换行",
      gululuResult.text === "第一段加粗文字\n{{img:001}}\n第二段\n换行\n\n第三段");
    await ok("骨碌碌式站点控件、作者栏与评论数字不进正文",
      !gululuResult.text.includes("首页") &&
      !gululuResult.text.includes("书名标题") &&
      !gululuResult.text.includes("2022-01-22") &&
      !gululuResult.text.includes("7F") &&
      !gululuResult.text.includes("23") &&
      !gululuResult.text.includes("菜单") &&
      !gululuResult.text.includes("条评论"));
    await ok("骨碌碌式正文素材只有正文图、不含头像",
      gululuResult.assets.length === 1 &&
      gululuResult.assets[0].src === "https://image.example/正文一.png" &&
      gululuResult.assets[0].origin.floor === 7 &&
      gululuResult.assets[0].origin.offset === gululuResult.text.indexOf("{{img:001}}"));
    // W4b：正文先出现字面占位，再在同一段里放真图；行内图与独立图的 offset 都要指向真正生成的占位。
    const literalPlaceholderHtml = `<!doctype html><html><body>
<article data-floor="1" data-author="楼主甲">
  <p><br>正文里提到字面 {{img:001}}，<br><br>然后真正的行内图：<img src="images/w4b-inline.png" alt="行内真图" width="320" height="180"><br></p>
  <p>这里再写一次字面 {{img:002}}，逗号后面还有独立图。</p>
  <img src="images/w4b-standalone.png" alt="独立真图" width="640" height="360">
</article>
</body></html>`;
    const literalPlaceholderResult = await page.evaluate(async ({ origin, html }) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const mod = await import(origin + "/src/core/html-blocks.js");
      const { blocks, floors } = mod.extractBlocks(doc);
      return { blocks, result: mod.linearize(blocks, floors) };
    }, { origin, html: literalPlaceholderHtml });
    const w4bInline = literalPlaceholderResult.blocks.find((block) => block.inline === true && block.src === "images/w4b-inline.png");
    const w4bInlineOffset = literalPlaceholderResult.result.text.lastIndexOf("{{img:001}}");
    const w4bStandaloneOffset = literalPlaceholderResult.result.text.lastIndexOf("{{img:002}}");
    await ok("W4b 字面占位不会抢走真图的 origin.offset（含行内图）",
      literalPlaceholderResult.result.assets.length === 2 &&
      literalPlaceholderResult.result.assets[0].id === "001" &&
      literalPlaceholderResult.result.assets[0].origin.offset === w4bInlineOffset &&
      w4bInlineOffset > literalPlaceholderResult.result.text.indexOf("{{img:001}}") &&
      literalPlaceholderResult.result.assets[1].id === "002" &&
      literalPlaceholderResult.result.assets[1].origin.offset === w4bStandaloneOffset &&
      w4bStandaloneOffset > literalPlaceholderResult.result.text.indexOf("{{img:002}}") &&
      literalPlaceholderResult.result.text.slice(w4bInlineOffset, w4bInlineOffset + 11) === "{{img:001}}" &&
      literalPlaceholderResult.result.text.slice(w4bStandaloneOffset, w4bStandaloneOffset + 11) === "{{img:002}}" &&
      typeof w4bInline?.textOffset === "number" &&
      w4bInline.textOffset > 0 &&
      literalPlaceholderResult.result.floors[0].start + w4bInline.textOffset === w4bInlineOffset);

    // W7g：NGA 保存页只取 #0 楼主 UID 的楼层；夹具全部是脱敏合成内容，不读取真实样本。
    const NGA_LINK_URL = "https://example.test/nga-link-900001";
    const ngaFixtureHtml = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>合成标题 NGA玩家社区</title></head>
<body>
<nav>上一页 下一页</nav>
<table class="forumbox postbox">
  <tbody><tr>
    <td>
      <a href="https://bbs.example.test/nuke.php?func=ucp&amp;uid=900001" class="userlink author b nobr">UID:900001</a>
      <a href="https://bbs.example.test/read.php?tid=1#pid1" class="small_colored_text_btn">#0</a>
    </td>
    <td>
      <span id="postcontentandsubject0">
        <h3 id="postsubject0">合成主题标题不进正文</h3>
        <p id="postcontent0" class="postcontent ubbcode">主楼开头<span class="collapse_btn">折叠按钮甲</span><div class="collapse_btn">折叠按钮乙</div><div class="collapse_content">折叠隐藏正文</div><div class="collapse_content">   </div><span>主楼自动闭合后的后段文本。</span><br>第二行：<a href="${NGA_LINK_URL}" class="urlincontent"><span class="urltip">${NGA_LINK_URL} 此网页不属于本网站，不保证其安全性 继续访问 https:://example.test/nga-link-900001</span>${NGA_LINK_URL}</a><span class="apd">]</span><img src="about:blank" data-srclazy="https://img.example.test/nga-a.png" data-nw="200" data-nh="320" alt="合成图甲"><img src="https://img.example.test/nga-b.png" data-srclazy="https://img.example.test/nga-b-lazy.png" data-nw="640" data-nh="480" alt="合成图乙"><img class="smile_ac" src="https://img.example.test/nga-smile.png" alt="合成表情"><img src="about:blank" data-srclazy="" alt="空lazy图"><img src="data:image/png;base64,AAAA" data-nw="10" data-nh="10" alt="内联图"><img src="about:blank" style="display:none" alt="隐藏复制检查图"><img src="./local-only.png" alt="本地路径图"></p>
        <div class="goodbad">合成点赞数不进正文</div>
        <span class="postinfob">合成属地不进正文</span>
        <span class="urltip">此网页不属于本网站，不保证其安全性 继续访问 https:://noise.example.test</span>
        <span id="postattach0">合成附件列表不进正文</span>
      </span>
    </td>
  </tr></tbody>
</table>
<table class="forumbox postbox">
  <tbody><tr>
    <td><a href="https://bbs.example.test/nuke.php?func=ucp&amp;uid=900002" class="userlink author b nobr">UID:900002</a><a href="#1">#1</a></td>
    <td>
      <span id="postcontentandsubject1"><span id="postcontent1" class="postcontent ubbcode">读者楼回复不应进正文。<img src="https://img.example.test/nga-reader.png" data-nw="100" data-nh="100" alt="读者图"></span></span>
    </td>
  </tr></tbody>
</table>
<table class="forumbox postbox">
  <tbody><tr>
    <td><a href="https://bbs.example.test/nuke.php?func=ucp&amp;uid=900001" class="userlink author b nobr">UID:900001</a><a href="#6">#6</a></td>
    <td>
      <span id="postcontentandsubject6"><span id="postcontent6" class="postcontent ubbcode">楼主后续楼正文。<img src="about:blank" data-srclazy="https://img.example.test/nga-c.png" data-nw="300" data-nh="200" alt="合成图丙"></span></span>
    </td>
  </tr></tbody>
</table>
<footer>页脚不应被抓取</footer>
<script>const ngaFixtureNoise = 1;</script>
</body>
</html>`;
    const readNgaFixture = (html) => page.evaluate(async ({ origin, html }) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const mod = await import(origin + "/src/core/html-blocks.js");
      const extraction = mod.extractBlocks(doc);
      return { ...extraction, ...mod.linearize(extraction.blocks, extraction.floors) };
    }, { origin, html });
    const ngaResult = await readNgaFixture(ngaFixtureHtml);
    const ngaNoiseWords = ["此网页不属于本网站", "不保证其安全性", "继续访问", "https:://"];
    await ok("W7g NGA 合成页整块取到自动闭合后的后段，并跳过站点噪声且链接只留一份",
      ngaResult.error === undefined &&
      ngaResult.text.includes("主楼自动闭合后的后段文本。") &&
      ngaResult.text.includes("楼主后续楼正文。") &&
      ngaResult.text.split(NGA_LINK_URL).length - 1 === 1 &&
      ngaNoiseWords.every((word) => !ngaResult.text.includes(word)) &&
      ["合成主题标题不进正文", "合成点赞数不进正文", "合成属地不进正文", "合成附件列表不进正文", "折叠按钮甲", "折叠按钮乙", "折叠隐藏正文"].every((word) => !ngaResult.text.includes(word)));
    await ok("W7g NGA 只保留 #0 楼 UID 的楼主楼层，图片取 http src/data-srclazy 与 data-nw/nh 并跳过表情/隐藏/空 lazy",
      ngaResult.floors.map((floor) => floor.index).join("|") === "0|6" &&
      ngaResult.floors.map((floor) => floor.author).join("|") === "UID:900001|UID:900001" &&
      !ngaResult.text.includes("读者楼回复不应进正文") &&
      ngaResult.assets.length === 3 &&
      JSON.stringify(ngaResult.assets.map((asset) => asset.src)) === JSON.stringify([
        "https://img.example.test/nga-a.png",
        "https://img.example.test/nga-b.png",
        "https://img.example.test/nga-c.png"
      ]) &&
      ngaResult.assets.map((asset) => asset.width).join("|") === "200|640|300" &&
      ngaResult.assets.map((asset) => asset.height).join("|") === "320|480|200" &&
      ngaResult.assets.map((asset) => asset.alt).join("|") === "合成图甲|合成图乙|合成图丙" &&
      ngaResult.assets.map((asset) => asset.origin.floor).join("|") === "0|0|6" &&
      ngaResult.assets.every((asset) => ngaResult.text.slice(asset.origin.offset, asset.origin.offset + 11) === `{{img:${asset.id}}}`));
    const ngaContainerMismatchHtml = ngaFixtureHtml.replace('id="postcontentandsubject6"', 'id="postcontentandsubjectX6"');
    const ngaContainerMismatch = await readNgaFixture(ngaContainerMismatchHtml);
    await ok("W7g NGA 容器 id 后缀与楼层号不一致时回退 postbox 内首个正文容器，不静默丢楼",
      ngaContainerMismatch.skipped.length === 0 &&
      ngaContainerMismatch.floors.map((floor) => floor.index).join("|") === "0|6" &&
      ngaContainerMismatch.text.includes("楼主后续楼正文。") &&
      ngaContainerMismatch.assets.length === 3 &&
      ngaContainerMismatch.assets[2].origin.floor === 6);
    const ngaUnrecognizedHtml = ngaFixtureHtml.replace('<a href="#6">#6</a>', '<a href="#6">6</a>');
    const ngaNoContainerHtml = ngaFixtureHtml.replace('id="postcontentandsubject6"', 'id="renamedNgaBody6"');
    const ngaUnrecognized = await readNgaFixture(ngaUnrecognizedHtml);
    const ngaNoContainer = await readNgaFixture(ngaNoContainerHtml);
    const ngaCollapseImageHtml = ngaFixtureHtml.replace(
      '<div class="collapse_content">折叠隐藏正文</div>',
      '<div class="collapse_content"><img src="about:blank" data-srclazy="https://img.example.test/nga-collapse.png" data-nw="50" data-nh="60" alt="折叠图"></div>'
    );
    const ngaCollapseEmptyHtml = ngaFixtureHtml.replace(
      '<div class="collapse_content">折叠隐藏正文</div>',
      '<div class="collapse_content">  <br> </div>'
    );
    const ngaCollapseImage = await readNgaFixture(ngaCollapseImageHtml);
    const ngaCollapseEmpty = await readNgaFixture(ngaCollapseEmptyHtml);
    await ok("W7g 折叠内容非空计数：可读文本 1、仅有效 http(s) 图 1，空白折叠 0 且不生成 asset",
      ngaResult.collapsedContentCount === 1 &&
      ngaCollapseImage.collapsedContentCount === 1 &&
      ngaCollapseEmpty.collapsedContentCount === 0 &&
      ngaResult.assets.length === 3 &&
      ngaCollapseImage.assets.length === 3 &&
      !ngaCollapseImage.assets.some((asset) => asset.src.includes("nga-collapse")));
    const ngaUnconfirmedHtml = ngaFixtureHtml.replace(
      "<title>合成标题 NGA玩家社区</title>",
      "<title>合成通用论坛页</title>"
    );
    const ngaLinkEvidenceHtml = ngaUnconfirmedHtml.replace(
      "https://bbs.example.test/nuke.php?func=ucp&amp;uid=900001",
      "https://bbs.nga.cn/nuke.php?func=ucp&uid=900001"
    );
    const ngaResourceEvidenceHtml = ngaUnconfirmedHtml.replace(
      'src="https://img.example.test/nga-b.png"',
      'src="https://img.nga.178.com/nga-b.png"'
    );
    const ngaUnconfirmed = await readNgaFixture(ngaUnconfirmedHtml);
    const ngaLinkEvidence = await readNgaFixture(ngaLinkEvidenceHtml);
    const ngaResourceEvidence = await readNgaFixture(ngaResourceEvidenceHtml);
    await ok("W7g NGA 站点证据：标题、nga.cn 链接、nga.178.com 资源均可确认；无证据 confirmed=false 仍按仅楼主结构处理",
      ngaResult.site === "nga" && ngaResult.confirmed === true &&
      ngaUnconfirmed.site === "nga" && ngaUnconfirmed.confirmed === false &&
      ngaUnconfirmed.floors.map((floor) => floor.index).join("|") === "0|6" &&
      ngaUnconfirmed.assets.length === 3 &&
      !ngaUnconfirmed.text.includes("读者楼回复不应进正文") &&
      ngaLinkEvidence.confirmed === true &&
      ngaLinkEvidence.floors.map((floor) => floor.index).join("|") === "0|6" &&
      ngaResourceEvidence.confirmed === true &&
      ngaResourceEvidence.floors.map((floor) => floor.index).join("|") === "0|6");
    const ngaMissingHtml = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>合成无主楼页 NGA玩家社区</title></head>
<body>
<table class="forumbox postbox">
  <tbody><tr>
    <td><a href="https://bbs.example.test/nuke.php?func=ucp&amp;uid=900003" class="userlink author b nobr">UID:900003</a><a href="#20">#20</a></td>
    <td><span id="postcontentandsubject20"><span id="postcontent20" class="postcontent ubbcode">缺少 #0 的合成正文。</span></span></td>
  </tr></tbody>
</table>
</body>
</html>`;
    const ngaMissing = await readNgaFixture(ngaMissingHtml);
    const ngaContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ngaPage = await ngaContext.newPage();
    let ngaDialogs = 0;
    ngaPage.on("dialog", async (dialog) => { ngaDialogs += 1; await dialog.accept(); });
    ngaPage.on("pageerror", (error) => errors.push(error.message));
    ngaPage.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await ngaPage.goto(origin + "/", { waitUntil: "networkidle" });
    await ngaPage.waitForTimeout(500);
    await ngaPage.locator("#fileInput").setInputFiles({
      name: "合成NGA测试页.html",
      mimeType: "text/html",
      buffer: Buffer.from(ngaFixtureHtml, "utf8")
    });
    await ngaPage.waitForFunction(() => document.querySelector("#headerTitle")?.textContent?.trim() === "合成标题", undefined, { timeout: 5000 });
    await ngaPage.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("识别为 NGA 保存页"), undefined, { timeout: 5000 });
    const ngaConfirmToast = await ngaPage.locator("#toastStack").innerText();
    const ngaTitle = await ngaPage.locator("#headerTitle").innerText();
    await ok("W7g NGA 保存页标题只去掉一次「 NGA玩家社区」后缀",
      ngaTitle === "合成标题" && !ngaTitle.includes("NGA玩家社区"));
    await ok("W7g 确认 NGA 后 toast 写明只导入楼主 2 楼（#0/#6），并 warn 有 1 处折叠内容未导入",
      ngaResult.site === "nga" &&
      ngaResult.confirmed === true &&
      ngaResult.skipped.length === 0 &&
      ngaResult.collapsedContentCount === 1 &&
      ngaConfirmToast.includes("识别为 NGA 保存页，只导入楼主 2 楼（#0/#6）") &&
      ngaConfirmToast.includes("有 1 处折叠内容未导入") &&
      !ngaConfirmToast.includes("未能确认是 NGA") &&
      !ngaConfirmToast.includes("未能识别楼层号") &&
      !ngaConfirmToast.includes("UID:900001"));
    await ngaPage.locator('.style-switch button[data-style="collage"]').click();
    await ngaPage.waitForTimeout(500);
    await ngaPage.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    const ngaState = () => ngaPage.evaluate(() => ({
      title: document.querySelector("#headerTitle").innerText,
      source: document.querySelector("#sourceInput").value,
      stored: localStorage.getItem("dice-reel-demo-project-v1"),
      shots: document.querySelectorAll(".shot-card").length,
      canvas: document.querySelector("#previewCanvas").toDataURL()
    }));
    const ngaBefore = await ngaState();
    const ngaDialogsBefore = ngaDialogs;
    await ngaPage.locator("#fileInput").setInputFiles({
      name: "合成缺主楼.html",
      mimeType: "text/html",
      buffer: Buffer.from(ngaMissingHtml, "utf8")
    });
    await ngaPage.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("未找到主楼（#0）"), undefined, { timeout: 5000 });
    await ngaPage.waitForTimeout(200);
    const ngaToast = await ngaPage.locator("#toastStack").innerText();
    const ngaAfter = await ngaState();
    await ok("W7g 缺 #0 的 NGA 页被拒：提示未找到主楼且标题/原文/存档/画面不变、不弹确认",
      ngaMissing.error === "未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面" &&
      ngaMissing.blocks.length === 0 && ngaMissing.floors.length === 0 &&
      ngaToast.includes("未找到主楼（#0）") && ngaToast.includes("请保存含第 1 楼的页面") &&
      ngaDialogs === ngaDialogsBefore &&
      JSON.stringify(ngaAfter) === JSON.stringify(ngaBefore));
    await ngaPage.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    await ngaPage.locator("#fileInput").setInputFiles({
      name: "合成楼层号异常.html",
      mimeType: "text/html",
      buffer: Buffer.from(ngaUnrecognizedHtml, "utf8")
    });
    await ngaPage.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("有 1 楼未能识别楼层号或正文容器，未导入"), undefined, { timeout: 5000 });
    await ngaPage.waitForTimeout(350);
    const ngaSkippedToast = await ngaPage.locator("#toastStack").innerText();
    const ngaSkippedSource = await ngaPage.locator("#sourceInput").inputValue();
    const ngaSkippedStored = JSON.parse(await ngaPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
    await ok("W7g 楼主楼号无法识别/正文容器缺失计入 skipped、不进 floors；实际导入 warn 1 楼并只收可识别楼层",
      ngaUnrecognized.site === "nga" &&
      ngaUnrecognized.floors.map((floor) => floor.index).join("|") === "0" &&
      ngaUnrecognized.skipped.length === 1 &&
      ngaUnrecognized.skipped[0].index === null &&
      ngaUnrecognized.skipped[0].reason === "楼层号无法识别" &&
      ngaUnrecognized.text.includes("主楼自动闭合后的后段文本。") &&
      !ngaUnrecognized.text.includes("楼主后续楼正文。") &&
      ngaUnrecognized.assets.length === 2 &&
      ngaNoContainer.floors.map((floor) => floor.index).join("|") === "0" &&
      ngaNoContainer.skipped.length === 1 &&
      ngaNoContainer.skipped[0].index === 6 &&
      ngaNoContainer.skipped[0].reason === "正文容器未找到" &&
      !ngaNoContainer.text.includes("楼主后续楼正文。") &&
      ngaSkippedToast.includes("有 1 楼未能识别楼层号或正文容器，未导入") &&
      ngaSkippedToast.includes("识别为 NGA 保存页，只导入楼主 1 楼（#0）") &&
      ngaSkippedSource.includes("主楼自动闭合后的后段文本。") &&
      !ngaSkippedSource.includes("楼主后续楼正文。") &&
      ngaSkippedStored.source?.text === ngaSkippedSource);
    await ngaPage.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    await ngaPage.locator("#fileInput").setInputFiles({
      name: "合成未确认站点.html",
      mimeType: "text/html",
      buffer: Buffer.from(ngaUnconfirmedHtml, "utf8")
    });
    await ngaPage.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("未能确认是 NGA"), undefined, { timeout: 5000 });
    await ngaPage.waitForFunction(() => (document.querySelector("#sourceInput")?.value || "").includes("楼主后续楼正文。"), undefined, { timeout: 5000 });
    await ngaPage.waitForTimeout(350);
    const ngaUnconfirmedToast = await ngaPage.locator("#toastStack").innerText();
    const ngaUnconfirmedSource = await ngaPage.locator("#sourceInput").inputValue();
    const ngaUnconfirmedStored = JSON.parse(await ngaPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
    const ngaUnconfirmedTitle = await ngaPage.locator("#headerTitle").innerText();
    await ngaContext.close();
    await ok("W7g 无 NGA 证据时经 #fileInput 仍按仅楼主导入 2 楼并 warn「未能确认是 NGA…请核对是否漏楼」",
      ngaUnconfirmedToast.includes("未能确认是 NGA，已按“仅楼主”口径导入 2 楼，请核对是否漏楼") &&
      !ngaUnconfirmedToast.includes("识别为 NGA 保存页") &&
      ngaUnconfirmedSource.includes("主楼自动闭合后的后段文本。") &&
      ngaUnconfirmedSource.includes("楼主后续楼正文。") &&
      !ngaUnconfirmedSource.includes("读者楼回复不应进正文") &&
      ngaUnconfirmedStored.source?.text === ngaUnconfirmedSource &&
      ngaUnconfirmedTitle === "合成未确认站点");

  }
  if (!withExport) {
    // ================= W7h：正文图片代理 UI（fake 上游只返回自制 PNG/截断；零真实 NGA 请求） =================
    const w7hContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const w7hPage = await w7hContext.newPage();
    const w7hExpectedNetworkErrors = [];
    w7hPage.on("dialog", async (dialog) => { await dialog.accept(); });
    w7hPage.on("pageerror", (error) => errors.push(error.message));
    w7hPage.on("console", (message) => {
      if (message.type() !== "error") return;
      const url = message.location().url || "";
      // 故意制造一次 Content-Length 不匹配的截断流，Chrome 会为这次网络资源失败打一条
      // ERR_CONTENT_LENGTH_MISMATCH 控制台错误；它是 W7h 的预期观测，单独计数，不是脚本错误。
      if (message.text().includes("net::ERR_CONTENT_LENGTH_MISMATCH") && url.includes("/api/nga-image?url=") && url.includes("retry-cut.png")) {
        w7hExpectedNetworkErrors.push(message.text());
        return;
      }
      errors.push(message.text());
    });
    const w7hPageProxyRequests = [];
    w7hPage.on("request", (request) => { if (request.url().includes("/api/nga-image")) w7hPageProxyRequests.push(request.url()); });
    const readW7hState = () => w7hPage.evaluate(() => {
      const rows = [...document.querySelectorAll("#imageBindList .image-bind-row")].map((row) => {
        const select = row.querySelector('[data-action="select-image"]');
        const img = row.querySelector("img.image-bind-thumb");
        return {
          assetId: select?.getAttribute("data-asset-id") || "",
          text: row.innerText || "",
          html: row.outerHTML,
          thumbSrc: img?.getAttribute("src") || null
        };
      });
      const button = document.querySelector("#ngaImageFetchButton");
      const cancel = document.querySelector("#ngaImageCancelButton");
      return {
        rows,
        status: document.querySelector("#ngaImageFetchStatus")?.textContent || "",
        count: document.querySelector("#imageBindCount")?.textContent || "",
        buttonText: button?.textContent?.trim() || "",
        buttonHidden: button?.hidden ?? true,
        buttonDisabled: button?.disabled ?? true,
        cancelHidden: cancel?.hidden ?? true,
        cancelDisabled: cancel?.disabled ?? true,
        inPanel: !!document.querySelector("#imageBindPanel #ngaImageFetchButton"),
        statusLive: document.querySelector("#ngaImageFetchStatus")?.getAttribute("aria-live") || "",
        panelHidden: document.querySelector("#imageBindPanel")?.hidden ?? true,
        history: Array.isArray(window.__w7hStatusHistory) ? [...window.__w7hStatusHistory] : null,
        puts: Array.isArray(window.__w7hPuts) ? [...window.__w7hPuts] : null,
        urlEvents: window.__w7hUrlEvents
          ? { created: window.__w7hUrlEvents.created.map((event) => ({ ...event })), revoked: [...window.__w7hUrlEvents.revoked] }
          : null,
        skipPuts: Array.isArray(window.__w7hSkipPuts) ? [...window.__w7hSkipPuts] : null,
        skipRevokes: Array.isArray(window.__w7hSkipRevokes) ? [...window.__w7hSkipRevokes] : null
      };
    });
    const readW7hDigests = () => w7hPage.evaluate(async () => {
      const records = await new Promise((resolve, reject) => {
        const request = indexedDB.open("dice-reel-image-bindings", 1);
        request.onerror = () => reject(request.error);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains("bindings")) db.createObjectStore("bindings", { keyPath: "key" });
        };
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains("bindings")) { db.close(); resolve([]); return; }
          const tx = db.transaction("bindings", "readonly");
          const all = tx.objectStore("bindings").getAll();
          all.onerror = () => { db.close(); reject(all.error); };
          all.onsuccess = () => { db.close(); resolve(all.result || []); };
        };
      });
      const hex = (buffer) => [...new Uint8Array(buffer)].map((value) => value.toString(16).padStart(2, "0")).join("");
      const out = [];
      for (const record of records) {
        const bytes = await record.file.arrayBuffer();
        out.push({
          key: record.key,
          name: record.name,
          type: record.type,
          size: record.size,
          savedAt: record.savedAt,
          fileName: record.file.name,
          fileType: record.file.type,
          fileSize: record.file.size,
          sha256: hex(await crypto.subtle.digest("SHA-256", bytes))
        });
      }
      return out.sort((a, b) => a.key.localeCompare(b.key));
    });
    const waitForW7hDigests = async (predicate, label, timeout = 8000) => {
      const deadline = Date.now() + timeout;
      let records = [];
      while (Date.now() < deadline) {
        records = await readW7hDigests();
        if (predicate(records)) return records;
        await w7hPage.waitForTimeout(60);
      }
      throw new Error(`等待 W7h 本地图片缓存超时：${label}（当前 ${records.length} 条：${records.map((record) => `${record.key}/${record.name}`).join("、")}）`);
    };
    const waitW7hRow = (assetId, mode, namePart = "") => w7hPage.waitForFunction(({ id, mode: want, part }) => {
      const row = [...document.querySelectorAll("#imageBindList .image-bind-row")]
        .find((node) => node.querySelector('[data-action="select-image"]')?.getAttribute("data-asset-id") === id);
      if (!row) return false;
      const text = row.innerText || "";
      if (want === "bound") return text.includes("已绑定") && !text.includes("无法显示") && text.includes(part) && !!row.querySelector("img.image-bind-thumb");
      if (want === "broken") return text.includes("无法显示") && row.classList.contains("is-broken") && text.includes(part);
      if (want === "unbound") return text.includes("未绑定") && !row.querySelector("img.image-bind-thumb");
      return false;
    }, { id: assetId, mode, part: namePart }, { timeout: 6000 });
    const bindW7hFile = async (assetId, name, buffer) => {
      const [chooser] = await Promise.all([
        w7hPage.waitForEvent("filechooser"),
        w7hPage.locator(`#imageBindList [data-action="bind-image"][data-asset-id="${assetId}"]`).click()
      ]);
      await chooser.setFiles({ name, mimeType: "image/png", buffer });
    };
    try {
      await w7hPage.goto(origin + "/", { waitUntil: "networkidle" });
      await w7hPage.waitForTimeout(400);
      const w7hMockStart = w7hMock.requests.length;
      const w7hProxyStart = w7hPageProxyRequests.length;
      const W7H_ROOT = "https://img.nga.cn/w7h-fixture";
      const w7hUrls = {
        bound: `${W7H_ROOT}/bound-keep.png`,
        shared: `${W7H_ROOT}/shared-bound.png`,
        broken: `${W7H_ROOT}/broken-redo.png`,
        retry: `${W7H_ROOT}/retry-cut.png`,
        dupe: `${W7H_ROOT}/dupe-unbound.png`
      };
      // 8 个正文图节点 / 5 个唯一 URL：001 有效已有；002 有效已有且与 003 同 URL；004 broken；005/006 同 URL 首次截断；007/008 同 URL 未绑定。
      const w7hSrcs = [w7hUrls.bound, w7hUrls.shared, w7hUrls.shared, w7hUrls.broken, w7hUrls.retry, w7hUrls.retry, w7hUrls.dupe, w7hUrls.dupe];
      const w7hImgs = w7hSrcs.map((src, index) => `<br><img src="about:blank" data-srclazy="${src}" data-nw="${index % 2 ? 200 : 320}" data-nh="${index % 2 ? 320 : 200}" alt="合成正文图${index + 1}"><br>`).join("\n");
      const w7hHtml = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>W7h 合成正文图 NGA玩家社区</title></head><body>
<div class="postbox">
  <a href="#0">#0</a>
  <a class="author" href="https://bbs.nga.cn/nuke.php?func=ucp&amp;uid=900001">UID:900001</a>
  <div class="postcontent ubbcode" id="postcontentandsubject0">W7h 合成夹具正文，只用于图片绑定自检。
${w7hImgs}
  </div>
</div>
</body></html>`;
      await w7hPage.locator("#fileInput").setInputFiles({
        name: "W7h 合成 NGA 保存页.html",
        mimeType: "text/html",
        buffer: Buffer.from(w7hHtml, "utf8")
      });
      await w7hPage.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("检测到 8 张正文图（5 个不同地址）"), undefined, { timeout: 5000 });
      await w7hPage.waitForTimeout(380);
      const w7hToast = await w7hPage.locator("#toastStack").innerText();
      const w7hImported = await readW7hState();
      const w7hImportStored = JSON.parse(await w7hPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
      await ok("W7h 导入合成 NGA 保存页仅追加「检测到 8 张正文图（5 个不同地址）」提示且未点按钮不请求代理；按钮/状态口就位",
        w7hToast.includes("检测到 8 张正文图（5 个不同地址）") &&
        w7hToast.includes("识别为 NGA 保存页") &&
        w7hMock.requests.length === w7hMockStart &&
        w7hPageProxyRequests.length === w7hProxyStart &&
        w7hImportStored.assets?.length === 8 && new Set(w7hImportStored.assets.map((asset) => asset.src)).size === 5 &&
        w7hImported.rows.length === 8 && w7hImported.inPanel &&
        w7hImported.buttonText === "拉取正文图片" && w7hImported.buttonHidden === false && w7hImported.buttonDisabled === false &&
        w7hImported.cancelHidden === true && w7hImported.statusLive === "polite");

      // 已有有效绑定 001（独占 URL）与 002（与 003 同 URL），以及 broken 004（合成坏字节走既有 decode→broken）。
      await bindW7hFile("001", "已有保留.png", SELF_MADE_PNG);
      await waitW7hRow("001", "bound", "已有保留.png");
      await waitForW7hDigests((records) => records.some((record) => record.key === "bound-keep" && record.name === "已有保留.png"), "001 已有保留.png 落库");
      await bindW7hFile("002", "共享已有.png", SELF_MADE_PNG);
      await waitW7hRow("002", "bound", "共享已有.png");
      await waitForW7hDigests((records) => records.some((record) => record.key === "shared-bound" && record.name === "共享已有.png"), "002 共享已有.png 落库");
      await bindW7hFile("004", "损坏旧图.png", Buffer.from("这不是有效图片的合成字节", "utf8"));
      await waitW7hRow("004", "broken", "损坏旧图.png");
      const w7hRecordsBefore = await waitForW7hDigests((records) => records.length === 2, "首轮拉取前仅有两条有效旧记录");
      await w7hPage.evaluate(() => {
        window.__w7hPuts = [];
        window.__w7hOriginalPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (record, ...rest) {
          try { window.__w7hPuts.push(record && record.key); } catch {
            // 自检记录键名失败不应改变真实 put 的行为。
          }
          return window.__w7hOriginalPut.call(this, record, ...rest);
        };
        window.__w7hUrlEvents = { created: [], revoked: [] };
        const objectIds = new WeakMap();
        let nextObjectId = 1;
        window.__w7hOriginalCreateObjectURL = URL.createObjectURL;
        window.__w7hOriginalRevokeObjectURL = URL.revokeObjectURL;
        URL.createObjectURL = function (object) {
          const url = window.__w7hOriginalCreateObjectURL.call(URL, object);
          let objectId = objectIds.get(object);
          if (!objectId) {
            objectId = nextObjectId;
            nextObjectId += 1;
            objectIds.set(object, objectId);
          }
          window.__w7hUrlEvents.created.push({ url, objectId, isFile: object instanceof File, name: object?.name || "", type: object?.type || "", size: object?.size ?? null });
          return url;
        };
        URL.revokeObjectURL = function (url) {
          window.__w7hUrlEvents.revoked.push(url);
          return window.__w7hOriginalRevokeObjectURL.call(URL, url);
        };
        const status = document.querySelector("#ngaImageFetchStatus");
        window.__w7hStatusHistory = [status?.textContent || ""];
        const observer = new MutationObserver(() => {
          const text = status?.textContent || "";
          if (window.__w7hStatusHistory[window.__w7hStatusHistory.length - 1] !== text) window.__w7hStatusHistory.push(text);
        });
        observer.observe(status, { childList: true, subtree: true, characterData: true });
        window.__w7hStatusObserver = observer;
      });
      const w7hBefore = await readW7hState();
      const w7hStoredBefore = await w7hPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
      await w7hPage.locator("#ngaImageFetchButton").click();
      await w7hPage.waitForFunction(() => (document.querySelector("#ngaImageFetchStatus")?.textContent || "").startsWith("已完成："), undefined, { timeout: 15000 });
      const w7hRecordsFirst = await waitForW7hDigests((records) => {
        const keys = records.map((record) => record.key);
        return records.length === 4 && ["bound-keep", "broken-redo", "dupe-unbound", "shared-bound"].every((key) => keys.includes(key)) && !keys.includes("retry-cut");
      }, "首轮：4 个成功 key 落库、retry-cut 未写");
      await w7hPage.waitForTimeout(180);
      const w7hFirst = await readW7hState();
      const w7hRecordsSettled = await readW7hDigests();
      const w7hFirstRow = (id) => w7hFirst.rows.find((row) => row.assetId === id);
      const w7hBeforeRow = (id) => w7hBefore.rows.find((row) => row.assetId === id);
      const w7hFirstRecord = (key) => w7hRecordsSettled.find((record) => record.key === key);
      const w7hFirstRequests = w7hMock.requests.slice(w7hMockStart);
      const w7hFirstPaths = w7hFirstRequests.map((request) => request.path.split("/").pop()).sort();
      await ok("W7h 点击后按完整 URL 去重只请求 4 个可拉 URL、已有 bound-keep 不请求；浏览器代理请求 4 次、上游并发≤2、出站仅 UA+Accept",
        JSON.stringify(w7hFirstPaths) === JSON.stringify(["broken-redo.png", "dupe-unbound.png", "retry-cut.png", "shared-bound.png"]) &&
        new Set(w7hFirstRequests.map((request) => request.url)).size === 4 &&
        w7hPageProxyRequests.length - w7hProxyStart === 4 &&
        w7hBefore.count === "已绑定 2 / 8" &&
        w7hMock.maxActive <= 2 && w7hMock.active === 0 &&
        w7hFirstRequests.every((request) => request.method === "GET" && request.redirectMode === "manual" &&
          Object.keys(request.headers).sort().join(",") === "accept,user-agent" &&
          request.headers["user-agent"].includes("Chrome/") && request.headers.accept === "image/*" &&
          !request.headers.cookie && !request.headers.authorization));

      const w7hRecord001 = w7hRecordsBefore.find((record) => record.key === "bound-keep");
      const w7hRecord002 = w7hRecordsBefore.find((record) => record.key === "shared-bound");
      const w7hOldUrl001 = w7hBeforeRow("001").thumbSrc;
      const w7hOldUrl002 = w7hBeforeRow("002").thumbSrc;
      await ok("W7h 默认跳过 2 张已有有效绑定：001/002 binding 行、objectURL、IDB record（含 sha256/savedAt）逐字不变，无 revoke/put，汇总含「跳过 2 张已有绑定」",
        w7hFirst.status.includes("跳过 2 张已有绑定") &&
        w7hFirstRow("001").html === w7hBeforeRow("001").html && w7hFirstRow("002").html === w7hBeforeRow("002").html &&
        !!w7hOldUrl001 && w7hFirstRow("001").thumbSrc === w7hOldUrl001 &&
        !!w7hOldUrl002 && w7hFirstRow("002").thumbSrc === w7hOldUrl002 &&
        !w7hFirst.urlEvents.revoked.includes(w7hOldUrl001) && !w7hFirst.urlEvents.revoked.includes(w7hOldUrl002) &&
        !w7hFirst.urlEvents.created.some((event) => event.name === "已有保留.png" || event.name === "共享已有.png") &&
        JSON.stringify(w7hFirstRecord("bound-keep")) === JSON.stringify(w7hRecord001) &&
        JSON.stringify(w7hFirstRecord("shared-bound")) === JSON.stringify(w7hRecord002) &&
        !w7hFirst.puts.includes("bound-keep") && !w7hFirst.puts.includes("shared-bound"));

      const w7hCreated003 = w7hFirst.urlEvents.created.find((event) => event.url === w7hFirstRow("003")?.thumbSrc);
      await ok("W7h 混合同 key 组仍只请求一次：003 当次会话绑定新 File 并 decode（shared-bound.png、未写入缓存），旧缓存 record 仍为共享已有.png 且无 put 覆盖",
        w7hFirstRow("003").text.includes("已绑定") && w7hFirstRow("003").text.includes("shared-bound.png") &&
        w7hFirstRow("003").text.includes("本次选择") && w7hFirstRow("003").text.includes("未写入缓存") &&
        w7hFirstRow("003").thumbSrc !== w7hOldUrl002 &&
        !!w7hCreated003 && w7hCreated003.isFile && w7hCreated003.name === "shared-bound.png" &&
        w7hFirstRecord("shared-bound").name === "共享已有.png" &&
        w7hFirstRequests.filter((request) => request.path.endsWith("/shared-bound.png")).length === 1);

      const w7hHistory = w7hFirst.history || [];
      await ok("W7h 截断必须判失败：005/006 未建 binding/无 objectURL/无 IDB/无 put，状态含「已绑定 6/8 张」「1 个地址拉取失败，影响 2 张图」与可读原因；进度历史分母始终节点数 8",
        w7hFirstRow("005").text.includes("未绑定") && !w7hFirstRow("005").thumbSrc &&
        w7hFirstRow("006").text.includes("未绑定") && !w7hFirstRow("006").thumbSrc &&
        !w7hFirstRecord("retry-cut") && !w7hFirst.puts.includes("retry-cut") &&
        !w7hFirst.urlEvents.created.some((event) => event.name === "retry-cut.png") &&
        w7hFirst.status.includes("已绑定 6/8 张") &&
        w7hFirst.status.includes("1 个地址拉取失败，影响 2 张图") &&
        w7hFirst.status.includes("失败 1：retry-cut.png（影响 2 张）：") && w7hFirst.status.includes("中断") &&
        w7hFirst.count === "已绑定 6 / 8" &&
        w7hExpectedNetworkErrors.length === 1 &&
        w7hHistory.some((text) => text.includes("正在拉取正文图片") && text.includes("已请求")) &&
        w7hHistory.some((text) => /已绑定 [0-5]\/8 张/.test(text)) &&
        w7hHistory.filter((text) => text.includes("已绑定")).every((text) => /已绑定 \d+\/8 张/.test(text)) &&
        w7hRecordsSettled.length === 4 && !w7hFirst.puts.includes("bound-keep"));

      await ok("W7h broken 004 被重新拉取并恢复有效绑定/写入新缓存；重复 URL 的 007/008 都绑定且是同一个 File 对象（同一 createObjectURL objectId）",
        w7hFirstRow("004").text.includes("已绑定") && w7hFirstRow("004").text.includes("broken-redo.png") && !w7hFirstRow("004").text.includes("无法显示") &&
        w7hFirstRecord("broken-redo")?.name === "broken-redo.png" &&
        w7hFirstRow("007").text.includes("已绑定") && w7hFirstRow("008").text.includes("已绑定") &&
        w7hFirstRow("007").text.includes("dupe-unbound.png") && w7hFirstRow("008").text.includes("dupe-unbound.png") &&
        (() => {
          const created = w7hFirst.urlEvents.created;
          const a = created.find((event) => event.url === w7hFirstRow("007").thumbSrc);
          const b = created.find((event) => event.url === w7hFirstRow("008").thumbSrc);
          return !!a && !!b && a.objectId === b.objectId && a.isFile && a.name === "dupe-unbound.png" && a.type === "image/png" && a.size === SELF_MADE_PNG.length;
        })());

      const w7hRecordCountBeforeRetry = w7hRecordsSettled.length;
      const w7hPutsBeforeRetry = w7hFirst.puts.length;
      const w7hAttemptsBeforeRetry = w7hMock.attempts.get("/w7h-fixture/retry-cut.png");
      const w7hRequestsBeforeRetry = w7hMock.requests.length;
      const w7hProxyBeforeRetry = w7hPageProxyRequests.length;
      await w7hPage.locator("#ngaImageFetchButton").click();
      await w7hPage.waitForFunction(() => (document.querySelector("#ngaImageFetchStatus")?.textContent || "").includes("已完成：已绑定 8/8 张"), undefined, { timeout: 15000 });
      await waitForW7hDigests((records) => records.length === 5 && records.some((record) => record.key === "retry-cut" && record.name === "retry-cut.png"), "重试成功后 retry-cut 落库");
      await w7hPage.waitForTimeout(180);
      const w7hRetry = await readW7hState();
      const w7hRecordsAfterRetry = await readW7hDigests();
      const w7hRetryRequests = w7hMock.requests.slice(w7hRequestsBeforeRetry);
      const w7hPutsAfterRetry = w7hRetry.puts.slice(w7hPutsBeforeRetry);
      const w7hStoredAfterRetry = await w7hPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
      await ok("W7h 再点只重试失败 URL：只新增 1 次 retry-cut 请求、成功绑定 005/006（同 File）并落库；最终「已绑定 8/8 张」「跳过 6 张已有绑定」，不再报失败，项目 JSON/localStorage 未改",
        w7hRetryRequests.length === 1 && w7hRetryRequests[0].path.endsWith("/retry-cut.png") &&
        w7hPageProxyRequests.length - w7hProxyBeforeRetry === 1 &&
        w7hMock.attempts.get("/w7h-fixture/retry-cut.png") === w7hAttemptsBeforeRetry + 1 &&
        w7hRetry.status.includes("已完成：已绑定 8/8 张") &&
        w7hRetry.status.includes("跳过 6 张已有绑定") && !w7hRetry.status.includes("个地址拉取失败") &&
        w7hRetry.count === "已绑定 8 / 8" &&
        w7hRetry.rows.every((row) => row.text.includes("已绑定") && !row.text.includes("无法显示") && !row.text.includes("未绑定")) &&
        w7hRetry.rows.find((row) => row.assetId === "005").text.includes("retry-cut.png") &&
        w7hRetry.rows.find((row) => row.assetId === "006").text.includes("retry-cut.png") &&
        (() => {
          const created = w7hRetry.urlEvents.created;
          const a = created.find((event) => event.url === w7hRetry.rows.find((row) => row.assetId === "005").thumbSrc);
          const b = created.find((event) => event.url === w7hRetry.rows.find((row) => row.assetId === "006").thumbSrc);
          return !!a && !!b && a.objectId === b.objectId && a.name === "retry-cut.png" && a.type === "image/png";
        })() &&
        w7hRecordsAfterRetry.length === w7hRecordCountBeforeRetry + 1 &&
        w7hPutsAfterRetry.length > 0 && w7hPutsAfterRetry.every((key) => key === "retry-cut") &&
        w7hRetry.puts.filter((key) => key === "shared-bound").length === 0 &&
        w7hStoredAfterRetry === w7hStoredBefore &&
        w7hRecordsAfterRetry.find((record) => record.key === "shared-bound")?.name === "共享已有.png" &&
        w7hRecordsAfterRetry.find((record) => record.key === "shared-bound")?.savedAt === w7hRecord002.savedAt);

      await w7hPage.reload({ waitUntil: "networkidle" });
      await w7hPage.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 8 / 8", undefined, { timeout: 8000 });
      await w7hPage.waitForTimeout(250);
      const w7hAfterReload = await readW7hState();
      const w7hRecordsAfterReload = await readW7hDigests();
      const w7hStoredAfterReload = await w7hPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
      const w7hReloadRow = (id) => w7hAfterReload.rows.find((row) => row.assetId === id);
      await ok("W7h 刷新后 8/8 全部由 IndexedDB 恢复（无 broken、来自上次缓存），混合同 key 的 003 回到旧记录「共享已有.png」，5 条记录逐字不变；状态提示全部已有无需拉取",
        w7hAfterReload.rows.length === 8 &&
        w7hAfterReload.rows.every((row) => row.text.includes("已绑定") && row.text.includes("来自上次缓存") && !row.text.includes("无法显示")) &&
        w7hAfterReload.count === "已绑定 8 / 8" &&
        w7hReloadRow("002").text.includes("共享已有.png") && w7hReloadRow("003").text.includes("共享已有.png") &&
        !w7hReloadRow("003").text.includes("shared-bound.png") &&
        w7hReloadRow("004").text.includes("broken-redo.png") && w7hReloadRow("005").text.includes("retry-cut.png") &&
        w7hReloadRow("007").text.includes("dupe-unbound.png") && w7hReloadRow("008").text.includes("dupe-unbound.png") &&
        JSON.stringify(w7hRecordsAfterReload) === JSON.stringify(w7hRecordsAfterRetry) &&
        w7hAfterReload.status.includes("全部已有本地图片，无需拉取") && w7hAfterReload.status.includes("跳过 8 张已有绑定") &&
        w7hStoredAfterReload === w7hStoredBefore);

      await w7hPage.evaluate(() => {
        window.__w7hSkipPuts = [];
        window.__w7hSkipOriginalPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (record, ...rest) {
          window.__w7hSkipPuts.push(record && record.key);
          return window.__w7hSkipOriginalPut.call(this, record, ...rest);
        };
        window.__w7hSkipRevokes = [];
        window.__w7hSkipOriginalRevoke = URL.revokeObjectURL;
        URL.revokeObjectURL = function (url) {
          window.__w7hSkipRevokes.push(url);
          return window.__w7hSkipOriginalRevoke.call(URL, url);
        };
      });
      const w7hBeforeSkip = await readW7hState();
      const w7hSkipRequestCount = w7hMock.requests.length;
      const w7hSkipProxyCount = w7hPageProxyRequests.length;
      await w7hPage.locator("#ngaImageFetchButton").click();
      await w7hPage.waitForFunction(() => {
        const text = document.querySelector("#ngaImageFetchStatus")?.textContent || "";
        return text.includes("已绑定 8/8 张") && text.includes("跳过 8 张已有绑定");
      }, undefined, { timeout: 5000 });
      await w7hPage.waitForTimeout(150);
      const w7hAfterSkip = await readW7hState();
      await ok("W7h S=N 全部跳过：点击只显示「已绑定 8/8 张」「跳过 8 张已有绑定」「全部已有本地图片，无需拉取」，不发请求、不 put/revoke，行与 IDB 逐字不变，按钮恢复可用",
        w7hMock.requests.length === w7hSkipRequestCount && w7hPageProxyRequests.length === w7hSkipProxyCount &&
        w7hAfterSkip.skipPuts.length === 0 && w7hAfterSkip.skipRevokes.length === 0 &&
        w7hAfterSkip.rows.length === 8 && w7hAfterSkip.rows.every((row, index) => row.html === w7hBeforeSkip.rows[index].html) &&
        JSON.stringify(await readW7hDigests()) === JSON.stringify(w7hRecordsAfterReload) &&
        w7hAfterSkip.status.includes("已绑定 8/8 张") && w7hAfterSkip.status.includes("跳过 8 张已有绑定") && w7hAfterSkip.status.includes("全部已有本地图片，无需拉取") &&
        w7hAfterSkip.buttonDisabled === false && w7hAfterSkip.cancelHidden === true && w7hAfterSkip.count === "已绑定 8 / 8");

      // 取消：解除 008 后把 mock 延迟调长，点拉取→busy/取消按钮出现→点取消→恢复并汇总已成功/未完成。
      await w7hPage.locator('#imageBindList [data-action="unbind-image"][data-asset-id="008"]').click();
      await w7hPage.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 7 / 8", undefined, { timeout: 5000 });
      w7hMock.delayMs = 400;
      const w7hCancelRequestCount = w7hMock.requests.length;
      await w7hPage.locator("#ngaImageFetchButton").click();
      await w7hPage.waitForFunction(() => document.querySelector("#ngaImageFetchButton")?.disabled === true && document.querySelector("#ngaImageCancelButton")?.hidden === false, undefined, { timeout: 2000 });
      const w7hBusy = await readW7hState();
      await w7hPage.locator("#ngaImageCancelButton").click();
      await w7hPage.waitForFunction(() => (document.querySelector("#ngaImageFetchStatus")?.textContent || "").includes("已取消："), undefined, { timeout: 5000 });
      await w7hPage.waitForTimeout(100);
      const w7hAfterCancel = await readW7hState();
      await ok("W7h 拉取期间显示 busy/取消按钮；点取消后恢复按钮并汇总「已取消：已绑定 7/8 张」「已成功 0 个地址，未完成 1 个地址」，未完成 URL 不建 binding/不写 IDB",
        w7hBusy.buttonDisabled === true && w7hBusy.cancelHidden === false &&
        w7hBusy.status.includes("正在拉取正文图片：已绑定 7/8 张") &&
        w7hAfterCancel.buttonDisabled === false && w7hAfterCancel.cancelHidden === true &&
        w7hAfterCancel.status.includes("已取消：已绑定 7/8 张") && w7hAfterCancel.status.includes("跳过 7 张已有绑定") &&
        w7hAfterCancel.status.includes("已成功 0 个地址，未完成 1 个地址") && !w7hAfterCancel.status.includes("个地址拉取失败") &&
        w7hAfterCancel.rows.find((row) => row.assetId === "008").text.includes("未绑定") &&
        w7hAfterCancel.skipPuts.length === 0 && w7hMock.active === 0 &&
        w7hMock.requests.length === w7hCancelRequestCount + 1 && w7hMock.requests.at(-1).path.endsWith("/dupe-unbound.png") &&
        w7hMock.attempts.get("/w7h-fixture/dupe-unbound.png") === 2);
      w7hMock.delayMs = 30;

      // 孤儿 asset：只留 NGA assets、没有 image 节点时按钮必须隐藏（不能仅凭 assets 误显示）。
      const w7hOrphanProject = JSON.parse(w7hStoredBefore);
      w7hOrphanProject.title = "W7h 孤儿素材按钮自检";
      w7hOrphanProject.nodes = w7hOrphanProject.nodes.filter((node) => node.kind !== "image");
      const w7hOrphanRequests = w7hMock.requests.length;
      await w7hPage.locator("#projectInput").setInputFiles({
        name: "W7h 孤儿素材自检.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(w7hOrphanProject), "utf8")
      });
      await w7hPage.waitForFunction(() => (document.querySelector("#headerTitle")?.textContent || "").trim() === "W7h 孤儿素材按钮自检", undefined, { timeout: 5000 });
      await w7hPage.waitForTimeout(250);
      const w7hOrphan = await readW7hState();
      await ok("W7h 仅孤儿 assets（有 img.nga.cn URL、无 image 节点）不显示拉取按钮；面板隐藏且不联网",
        w7hOrphan.panelHidden === true && w7hOrphan.buttonHidden === true && w7hOrphan.buttonDisabled === true &&
        w7hOrphan.rows.length === 0 && w7hOrphan.count === "已绑定 0 / 0" &&
        w7hMock.requests.length === w7hOrphanRequests);
    } finally {
      w7hMock.delayMs = 30;
      await w7hContext.close().catch(() => {});
    }
  }
  if (!withExport) {
    // ================= W8 链接导入：全部合成 HTML / fake page，不访问真实 NGA、不连 9333 =================
    const w8Context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const w8Page = await w8Context.newPage();
    const w8ErrorsStart = errors.length;
    const w8RealNgaRequests = [];
    const watchW8Network = (target) => {
      target.on("request", (request) => {
        try {
          const host = new URL(request.url()).hostname;
          if (host === "nga.cn" || host.endsWith(".nga.cn") || host === "nga.178.com" || host.endsWith(".nga.178.com")) {
            w8RealNgaRequests.push(request.url());
          }
        } catch {}
      });
    };
    watchW8Network(w8Context);
    w8Page.on("pageerror", (error) => errors.push(error.message));
    w8Page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    const w8ImageRequests = [];
    w8Page.on("request", (request) => { if (request.url().includes("/api/nga-image")) w8ImageRequests.push(request.url()); });
    const w8Dialogs = [];
    let w8DialogAction = "accept";
    w8Page.on("dialog", async (dialog) => {
      w8Dialogs.push(dialog.message());
      if (w8DialogAction === "dismiss") await dialog.dismiss();
      else await dialog.accept();
    });
    const w8ParseContext = await browser.newContext();
    watchW8Network(w8ParseContext);
    await w8ParseContext.route("**/*", (route) => route.abort());
    const w8ParsePage = await w8ParseContext.newPage();
    w8MockPage = w8ParsePage;
    await w8Page.goto(origin + "/", { waitUntil: "networkidle" });
    await w8Page.waitForTimeout(400);

    const w8Esc = (value) => String(value ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    const w8NgaImg = (name) => `<img src="about:blank" data-srclazy="https://img.nga.cn/w8/${name}.png" data-nw="120" data-nh="80" alt="${w8Esc(name)}">`;
    const w8NgaPost = ({ index, uid = 900001, body = "", firstAuthor = "", extraAuthor = "被引用者甲" }) => `<table class="forumbox postbox"><tbody><tr><td><a href="https://bbs.nga.cn/nuke.php?func=ucp&amp;uid=${uid}" class="userlink author b nobr">${w8Esc(firstAuthor)}</a>${extraAuthor ? `<a href="https://bbs.nga.cn/nuke.php?func=ucp&amp;uid=999999" class="userlink author b nobr">${w8Esc(extraAuthor)}</a>` : ""}<a href="#${index}" class="small_colored_text_btn">#${index}</a></td><td><span id="postcontentandsubject${index}"><span id="postcontent${index}" class="postcontent ubbcode">${body}</span></span></td></tr></tbody></table>`;
    const w8NgaHtml = ({ title = "合成 W8 帖子 NGA玩家社区", posts = [], extra = "" }) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${w8Esc(title)}</title></head><body><nav>上一页 下一页</nav>${posts.join("")}${extra}<footer>页脚不进正文</footer></body></html>`;
    const w8EmptyHtml = () => w8NgaHtml({ title: "提示 NGA玩家社区", posts: [] });
    const w8SetMock = (handler) => { w8Mock.handler = handler; w8Mock.gotos.length = 0; };
    const w8Detail = (url) => {
      const parsed = new URL(url);
      return { page: parsed.searchParams.get("page"), authorid: parsed.searchParams.get("authorid") };
    };
    // 页面求页面状态需要的 fake 行为：goto 后真实 setContent 到这里，evaluate/content 都走真实 DOM。
    const w8OpenDialog = async () => {
      if (await w8Page.locator("#linkImportDialog").isHidden()) await w8Page.locator("#linkImportButton").click();
      await w8Page.waitForFunction(() => document.querySelector("#linkImportDialog")?.hidden === false, undefined, { timeout: 3000 });
    };
    const w8Submit = async ({ url, startPage, endPage }) => {
      await w8OpenDialog();
      await w8Page.locator("#linkImportUrl").fill(url);
      await w8Page.locator("#linkImportStartPage").fill(String(startPage));
      await w8Page.locator("#linkImportEndPage").fill(String(endPage));
      await w8Page.locator("#linkImportSubmitButton").click();
    };
    const w8WaitSuccess = async (timeout = 8000) => {
      await w8Page.waitForFunction(() => document.querySelector("#linkImportDialog")?.hidden === true, undefined, { timeout });
      await w8Page.waitForTimeout(380);
    };
    const w8WaitFailure = async (timeout = 8000) => {
      await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("导入失败"), undefined, { timeout });
      await w8Page.waitForTimeout(120);
      return await w8Page.locator("#linkImportProgress").innerText();
    };
    const w8CanvasHashOf = async (targetPage = w8Page) => crypto.createHash("sha256")
      .update(await targetPage.evaluate(() => document.querySelector("#previewCanvas").toDataURL())).digest("hex");
    const w8SnapshotOf = async (targetPage = w8Page) => ({
      source: await targetPage.locator("#sourceInput").inputValue(),
      headTitle: await targetPage.locator("#headerTitle").innerText(),
      docTitle: await targetPage.title(),
      stored: await targetPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      stats: await targetPage.locator("#sourceStats").innerText(),
      evidence: await targetPage.locator("#evidenceList").innerText(),
      imageCount: await targetPage.locator("#imageBindCount").innerText(),
      imageList: await targetPage.locator("#imageBindList").innerHTML(),
      records: await readImageCacheRecords(targetPage),
      canvas: await w8CanvasHashOf(targetPage)
    });
    const w8ClearToasts = () => w8Page.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    const w8ToastText = () => w8Page.locator("#toastStack").innerText();

    const w8Entry = await w8Page.evaluate(() => {
      const dialog = document.querySelector("#linkImportDialog");
      const ids = ["linkImportUrl", "linkImportStartPage", "linkImportEndPage", "linkImportSubmitButton", "linkImportCancelButton", "linkImportProgress", "ngaBrowserOpenButton", "ngaBrowserClearButton"];
      return {
        importText: document.querySelector("#importButton")?.textContent?.trim(),
        linkText: document.querySelector("#linkImportButton")?.textContent?.trim(),
        topLine: document.querySelector(".editor-topline")?.innerText || "",
        inputAria: document.querySelector("#sourceInput")?.getAttribute("aria-label") || "",
        dialogHidden: dialog?.hidden,
        idsPresent: ids.every((id) => !!document.getElementById(id)),
        progressRole: document.querySelector("#linkImportProgress")?.getAttribute("role"),
        progressLive: document.querySelector("#linkImportProgress")?.getAttribute("aria-live"),
        dialogModal: dialog?.querySelector('[role="dialog"]')?.getAttribute("aria-modal"),
        hasAllOption: /全部作者页|全帖|全部页/.test(dialog?.innerText || "")
      };
    });
    await w8Page.locator("#linkImportButton").click();
    await w8Page.waitForFunction(() => document.querySelector("#linkImportDialog")?.hidden === false, undefined, { timeout: 3000 });
    const w8Opened = await w8Page.evaluate(() => ({
      activeId: document.activeElement?.id || "",
      dialogVisible: document.querySelector("#linkImportDialog")?.hidden === false,
      title: document.querySelector("#linkImportTitle")?.innerText || "",
      hint: document.querySelector("#linkImportAuthorHint")?.innerText || ""
    }));
    await ok("W8 三入口与对话框：链接导入按钮打开独立 dialog；旧「文件导入」文案/原文区可见「文本导入」；控件 id、role=status、aria、提示齐全且无「全部」选项",
      w8Entry.importText === "文件导入" && w8Entry.linkText === "链接导入" &&
      w8Entry.topLine.includes("文本导入") && w8Entry.inputAria.includes("文本导入") &&
      w8Entry.dialogHidden === true && w8Entry.idsPresent === true &&
      w8Entry.progressRole === "status" && w8Entry.progressLive === "polite" &&
      w8Entry.dialogModal === "true" && w8Entry.hasAllOption === false &&
      w8Opened.dialogVisible === true && w8Opened.activeId === "linkImportUrl" &&
      w8Opened.title.includes("NGA") && w8Opened.hint.includes("作者页") && w8Opened.hint.includes("不是原帖楼号"));

    // URL/范围前置校验：不请求、不建任务；URL page 只预填，手工起止覆盖它；authorid 提示可见。
    const w8BeforeValidationGotos = w8Mock.gotos.length;
    await w8Page.locator("#linkImportUrl").fill("https://bbs.nga.cn/read.php?tid=555&page=8&rand=123");
    await w8Page.waitForTimeout(60);
    const w8Prefill = [await w8Page.locator("#linkImportStartPage").inputValue(), await w8Page.locator("#linkImportEndPage").inputValue()];
    await w8Page.locator("#linkImportUrl").fill("https://evil.test/read.php?tid=1");
    await w8Page.locator("#linkImportStartPage").fill("1");
    await w8Page.locator("#linkImportEndPage").fill("1");
    await w8Page.locator("#linkImportSubmitButton").click();
    await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("bbs.nga.cn"), undefined, { timeout: 3000 });
    const w8BadUrlText = await w8Page.locator("#linkImportProgress").innerText();
    await w8Page.locator("#linkImportUrl").fill("https://bbs.nga.cn/read.php?tid=555&page=8&rand=123");
    await w8Page.locator("#linkImportStartPage").fill("3");
    await w8Page.locator("#linkImportEndPage").fill("2");
    await w8Page.locator("#linkImportSubmitButton").click();
    await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("起始页不能大于结束页"), undefined, { timeout: 3000 });
    const w8BadRangeText = await w8Page.locator("#linkImportProgress").innerText();
    await w8Page.locator("#linkImportStartPage").fill("1");
    await w8Page.locator("#linkImportEndPage").fill("21");
    await w8Page.locator("#linkImportSubmitButton").click();
    await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("20 页"), undefined, { timeout: 3000 });
    const w8TooManyText = await w8Page.locator("#linkImportProgress").innerText();
    await w8Page.locator("#linkImportUrl").fill("https://bbs.nga.cn/read.php?tid=555&authorid=900001&page=7&rand=999");
    await w8Page.waitForTimeout(80);
    const w8AuthorMode = await w8Page.evaluate(() => ({
      hint: document.querySelector("#linkImportAuthorHint")?.innerText || "",
      authorClass: document.querySelector("#linkImportAuthorHint")?.classList.contains("is-author-mode") === true,
      start: document.querySelector("#linkImportStartPage")?.value,
      end: document.querySelector("#linkImportEndPage")?.value
    }));
    await ok("W8 URL/范围校验：非法 URL、start>end、21 页均可读拒绝且零请求；page 只预填且手工值不被覆盖；authorid 提示可见",
      w8BadUrlText.includes("bbs.nga.cn") && w8Prefill[0] === "8" && w8Prefill[1] === "8" &&
      w8BadRangeText.includes("起始页不能大于结束页") && w8TooManyText.includes("20 页") &&
      w8AuthorMode.authorClass === true && w8AuthorMode.hint.includes("authorid") &&
      w8AuthorMode.hint.includes("作者页序") && w8AuthorMode.hint.includes("不是原帖楼号") &&
      w8AuthorMode.start === "1" && w8AuthorMode.end === "21" &&
      w8Mock.gotos.length === w8BeforeValidationGotos && w8Mock.gotos.length === 0);

    // extractBlocks 的浏览器 DOM 路径：expectedUid/imageStart/author 回退/#0 UID 不一致硬错/旧错误保持。
    const w8ExHtml = {
      p1: w8NgaHtml({ title: "合成提取页1 NGA玩家社区", posts: [
        w8NgaPost({ index: 0, uid: 900001, body: `主楼文字${w8NgaImg("ex-a")}后续` }),
        w8NgaPost({ index: 1, uid: 900002, body: "读者回复不应出现" }),
        w8NgaPost({ index: 6, uid: 900001, body: w8NgaImg("ex-b") })
      ] }),
      p2: w8NgaHtml({ title: "合成提取页2", posts: [
        w8NgaPost({ index: 20, uid: 900001, body: `二十楼文字${w8NgaImg("ex-c")}尾` }),
        w8NgaPost({ index: 21, uid: 900001, body: w8NgaImg("ex-d") })
      ] }),
      noMain: w8NgaHtml({ title: "无主楼 NGA玩家社区", posts: [
        w8NgaPost({ index: 20, uid: 900001, body: "无主楼页的楼主楼" }),
        w8NgaPost({ index: 21, uid: 900002, body: "无主楼页的读者楼" })
      ] }),
      mismatch: w8NgaHtml({ title: "UID 不符 NGA玩家社区", posts: [
        w8NgaPost({ index: 0, uid: 900001, body: "主楼 UID 是 900001" })
      ] })
    };
    const w8Ex = await w8Page.evaluate(async ({ htmls }) => {
      const mod = await import(location.origin + "/src/core/html-blocks.js");
      const parse = (html) => new DOMParser().parseFromString(html, "text/html");
      const e1 = mod.extractBlocks(parse(htmls.p1));
      const noMain = mod.extractBlocks(parse(htmls.noMain));
      const noMainExpected = mod.extractBlocks(parse(htmls.noMain), { expectedUid: "900001" });
      const mismatch = mod.extractBlocks(parse(htmls.mismatch), { expectedUid: "900002" });
      const imagesOf = (blocks) => blocks.filter((block) => block.type === "image");
      const textsOf = (blocks) => blocks.filter((block) => block.type === "text").map((block) => block.text).join("|");
      const e2 = mod.extractBlocks(parse(htmls.p2), { expectedUid: "900001", imageStart: imagesOf(e1.blocks).length });
      const mergedBlocks = [...e1.blocks, ...e2.blocks];
      const mergedFloors = [...e1.floors, ...e2.floors];
      const linear = mod.linearize(mergedBlocks, mergedFloors, { rejectDuplicateFloors: true });
      const strictDup = mod.linearize(
        [{ type: "text", floor: 1, text: "甲" }, { type: "text", floor: 1, text: "乙" }],
        [{ index: 1, author: null }, { index: 1, author: null }],
        { rejectDuplicateFloors: true }
      );
      return {
        e1Error: e1.error ?? null,
        e1Floors: e1.floors.map((floor) => [floor.index, floor.author]),
        e1MainUid: e1.mainUid ?? null,
        e1Text: textsOf(e1.blocks),
        e1Images: imagesOf(e1.blocks).map((block) => block.src),
        noMainError: noMain.error ?? null,
        noMainFloors: noMain.floors.length,
        noMainExpectedError: noMainExpected.error ?? null,
        noMainExpectedFloors: noMainExpected.floors.map((floor) => [floor.index, floor.author]),
        noMainExpectedText: textsOf(noMainExpected.blocks),
        mismatchError: mismatch.error ?? null,
        mismatchFloors: mismatch.floors.length,
        mismatchBlocks: mismatch.blocks.length,
        e2Text: textsOf(e2.blocks),
        e2Floors: e2.floors.map((floor) => [floor.index, floor.author]),
        linearError: linear.error ?? null,
        linearIds: (linear.assets || []).map((asset) => asset.id),
        linearFloors: (linear.floors || []).map((floor) => floor.index),
        linearText: linear.text || "",
        linearOffsetsOk: (linear.assets || []).every((asset) => {
          const placeholder = `{{img:${asset.id}}}`;
          return linear.text.slice(asset.origin.offset, asset.origin.offset + placeholder.length) === placeholder;
        }),
        linearOriginFloors: (linear.assets || []).map((asset) => asset.origin.floor),
        strictDupError: strictDup.error ?? null
      };
    }, { htmls: w8ExHtml });
    await ok("W8 extractBlocks 向后兼容：无 options 仍主楼 #0、空 author 回退 UID:<uid> 不取后续引用者；无 #0 旧错误逐字保留",
      w8Ex.e1Error === null && JSON.stringify(w8Ex.e1Floors) === JSON.stringify([[0, "UID:900001"], [6, "UID:900001"]]) &&
      w8Ex.e1MainUid === "900001" && w8Ex.e1Text.includes("主楼文字{{img:001}}后续") && !w8Ex.e1Text.includes("读者回复不应出现") &&
      w8Ex.e1Images.length === 2 && w8Ex.noMainError === "未找到主楼（#0），无法确认楼主，请保存含第 1 楼的页面" &&
      w8Ex.noMainFloors === 0);
    await ok("W8 extractBlocks expectedUid：无 #0 的第2页按 UID 过滤；#0 UID 与 expectedUid 不一致硬错；author 仍 UID 回退",
      w8Ex.noMainExpectedError === null && JSON.stringify(w8Ex.noMainExpectedFloors) === JSON.stringify([[20, "UID:900001"]]) &&
      w8Ex.noMainExpectedText.includes("无主楼页的楼主楼") && !w8Ex.noMainExpectedText.includes("无主楼页的读者楼") &&
      typeof w8Ex.mismatchError === "string" && w8Ex.mismatchError.includes("UID") &&
      w8Ex.mismatchFloors === 0 && w8Ex.mismatchBlocks === 0 &&
      JSON.stringify(w8Ex.e2Floors) === JSON.stringify([[20, "UID:900001"], [21, "UID:900001"]]));
    await ok("W8 imageStart↔占位↔assets↔offset：跨页占位 003/004 全局连续、一次 linearize 后 id/offset/floor 全对应；重复 floor.index 严格模式硬拒",
      w8Ex.e2Text.includes("二十楼文字{{img:003}}尾") &&
      w8Ex.linearError === null && JSON.stringify(w8Ex.linearIds) === JSON.stringify(["001", "002", "003", "004"]) &&
      JSON.stringify(w8Ex.linearFloors) === JSON.stringify([0, 6, 20, 21]) &&
      w8Ex.linearText.includes("主楼文字{{img:001}}后续") && w8Ex.linearText.includes("二十楼文字{{img:003}}尾") &&
      w8Ex.linearOffsetsOk === true && JSON.stringify(w8Ex.linearOriginFloors) === JSON.stringify([0, 6, 20, 21]) &&
      typeof w8Ex.strictDupError === "string" && w8Ex.strictDupError.includes("楼层号重复"));

    // 登录浏览器按钮：打开/退出并清除；确认/dismiss；只删注入的测试目录，兄弟文件不动。
    fs.mkdirSync(w8ProfileDir, { recursive: true });
    fs.writeFileSync(path.join(w8ProfileDir, "Cookies"), "合成测试登录资料（不是真实 Cookie）");
    const w8Sibling = path.join(w8ProfileRoot, "骰幕", "w8-sibling-keep.txt");
    fs.writeFileSync(w8Sibling, "w8 其它文件必须保留");
    await w8Page.locator("#ngaBrowserOpenButton").click();
    await w8Page.waitForFunction(() => (document.querySelector("#ngaBrowserStatus")?.textContent || "").includes("自检模拟：已打开"), undefined, { timeout: 3000 });
    const w8OpenStatus = await w8Page.locator("#ngaBrowserStatus").innerText();
    w8DialogAction = "dismiss";
    const w8CloseCallsBefore = w8Mock.closeCalls;
    await w8Page.locator("#ngaBrowserClearButton").click();
    await w8Page.waitForTimeout(150);
    const w8DismissClear = { closeCalls: w8Mock.closeCalls, dirExists: fs.existsSync(w8ProfileDir), dialogs: w8Dialogs.length };
    w8DialogAction = "accept";
    await w8Page.locator("#ngaBrowserClearButton").click();
    await w8Page.waitForFunction(() => (document.querySelector("#ngaBrowserStatus")?.textContent || "").includes("已退出骰幕专用登录浏览器"), undefined, { timeout: 5000 });
    await w8Page.waitForTimeout(100);
    const w8Cleared = {
      dirExists: fs.existsSync(w8ProfileDir),
      sibling: fs.existsSync(w8Sibling) ? fs.readFileSync(w8Sibling, "utf8") : "",
      closeCalls: w8Mock.closeCalls,
      lastDialog: w8Dialogs[w8Dialogs.length - 1] || ""
    };
    await ok("W8 登录浏览器：打开按钮调同源 API 显示提示；清除登录必须 confirm（dismiss 不删/不关），accept 后仅删注入的临时 profile 目录、兄弟文件不动",
      w8OpenStatus.includes("自检模拟：已打开") && w8Mock.openCalls === 1 &&
      w8DismissClear.closeCalls === w8CloseCallsBefore && w8DismissClear.dirExists === true &&
      w8Cleared.closeCalls === w8CloseCallsBefore + 1 && w8Cleared.lastDialog.includes("退出并清除登录") &&
      w8Cleared.lastDialog.includes("只删除骰幕专用登录资料目录") &&
      w8Cleared.dirExists === false && w8Cleared.sibling === "w8 其它文件必须保留");

    // 单页普通：完整 dialog → 进度 → 成功 → 关窗 toast → 不自动拉图。
    const w8SingleHtml = w8NgaHtml({ title: "W8单页标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: `单页楼主正文：年糕推门而入。<br>${w8NgaImg("single")}<br>` }),
      w8NgaPost({ index: 1, uid: 900002, body: "单页读者不该出现。" })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8SingleHtml, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555&page=1&rand=123", startPage: 1, endPage: 1 });
    const w8SawBusy = await w8Page.locator("#linkImportSubmitButton").isDisabled();
    await w8WaitSuccess();
    const w8SingleToast = await w8ToastText();
    const w8Single = await w8Page.evaluate(() => {
      const stored = localStorage.getItem("dice-reel-demo-project-v1");
      return {
        source: document.querySelector("#sourceInput").value,
        title: document.querySelector("#headerTitle").textContent.trim(),
        stored,
        dialogHidden: document.querySelector("#linkImportDialog").hidden,
        submitDisabled: document.querySelector("#linkImportSubmitButton").disabled
      };
    });
    const w8SingleStored = w8Single.stored ? JSON.parse(w8Single.stored) : null;
    await ok("W8 单页普通成功：进度区/按钮进 busy，dialog 关闭；只导入楼主 1 楼 1 图，toast 楼数/图片数，不自动发 /api/nga-image 请求",
      w8SawBusy === true && w8Single.dialogHidden === true && w8Single.submitDisabled === false &&
      w8Single.title === "W8单页标题" && w8Single.source.includes("单页楼主正文") && !w8Single.source.includes("单页读者不该出现") &&
      w8Single.source.includes("{{img:001}}") && w8SingleStored?.assets?.length === 1 && w8SingleStored.assets[0].id === "001" &&
      w8SingleStored.assets[0].src === "https://img.nga.cn/w8/single.png" &&
      w8SingleStored.nodes.some((node) => node.kind === "image" && node.assetId === "001") &&
      w8SingleToast.includes("已导入 NGA 链接：1 楼、1 张正文图") &&
      w8SingleToast.includes("检测到 1 张正文图（1 个不同地址）") &&
      w8ImageRequests.length === 0 && w8Mock.gotos.length === 1 &&
      w8Mock.gotos[0].url === "https://bbs.nga.cn/read.php?tid=555&page=1");

    // 多页普通：其它读者过滤、页序=正文序、全局 imageStart 占位、W7h 检测提示（同 URL 去重）、不自动拉图。
    const w8MultiP1 = w8NgaHtml({ title: "W8多页标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: `第一页楼主开场。<br>${w8NgaImg("shared")}<br>` }),
      w8NgaPost({ index: 1, uid: 900002, body: "第一页读者废话。" }),
      w8NgaPost({ index: 6, uid: 900001, body: `第一页楼主六楼。<br>${w8NgaImg("shared")}<br>` })
    ] });
    const w8MultiP2 = w8NgaHtml({ title: "W8多页标题 第2页", posts: [
      w8NgaPost({ index: 20, uid: 900001, body: `第二页楼主续写。<br>${w8NgaImg("shared")}<br>` }),
      w8NgaPost({ index: 21, uid: 900002, body: "第二页读者废话。" })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8MultiP1, appendRand: true };
      if (!detail.authorid && detail.page === "2") return { html: w8MultiP2, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555&page=1", startPage: 1, endPage: 2 });
    await w8WaitSuccess();
    await w8Page.waitForTimeout(150);
    const w8MultiToast = await w8ToastText();
    const w8Multi = await w8Page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem("dice-reel-demo-project-v1") || "null");
      return {
        source: document.querySelector("#sourceInput").value,
        title: document.querySelector("#headerTitle").textContent.trim(),
        assets: stored?.assets || [],
        imageNodeCount: (stored?.nodes || []).filter((node) => node.kind === "image").length,
        fetchVisible: !document.querySelector("#ngaImageFetchButton").hidden
      };
    });
    const w8MultiOrder = ["第一页楼主开场", "第一页楼主六楼", "第二页楼主续写"]
      .map((text) => w8Multi.source.indexOf(text));
    await ok("W8 多页普通：只留楼主且页序=正文序；跨页 {{img:001/002/003}} 与 assets.ids 对应、同 URL 节点 3/去重 1；提示「检测到 3 张正文图（1 个不同地址）」且按钮需用户亲手点",
      JSON.stringify(w8Mock.gotos.map((item) => item.url)) === JSON.stringify([
        "https://bbs.nga.cn/read.php?tid=555&page=1",
        "https://bbs.nga.cn/read.php?tid=555&page=2"
      ]) &&
      w8Multi.title === "W8多页标题" && w8MultiOrder.every((index, i) => index >= 0 && (i === 0 || index > w8MultiOrder[i - 1])) &&
      !w8Multi.source.includes("第一页读者废话") && !w8Multi.source.includes("第二页读者废话") &&
      w8Multi.source.includes("{{img:001}}") && w8Multi.source.includes("{{img:002}}") && w8Multi.source.includes("{{img:003}}") &&
      !w8Multi.source.includes("{{img:004}}") &&
      JSON.stringify(w8Multi.assets.map((asset) => asset.id)) === JSON.stringify(["001", "002", "003"]) &&
      w8Multi.assets.every((asset) => asset.src === "https://img.nga.cn/w8/shared.png") && w8Multi.imageNodeCount === 3 &&
      w8Multi.fetchVisible === true &&
      w8MultiToast.includes("已导入 NGA 链接：3 楼、3 张正文图") &&
      w8MultiToast.includes("检测到 3 张正文图（1 个不同地址）") &&
      w8ImageRequests.length === 0);

    // 行内 + 独立图：linear.assets 仍含行内占位，但候选项目只把独占行占位变成 image 节点。
    // 真实多页验收曾出现 linear.assets=116 而项目 image=115 的口径差，这里固定回归。
    const w8InlineHtml = w8NgaHtml({ title: "W8行内计数标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: `行内文字${w8NgaImg("inline-mix")}继续。<br>${w8NgaImg("standalone-mix")}<br>` })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8InlineHtml, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555&page=1", startPage: 1, endPage: 1 });
    await w8WaitSuccess();
    await w8Page.waitForTimeout(150);
    const w8InlineToast = await w8ToastText();
    const w8InlineState = await w8Page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem("dice-reel-demo-project-v1") || "null");
      const text = stored?.source?.text || "";
      return {
        imageNodeCount: (stored?.nodes || []).filter((node) => node.kind === "image").length,
        assets: stored?.assets || [],
        occurrences: (text.match(/\{\{img:\d{3}\}\}/g) || []).length,
        standaloneLines: text.split("\n").filter((line) => /^\{\{img:(?!000)\d{3}\}\}$/.test(line.trim())).length
      };
    });
    await ok("W8 行内图计数：行内占位留在正文不拆节点，成功摘要与 W7h 检测均按实际 image 节点/资产数（1），不误报 linear.assets=2",
      w8InlineState.imageNodeCount === 1 && w8InlineState.assets.length === 1 &&
      w8InlineState.assets[0].id === "002" && w8InlineState.occurrences === 2 && w8InlineState.standaloneLines === 1 &&
      w8InlineToast.includes("已导入 NGA 链接：1 楼、1 张正文图") &&
      w8InlineToast.includes("检测到 1 张正文图（1 个不同地址）") &&
      !w8InlineToast.includes("2 张正文图") && w8ImageRequests.length === 0);

    // 普通范围不含 1：先取普通 page1 只确认 UID；确认页正文不进入候选。
    const w8ConfirmOnlyHtml = w8NgaHtml({ title: "W8确认页标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: "首页确认正文不该导入。" }),
      w8NgaPost({ index: 1, uid: 900002, body: "首页读者不该导入。" })
    ] });
    const w8Page2OnlyHtml = w8NgaHtml({ title: "W8确认页标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 20, uid: 900001, body: "只导入第二页正文。" }),
      w8NgaPost({ index: 21, uid: 900002, body: "第二页读者不该导入。" })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8ConfirmOnlyHtml, appendRand: true };
      if (!detail.authorid && detail.page === "2") return { html: w8Page2OnlyHtml, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555&page=1&rand=888", startPage: 2, endPage: 2 });
    await w8WaitSuccess();
    const w8OnlyToast = await w8ToastText();
    const w8Only = await w8Page.evaluate(() => ({
      source: document.querySelector("#sourceInput").value,
      title: document.querySelector("#headerTitle").textContent.trim(),
      fetchHidden: document.querySelector("#ngaImageFetchButton").hidden
    }));
    await ok("W8 普通范围不含 1：先取普通 page1 只为确认楼主 UID，该页正文不导入；正文只有第 2 页楼主 1 楼 0 图",
      JSON.stringify(w8Mock.gotos.map((item) => item.url)) === JSON.stringify([
        "https://bbs.nga.cn/read.php?tid=555&page=1",
        "https://bbs.nga.cn/read.php?tid=555&page=2"
      ]) &&
      w8Only.source.includes("只导入第二页正文") && !w8Only.source.includes("首页确认正文不该导入") &&
      !w8Only.source.includes("第二页读者不该导入") && w8Only.title === "W8确认页标题" &&
      w8Only.fetchHidden === true && w8OnlyToast.includes("已导入 NGA 链接：1 楼、0 张正文图") &&
      !w8OnlyToast.includes("检测到") && w8ImageRequests.length === 0);

    // authorid 模式：先普通 page1 确认 UID；作者页按作者页序导入，不含普通 page1 正文。
    const w8AuthorP1 = w8NgaHtml({ title: "W8作者页标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: "普通页第1页楼主确认正文不该导入。" })
    ] });
    const w8AuthorP2 = w8NgaHtml({ title: "W8作者页标题 NGA玩家社区", posts: [
      w8NgaPost({ index: 20, uid: 900001, body: `作者页第二页楼层正文。<br>${w8NgaImg("auth")}<br>` }),
      w8NgaPost({ index: 21, uid: 900002, body: "作者页读者不该导入。" })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (detail.authorid === "900001" && detail.page === "2") return { html: w8AuthorP2, appendRand: true };
      if (!detail.authorid && detail.page === "1") return { html: w8AuthorP1, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555&authorid=900001&page=2&rand=777", startPage: 2, endPage: 2 });
    await w8WaitSuccess();
    const w8AuthorToast = await w8ToastText();
    const w8Author = await w8Page.evaluate(() => ({
      source: document.querySelector("#sourceInput").value,
      title: document.querySelector("#headerTitle").textContent.trim(),
      hint: document.querySelector("#linkImportAuthorHint").innerText
    }));
    await ok("W8 authorid 模式：先取不带 authorid 的普通 page1 确认 UID，再取 authorid&page=2；只导入作者页楼主，UI 提示「作者页序/不是原帖楼号」",
      JSON.stringify(w8Mock.gotos.map((item) => item.url)) === JSON.stringify([
        "https://bbs.nga.cn/read.php?tid=555&page=1",
        "https://bbs.nga.cn/read.php?tid=555&authorid=900001&page=2"
      ]) &&
      w8Author.source.includes("作者页第二页楼层正文") && !w8Author.source.includes("普通页第1页楼主确认正文不该导入") &&
      !w8Author.source.includes("作者页读者不该导入") && w8Author.title === "W8作者页标题" &&
      w8Author.hint.includes("authorid") && w8Author.hint.includes("作者页序") && w8Author.hint.includes("不是原帖楼号") &&
      w8AuthorToast.includes("已导入 NGA 链接：1 楼、1 张正文图") &&
      w8AuthorToast.includes("检测到 1 张正文图（1 个不同地址）") && w8ImageRequests.length === 0);

    await w8Page.waitForTimeout(350); // 等自动保存写入 localStorage 后再做失败快照。
    const w8Snapshot = () => w8SnapshotOf(w8Page);

    // authorid≠#0 UID 硬拒：不得进入作者页。
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8AuthorP1, appendRand: true };
      return { html: w8AuthorP2, appendRand: true };
    });
    const w8MismatchBefore = await w8Snapshot();
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555&authorid=900002&page=2", startPage: 2, endPage: 2 });
    const w8MismatchText = await w8WaitFailure();
    const w8MismatchAfter = await w8Snapshot();
    await ok("W8 authorid 与 #0 UID 不一致：可读拒绝且只请求普通 page1，不进入作者页；项目/原文/存档/绑定/IDB/画面逐项不变",
      w8MismatchText.includes("authorid") && w8MismatchText.includes("900002") && w8MismatchText.includes("不是本帖主楼 UID") &&
      w8Mock.gotos.length === 1 && w8Mock.gotos[0].url === "https://bbs.nga.cn/read.php?tid=555&page=1" &&
      JSON.stringify(w8MismatchAfter) === JSON.stringify(w8MismatchBefore));

    // 失败场景共同：快照逐项相等 + 不重试。登录失效（403 无 postbox）。
    const w8LoginFailHtml = w8NgaHtml({ title: "提示 NGA玩家社区", posts: [], extra: '<div class="guest-message">游客不能直接访问，请登录后重试。</div>' });
    w8SetMock(() => ({ status: 403, html: w8LoginFailHtml, appendRand: true }));
    const w8LoginBefore = await w8Snapshot();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 1 });
    const w8LoginText = await w8WaitFailure();
    const w8LoginAfter = await w8Snapshot();
    await ok("W8 登录失效（403 无 .postbox）：超时后给「未登录或登录失效，请打开专用登录浏览器登录后重试」；只请求 1 次、不重试；快照逐项不变",
      w8LoginText.includes("未登录或登录失效，请打开专用登录浏览器登录后重试") &&
      w8Mock.gotos.length === 1 &&
      JSON.stringify(w8LoginAfter) === JSON.stringify(w8LoginBefore));

    // 页码错/超时：无 postbox 的超时空页。
    const w8TimeoutHtml = w8NgaHtml({ title: "提示 NGA玩家社区", posts: [], extra: "<div>这个页码没有帖子正文</div>" });
    w8SetMock(() => ({ status: 200, html: w8TimeoutHtml, appendRand: true }));
    const w8TimeoutBefore = await w8Snapshot();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 1 });
    const w8TimeoutText = await w8WaitFailure();
    const w8TimeoutAfter = await w8Snapshot();
    await ok("W8 页码错/超时（无 .postbox 且无登录文案）：等待上限后可读「该页无法读取…超时…页码可能错误」；不自动重试；快照逐项不变",
      w8TimeoutText.includes("该页无法读取") && w8TimeoutText.includes("超时") && w8TimeoutText.includes("页码可能错误") &&
      w8Mock.gotos.length === 1 && JSON.stringify(w8TimeoutAfter) === JSON.stringify(w8TimeoutBefore));

    // 验证码页。
    const w8CaptchaHtml = w8NgaHtml({ title: "安全验证 NGA玩家社区", posts: [], extra: "<div>请输入验证码后继续浏览</div>" });
    w8SetMock(() => ({ status: 200, html: w8CaptchaHtml, appendRand: true }));
    const w8CaptchaBefore = await w8Snapshot();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 1 });
    const w8CaptchaText = await w8WaitFailure();
    const w8CaptchaAfter = await w8Snapshot();
    await ok("W8 验证码/安全验证页：可读「验证码」失败、不绕不重试；快照逐项不变",
      w8CaptchaText.includes("验证码") && w8Mock.gotos.length === 1 &&
      JSON.stringify(w8CaptchaAfter) === JSON.stringify(w8CaptchaBefore));

    // 取消：page1 成功进入 page2 慢等待时点取消，不再请求 page3；候选丢弃，项目不变，可重入。
    const w8CancelP1 = w8NgaHtml({ title: "W8取消测试 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: "取消前第一页楼主正文。" })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8CancelP1, appendRand: true };
      return { status: 200, html: w8TimeoutHtml, appendRand: true };
    });
    const w8CancelBefore = await w8Snapshot();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 3 });
    await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("正在抓取第 2/3 页"), undefined, { timeout: 5000 });
    while (w8Mock.gotos.length < 2) await w8Page.waitForTimeout(10);
    await w8Page.locator("#linkImportCancelButton").click();
    await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("已取消链接导入"), undefined, { timeout: 5000 });
    await w8Page.waitForFunction(() => document.querySelector("#linkImportSubmitButton")?.disabled === false, undefined, { timeout: 3000 });
    await w8Page.waitForTimeout(250);
    const w8CancelAfter = await w8Snapshot();
    const w8CancelState = await w8Page.evaluate(() => ({
      dialogHidden: document.querySelector("#linkImportDialog").hidden,
      progress: document.querySelector("#linkImportProgress").innerText,
      submitDisabled: document.querySelector("#linkImportSubmitButton").disabled
    }));
    await ok("W8 取消：page2 等待中取消→当前 next 收尾、绝不导航 page3；候选丢弃、dialog 仍在、按钮恢复；快照逐项不变",
      w8Mock.gotos.length === 2 && w8Mock.gotos[1].url === "https://bbs.nga.cn/read.php?tid=555&page=2" &&
      !w8Mock.gotos.some((item) => item.url.endsWith("page=3")) &&
      w8CancelState.dialogHidden === false && w8CancelState.progress.includes("已取消") &&
      w8CancelState.submitDisabled === false && !w8CancelState.progress.includes("导入失败") &&
      JSON.stringify(w8CancelAfter) === JSON.stringify(w8CancelBefore));

    // 999 边界：page1 999 图不算超；page2 再 1 图累计 1000 时立刻停，且不请求 page3。
    const w8Over999Body = Array.from({ length: 999 }, (_, i) => `<img src="about:blank" data-srclazy="https://img.nga.cn/w8/over-${i}.png" data-nw="10" data-nh="10" alt="o${i}">`).join("");
    const w8Over999P1 = w8NgaHtml({ title: "W8超限测试 NGA玩家社区", posts: [w8NgaPost({ index: 0, uid: 900001, body: w8Over999Body })] });
    const w8Over999P2 = w8NgaHtml({ title: "W8超限测试 NGA玩家社区", posts: [w8NgaPost({ index: 20, uid: 900001, body: w8NgaImg("over-last") })] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8Over999P1, appendRand: true };
      if (!detail.authorid && detail.page === "2") return { html: w8Over999P2, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    const w8OverBefore = await w8Snapshot();
    await w8ClearToasts();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 3 });
    const w8OverText = await w8WaitFailure(15000);
    const w8OverAfter = await w8Snapshot();
    await ok("W8 999 图：累计 999 不超限可进入下一页；第 2 页加 1 达 1000 立即以「图片超过 999 张，无法导入；请缩小页码范围。」失败，不请求 page3、不截断不静默丢；快照不变",
      w8OverText.includes("图片超过 999 张，无法导入；请缩小页码范围。") &&
      JSON.stringify(w8Mock.gotos.map((item) => item.url)) === JSON.stringify([
        "https://bbs.nga.cn/read.php?tid=555&page=1",
        "https://bbs.nga.cn/read.php?tid=555&page=2"
      ]) && JSON.stringify(w8OverAfter) === JSON.stringify(w8OverBefore));

    // 重复 floor.index 跨页：硬失败。
    const w8DupP1 = w8NgaHtml({ title: "W8重复楼 NGA玩家社区", posts: [
      w8NgaPost({ index: 0, uid: 900001, body: "第一页0楼。" }),
      w8NgaPost({ index: 6, uid: 900001, body: "第一页6楼。" })
    ] });
    const w8DupP2 = w8NgaHtml({ title: "W8重复楼 NGA玩家社区", posts: [
      w8NgaPost({ index: 6, uid: 900001, body: "第二页又出现6楼。" }),
      w8NgaPost({ index: 20, uid: 900001, body: "第二页20楼。" })
    ] });
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8DupP1, appendRand: true };
      if (!detail.authorid && detail.page === "2") return { html: w8DupP2, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    const w8DupBefore = await w8Snapshot();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 2 });
    const w8DupText = await w8WaitFailure();
    const w8DupAfter = await w8Snapshot();
    await ok("W8 跨页重复 floor.index（#6）：合并前硬错「楼层号重复」，不依赖 slotByIndex 首 slot 静默丢块；快照逐项不变",
      w8DupText.includes("楼层号重复") && w8DupText.includes("#6") && w8Mock.gotos.length === 2 &&
      JSON.stringify(w8DupAfter) === JSON.stringify(w8DupBefore));

    // 用户取消「替换展示修改」确认：零副作用；接受时 askDiscardEdits 必须先于 loadProject。
    await w8Page.keyboard.press("Escape");
    await w8Page.waitForFunction(() => document.querySelector("#linkImportDialog")?.hidden === true, undefined, { timeout: 3000 });
    const w8ActiveStyle = await w8Page.locator(".style-switch button.is-active").getAttribute("data-style");
    const w8DirtyStyle = w8ActiveStyle === "novel" ? "collage" : "novel";
    await w8Page.locator(`.style-switch button[data-style="${w8DirtyStyle}"]`).click();
    await w8Page.waitForTimeout(420);
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8SingleHtml, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    const w8ConfirmBefore = await w8Snapshot();
    // 用页面内 window.confirm 记录「调用时标题仍是旧项目」，避免在 Playwright dialog 事件里等页面操作导致挂起。
    await w8Page.evaluate(() => {
      window.__w8ConfirmLog = [];
      window.__w8ConfirmAction = false;
      window.__w8OriginalConfirm = window.confirm;
      window.confirm = (message) => {
        window.__w8ConfirmLog.push({ message: String(message), title: document.querySelector("#headerTitle")?.innerText || "" });
        return window.__w8ConfirmAction === true;
      };
    });
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 1 });
    await w8Page.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("已取消导入，当前项目未改动。"), undefined, { timeout: 5000 });
    await w8Page.waitForTimeout(120);
    const w8ConfirmAfter = await w8Snapshot();
    const w8ConfirmLog = await w8Page.evaluate(() => window.__w8ConfirmLog);
    const w8ConfirmDialog = w8ConfirmLog[0]?.message || "";
    await ok("W8 用户取消替换确认：confirm 被 dismiss → 不 loadProject，dirty 项目/原文/state/存档/绑定/IDB/画面逐项不变，dialog 可再次提交",
      w8ConfirmDialog.includes("导入 NGA 链接") && w8ConfirmDialog.includes("当前项目的展示修改会被替换") &&
      w8ConfirmLog[0]?.title === await w8Page.locator("#headerTitle").innerText() &&
      w8Mock.gotos.length === 1 && w8DirtyStyle !== w8ActiveStyle &&
      JSON.stringify(w8ConfirmAfter) === JSON.stringify(w8ConfirmBefore));

    await w8Page.evaluate(() => { window.__w8ConfirmAction = true; window.__w8ConfirmLog = []; });
    await w8ClearToasts();
    const w8OldTitleBeforeAccept = await w8Page.locator("#headerTitle").innerText();
    await w8Submit({ url: "https://bbs.nga.cn/read.php?tid=555", startPage: 1, endPage: 1 });
    await w8WaitSuccess();
    const w8AcceptLog = await w8Page.evaluate(() => window.__w8ConfirmLog);
    await w8Page.evaluate(() => { if (window.__w8OriginalConfirm) { window.confirm = window.__w8OriginalConfirm; delete window.__w8OriginalConfirm; } });
    const w8ConfirmAccepted = await w8Page.evaluate(() => ({
      title: document.querySelector("#headerTitle").textContent.trim(),
      source: document.querySelector("#sourceInput").value
    }));
    await ok("W8 成功顺序：dirty 时先弹 askDiscardEdits（此时标题仍是旧项目）→ 接受后才 loadProject 到新项目；成功后旧功能继续可用",
      w8AcceptLog.some((entry) => entry.message.includes("导入 NGA 链接")) &&
      w8AcceptLog[0]?.title === w8OldTitleBeforeAccept && w8OldTitleBeforeAccept !== "W8单页标题" &&
      w8ConfirmAccepted.title === "W8单页标题" && w8ConfirmAccepted.source.includes("单页楼主正文"));

    // validateProject 硬错：用独立 context 把校验模块替换为合成硬错；候选不得进 loadProject。
    const w8ValidateContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    watchW8Network(w8ValidateContext);
    await w8ValidateContext.route("**/src/core/project-validation.mjs", (route) => route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: "export function validateProject(){ return { ok: false, errors: [{ path: 'w8.synthetic', message: 'W8 合成校验硬错' }], warnings: [] }; }"
    }));
    const w8ValidatePage = await w8ValidateContext.newPage();
    const w8ValidateDialogs = [];
    w8ValidatePage.on("dialog", async (dialog) => { w8ValidateDialogs.push(dialog.message()); await dialog.dismiss(); });
    await w8ValidatePage.goto(origin + "/", { waitUntil: "networkidle" });
    await w8ValidatePage.waitForTimeout(300);
    w8SetMock((url) => {
      const detail = w8Detail(url);
      if (!detail.authorid && detail.page === "1") return { html: w8SingleHtml, appendRand: true };
      return { html: w8EmptyHtml(), appendRand: true };
    });
    const w8ValidateBefore = await w8SnapshotOf(w8ValidatePage);
    await w8ValidatePage.locator("#linkImportButton").click();
    await w8ValidatePage.locator("#linkImportUrl").fill("https://bbs.nga.cn/read.php?tid=555");
    await w8ValidatePage.locator("#linkImportStartPage").fill("1");
    await w8ValidatePage.locator("#linkImportEndPage").fill("1");
    await w8ValidatePage.locator("#linkImportSubmitButton").click();
    await w8ValidatePage.waitForFunction(() => (document.querySelector("#linkImportProgress")?.textContent || "").includes("W8 合成校验硬错"), undefined, { timeout: 8000 });
    await w8ValidatePage.waitForTimeout(120);
    const w8ValidateAfter = await w8SnapshotOf(w8ValidatePage);
    const w8ValidateText = await w8ValidatePage.locator("#linkImportProgress").innerText();
    await w8ValidateContext.close().catch(() => {});
    await ok("W8 validateProject 硬错：可读失败、不弹 confirm、不 loadProject；dirty 的当前项目/原文/存证/绑定/IDB/画面逐项不变",
      w8ValidateText.includes("校验未通过") && w8ValidateText.includes("W8 合成校验硬错") &&
      w8ValidateDialogs.length === 0 && JSON.stringify(w8ValidateAfter) === JSON.stringify(w8ValidateBefore));

    // 旧文件导入入口仍生效（点击 #importButton 仍打开文件选择器并能导入 TXT）。
    await w8ClearToasts();
    const [w8Chooser] = await Promise.all([
      w8Page.waitForEvent("filechooser"),
      w8Page.locator("#importButton").click()
    ]);
    await w8Chooser.setFiles({
      name: "w8-old-import.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("这是旧文件导入自检。\n\n年糕：文件导入仍然可用。", "utf8")
    });
    await w8Page.waitForFunction(() => (document.querySelector("#sourceInput")?.value || "").includes("文件导入仍然可用"), undefined, { timeout: 5000 });
    await w8Page.waitForTimeout(300);
    const w8OldSource = await w8Page.locator("#sourceInput").inputValue();
    await ok("W8 旧入口保留：#importButton 仍触发文件选择并可导入 TXT；旧 #sourceInput/#parseButton 行为未变",
      w8OldSource.includes("旧文件导入自检") && w8OldSource.includes("文件导入仍然可用"));

    await ok("W8 全程零真实 NGA 请求、零图片代理请求、零页面脚本错误；临时 profile 只来自注入测试目录",
      w8RealNgaRequests.length === 0 && w8ImageRequests.length === 0 && errors.length === w8ErrorsStart);
    w8MockPage = null;
    await w8ParseContext.close().catch(() => {});
    await w8Context.close().catch(() => {});
  }
  if (!withExport) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#saveButton")]);
    const savedProject = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
    savedProject.nodes[0].text = "打开项目自检：字幕已改";
    await page.locator("#projectInput").setInputFiles({
      name: "自检项目.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(savedProject), "utf8")
    });
    await page.waitForTimeout(500);
    await page.locator('.shot-card[data-shot-id="line-001"]').click();
    await page.waitForTimeout(200);
    await ok("打开项目 JSON 能还原节点与字幕",
      (await page.locator("#fieldText").inputValue()) === "打开项目自检：字幕已改" &&
      (await page.locator("#sourceInput").inputValue()).includes("雾港的雨"));
    const reopened = JSON.parse(await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
    await ok("打开后的项目与上传的 JSON 逐字段相同（节点、骰值、皮肤、时长都还原）",
      JSON.stringify(reopened) === JSON.stringify(savedProject));

    const warningProject = structuredClone(savedProject);
    warningProject.futureField = { note: "前向兼容" };
    await page.locator("#projectInput").setInputFiles({
      name: "软警告项目.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(warningProject), "utf8")
    });
    await page.waitForTimeout(500);
    const warningToast = await page.locator("#toastStack").innerText();
    await ok("R2a 软警告项目可以正常打开并给出提示",
      (await page.locator("#headerTitle").innerText()) === savedProject.title &&
      (await page.locator("#sourceInput").inputValue()) === savedProject.source.text &&
      warningToast.includes("提示") &&
      warningToast.includes("futureField"));

    // 复原正常项目，让下一条断言有干净的旧状态。
    await page.locator("#projectInput").setInputFiles({
      name: "自检项目.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(savedProject), "utf8")
    });
    await page.waitForTimeout(500);
    const rollbackBefore = {
      source: await page.locator("#sourceInput").inputValue(),
      stored: await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      title: await page.locator("#headerTitle").innerText(),
      shots: await page.locator(".shot-card").count(),
      canvas: await hashCanvas()
    };
    await page.evaluate(() => {
      window.__r2aOriginalFillRect = CanvasRenderingContext2D.prototype.fillRect;
      window.__throwInRender = true;
      window.__r2aThrew = false;
      window.__r2aRollbackDraws = 0;
      CanvasRenderingContext2D.prototype.fillRect = function (...args) {
        if (window.__throwInRender) {
          window.__throwInRender = false;
          window.__r2aThrew = true;
          throw new Error("R2a 自检注入：提交时渲染失败");
        }
        if (window.__r2aThrew) window.__r2aRollbackDraws += 1;
        return window.__r2aOriginalFillRect.apply(this, args);
      };
    });
    const throwProject = structuredClone(savedProject);
    throwProject.title = "R2a 事务回滚自检（不应提交）";
    await page.locator("#projectInput").setInputFiles({
      name: "渲染抛错项目.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(throwProject), "utf8")
    });
    await page.waitForTimeout(500);
    const rollbackToast = await page.locator("#toastStack").innerText();
    const rollbackInjected = await page.evaluate(() => ({ threw: window.__r2aThrew, draws: window.__r2aRollbackDraws }));
    const rollbackAfter = {
      source: await page.locator("#sourceInput").inputValue(),
      stored: await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      title: await page.locator("#headerTitle").innerText(),
      shots: await page.locator(".shot-card").count(),
      canvas: await hashCanvas()
    };
    await page.evaluate(() => {
      CanvasRenderingContext2D.prototype.fillRect = window.__r2aOriginalFillRect;
      delete window.__r2aOriginalFillRect;
      delete window.__throwInRender;
      delete window.__r2aThrew;
      delete window.__r2aRollbackDraws;
    });
    await ok("R2a 提交渲染抛错时回滚旧项目并重新绘制",
      rollbackToast.includes("项目打开失败") &&
      rollbackToast.includes("当前项目未改动") &&
      rollbackInjected.threw === true &&
      rollbackInjected.draws > 0 &&
      rollbackAfter.source === rollbackBefore.source &&
      rollbackAfter.stored === rollbackBefore.stored &&
      rollbackAfter.title === rollbackBefore.title &&
      rollbackAfter.shots === rollbackBefore.shots &&
      rollbackAfter.canvas === rollbackBefore.canvas);

    const badArchiveProject = structuredClone(savedProject);
    badArchiveProject.nodes[0].kind = "坏类型";
    r2aBadArchiveRaw = JSON.stringify(badArchiveProject);

    // W7a 图片绑定：只用自制骨碌碌式 HTML 夹具，不读 samples/ 下的真实样本。
    const bindingHtml = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>图片绑定自检</title></head>
<body>
<div class="ContentCard_card__fixture" id="floor1">
  <div class="AuthorDetails_infoWrapper__fixture"><strong>楼主甲</strong></div>
  <div class="FloorContent_richText__fixture">
    <img src="https://image.example/old/url-pic-abc123def456.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp" alt="">
    <img src="https://image.example/gululu-default/2022-12-09/55aa66bb-cc77-48dd-99ee-0011223344ff.jpg~tplv-...webp" alt="">
  </div>
</div>
</body></html>`;
    await page.locator("#fileInput").setInputFiles({
      name: "图片绑定自检.html",
      mimeType: "text/html",
      buffer: Buffer.from(bindingHtml, "utf8")
    });
    await page.waitForTimeout(500);
    const importedBinding = JSON.parse(await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
    await ok("W7a HTML 导入把两张自制骨碌碌式正文图的 src 保存到项目 assets",
      importedBinding.assets?.length === 2 &&
      importedBinding.assets[0].src.includes("url-pic-abc123def456") &&
      importedBinding.assets[1].src.includes("55aa66bb-cc77-48dd-99ee-0011223344ff"));
    await page.click("#parseButton");
    await page.waitForTimeout(500);
    const reparsedBinding = JSON.parse(await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
    await ok("W7c 手动重新拆解后仍保留图片 src 元信息",
      reparsedBinding.assets?.length === 2 &&
      reparsedBinding.assets[0].src.includes("url-pic-abc123def456") &&
      reparsedBinding.assets[1].src.includes("55aa66bb-cc77-48dd-99ee-0011223344ff") &&
      (await page.locator("#imageBindCount").innerText()).includes("0 / 2"));

    // ================= W7e A：未绑定的缺图项目包（缺图不拦，只进 manifest.missing，全程只读） =================
    const missingBundleStoreBefore = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const missingBundleIdbBefore = await readImageCacheRecords();
    const missingBundleErrorsBefore = errors.length;
    const [missingBundleDownload] = await Promise.all([page.waitForEvent("download"), page.locator("#saveBundleButton").click()]);
    const missingBundleFileName = missingBundleDownload.suggestedFilename();
    const missingBundleBytes = fs.readFileSync(await missingBundleDownload.path());
    await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("有 2 张图片未能随包"), undefined, { timeout: 5000 });
    const missingBundleToast = await page.locator("#toastStack").innerText();
    const missingBundleZip = parseStoredZip(missingBundleBytes);
    const missingBundleByName = new Map(missingBundleZip.entries.map((entry) => [entry.name, entry]));
    const missingBundleNames = missingBundleZip.entries.map((entry) => entry.name);
    const missingProjectEntry = missingBundleByName.get("dice-reel-bundle/project.json");
    const missingManifestEntry = missingBundleByName.get("dice-reel-bundle/manifest.json");
    const missingProjectText = missingProjectEntry ? Buffer.from(missingProjectEntry.data).toString("utf8") : "";
    const missingManifest = missingManifestEntry ? JSON.parse(Buffer.from(missingManifestEntry.data).toString("utf8")) : null;
    const missingBundleStoreAfter = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const missingBundleIdbAfter = await readImageCacheRecords();
    const missingBundleCountAfter = await page.locator("#imageBindCount").innerText();
    await ok("W7e A 0/2 未绑定仍导出缺图包：两条 missing、无 assets、文件名/toast/只读状态正确",
      missingBundleFileName === "骰幕素材包-图片绑定自检.zip" &&
      missingBundleZip.entries.length === 2 &&
      JSON.stringify(missingBundleNames) === JSON.stringify(["dice-reel-bundle/project.json", "dice-reel-bundle/manifest.json"]) &&
      missingBundleNames.every((name) => /^[\x20-\x7e]+$/.test(name) && !name.startsWith("dice-reel-bundle/assets/")) &&
      missingBundleZip.entries.every((entry) => entry.method === 0 && entry.flags === 0) &&
      missingManifest?.format === "dice-reel.bundle/1" &&
      typeof missingManifest?.createdAt === "string" && !Number.isNaN(Date.parse(missingManifest.createdAt)) &&
      missingManifest?.project?.schema === "dice-reel.project/0.1" &&
      missingManifest?.project?.title === "图片绑定自检" &&
      Array.isArray(missingManifest?.assets) && missingManifest.assets.length === 0 &&
      Array.isArray(missingManifest?.missing) && missingManifest.missing.length === 2 &&
      missingManifest.missing[0]?.id === "001" && missingManifest.missing[0]?.key === "url-pic-abc123def456" && missingManifest.missing[0]?.reason === "未绑定" &&
      missingManifest.missing[1]?.id === "002" && missingManifest.missing[1]?.key === "55aa66bb-cc77-48dd-99ee-0011223344ff" &&
      missingManifest.missing[1]?.reason === "未绑定" &&
      missingBundleToast.includes("有 2 张图片未能随包") &&
      missingBundleStoreAfter === missingBundleStoreBefore &&
      !missingBundleStoreBefore.includes("data:image") &&
      JSON.stringify(missingBundleIdbAfter) === JSON.stringify(missingBundleIdbBefore) &&
      missingBundleCountAfter === "已绑定 0 / 2" &&
      errors.length === missingBundleErrorsBefore &&
      missingProjectText === JSON.stringify(JSON.parse(missingBundleStoreBefore), null, 2) &&
      !missingProjectText.includes("imageData") && !missingProjectText.includes("data:image"));
    const beforeBindingCanvas = await hashCanvas();
    await page.evaluate(() => {
      window.__imageDraws = [];
      const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
        window.__imageDraws.push({ w: img.naturalWidth, h: img.naturalHeight });
        return originalDrawImage.call(this, img, ...args);
      };
    });
    // webkitdirectory 的 setInputFiles 必须传目录（不能传文件 payload）。
    const bindingFolder = fs.mkdtempSync(path.join(os.tmpdir(), "dice-reel-w7a-"));
    fs.writeFileSync(path.join(bindingFolder, "另存-url-pic-abc123def456.png"), SELF_MADE_PNG);
    await page.locator("#imageFolderInput").setInputFiles(bindingFolder);
    await page.waitForTimeout(300);
    fs.rmSync(bindingFolder, { recursive: true, force: true });
    const bindingRows = page.locator("#imageBindList .image-bind-row");
    await ok("W7a 文件夹自动匹配唯一文件名并显示已绑定状态与缩略图",
      (await page.locator("#imageBindCount").innerText()).includes("1 / 2") &&
      (await page.locator('#imageBindList img[src^="blob:"]').count()) === 1 &&
      (await bindingRows.count()) === 2 &&
      (await bindingRows.nth(0).innerText()).includes("已绑定") &&
      (await bindingRows.nth(0).innerText()).includes("另存-url-pic-abc123def456.png") &&
      (await bindingRows.nth(1).innerText()).includes("未绑定"));
    await page.waitForFunction(() => (window.__imageDraws || []).length > 0);
    const imageDraws = await page.evaluate(() => window.__imageDraws || []);
    await ok("W7b 绑定后预览画出真实图片",
      (await hashCanvas()) !== beforeBindingCanvas &&
      imageDraws.some((draw) => draw.w > 0 && draw.h > 0));
    await page.locator('#imageBindList [data-action="select-image"][data-asset-id="001"]').click();
    await page.waitForTimeout(200);
    await ok("W7a 点图片条目跳到对应图片分镜并显示已绑定信息",
      (await page.locator(".shot-card.is-active").getAttribute("class")).includes("kind-image") &&
      (await page.locator("#inspectorBody").innerText()).includes("已绑定") &&
      (await page.locator("#inspectorBody").innerText()).includes("另存-url-pic-abc123def456.png"));
    await page.click('#inspectorBody [data-action="reveal-source"]');
    const revealedImage = await page.evaluate(() => {
      const input = document.querySelector("#sourceInput");
      return input.value.slice(input.selectionStart, input.selectionEnd);
    });
    await ok("W7a 在原文中定位选中图片占位符", revealedImage === "{{img:001}}");
    // W7b 导出前绑定检查：只绑定了 1 / 2 张时，弹窗必须禁用开始按钮并提示缺的编号。
    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    await ok("W7b 还有 1 张图片未绑定时导出被拦下并给出编号提示",
      (await page.locator("#exportStart").isDisabled()) &&
      (await page.locator("#exportImageNotice").innerText()).includes("1 张图片未绑定") &&
      (await page.locator("#exportImageNotice").innerText()).includes("{{img:002}}") &&
      (await page.locator("#exportImageNotice").innerText()).includes("请回到左侧本地图片绑定"));
    await page.click("#exportCancel");
    await page.waitForSelector("#exportModal", { state: "hidden" });
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('#imageBindList [data-action="bind-image"]').nth(1).click()
    ]);
    await chooser.setFiles({ name: "手动选图.png", mimeType: "image/png", buffer: SELF_MADE_PNG });
    await page.waitForTimeout(300);
    await ok("W7a 未匹配的第二张可手动选图兜底绑定",
      (await page.locator("#imageBindCount").innerText()).includes("2 / 2") &&
      (await page.locator("#imageBindList").innerText()).includes("手动选图.png"));
    await ok("W7b 两张都绑定后时间线卡显示已绑定",
      (await page.locator(".shot-card.kind-image .sc-foot").count()) === 2 &&
      (await page.locator(".shot-card.kind-image .sc-foot").allInnerTexts()).every((text) => text.includes("已绑定") && !text.includes("素材未绑定")));
    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    await ok("W7b 全部绑定后导出可用并提示已绑定数量",
      !(await page.locator("#exportStart").isDisabled()) &&
      (await page.locator("#exportImageNotice").innerText()).includes("已绑定 2 张图片"));
    await page.click("#exportCancel");
    await page.waitForSelector("#exportModal", { state: "hidden" });
    const boundStored = JSON.parse(await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")));
    const persistedAfterBinding = await waitForImageCache((records) => records.length === 2, "W7a 自动与手动绑定写入 IndexedDB");
    await ok("W7a/W7d 绑定写 IndexedDB 而不写入项目 localStorage",
      persistedAfterBinding.length === 2 &&
      JSON.stringify(boundStored) === JSON.stringify(importedBinding) &&
      !JSON.stringify(boundStored).includes("blob:") &&
      !JSON.stringify(boundStored).includes("手动选图.png"));

    const beforeBadUpload = {
      source: await page.locator("#sourceInput").inputValue(),
      stored: await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      shots: await page.locator(".shot-card").count(),
      bindCount: await page.locator("#imageBindCount").innerText(),
      thumbs: await page.locator(".image-bind-thumb").count(),
      bindHtml: await page.locator("#imageBindList").innerHTML(),
      errors: errors.length
    };
    const badProject = structuredClone(boundStored);
    badProject.nodes[0].kind = "坏类型";
    await page.locator("#projectInput").setInputFiles({
      name: "坏项目.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(badProject), "utf8")
    });
    await page.waitForTimeout(500);
    const badToast = await page.locator("#toastStack").innerText();
    await ok("R2a 上传含坏节点的项目被拒且当前项目、时间线、绑定、本地存储均不变",
      badToast.includes("错误") &&
      badToast.includes("nodes[0].kind") &&
      (await page.locator("#sourceInput").inputValue()) === beforeBadUpload.source &&
      (await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"))) === beforeBadUpload.stored &&
      (await page.locator(".shot-card").count()) === beforeBadUpload.shots &&
      (await page.locator("#imageBindCount").innerText()) === beforeBadUpload.bindCount &&
      (await page.locator(".image-bind-thumb").count()) === beforeBadUpload.thumbs &&
      (await page.locator("#imageBindList").innerHTML()) === beforeBadUpload.bindHtml &&
      errors.length === beforeBadUpload.errors);

    // R2b：故意换成声明为 PNG、却无法解码的文件，验证 broken 状态在左栏 / 右栏 / 时间线与导出检查的同步。
    const [brokenChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('#imageBindList [data-action="bind-image"][data-asset-id="001"]').click()
    ]);
    await brokenChooser.setFiles({ name: "坏图.png", mimeType: "image/png", buffer: Buffer.from("R2b 坏图") });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "").includes("已绑定 1 / 2"), undefined, { timeout: 3000 });
    const brokenToast = await page.locator("#toastStack").innerText();
    const brokenRowText = await page.locator("#imageBindList .image-bind-row").nth(0).innerText();
    const brokenInspectorText = await page.locator("#inspectorBody").innerText();
    const brokenFoots = await page.locator(".shot-card.kind-image").evaluateAll((cards) => cards.map((card) => ({
      title: card.getAttribute("title") || "",
      foot: card.querySelector(".sc-foot")?.innerText || ""
    })));
    const brokenFoot001 = brokenFoots.find((item) => item.title.includes("001"));
    const brokenFoot002 = brokenFoots.find((item) => item.title.includes("002"));
    await ok("R2b 图片解码失败后标为无法显示并同步左栏右栏时间线",
      brokenToast.includes("无法显示") &&
      brokenToast.includes("换一张") &&
      (await page.locator("#imageBindCount").innerText()) === "已绑定 1 / 2" &&
      brokenRowText.includes("无法显示") &&
      brokenRowText.includes("坏图.png") &&
      !brokenRowText.includes("已绑定") &&
      (await page.locator('#imageBindList img[src^="blob:"]').count()) === 1 &&
      brokenInspectorText.includes("无法显示") &&
      !brokenInspectorText.includes("已绑定") &&
      (await page.locator("#inspectorBody .image-binding-preview").count()) === 0 &&
      !((await page.locator("#inspectorBody .lock-result-line").getAttribute("class")) || "").includes("pass") &&
      brokenFoots.length === 2 &&
      !!brokenFoot001 && brokenFoot001.foot.includes("无法显示") && !brokenFoot001.foot.includes("已绑定") &&
      !!brokenFoot002 && brokenFoot002.foot.includes("已绑定") && !brokenFoot002.foot.includes("无法显示"));

    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    const brokenNotice = await page.locator("#exportImageNotice").innerText();
    await ok("R2b 无法显示的图片计入缺失并禁用导出",
      (await page.locator("#exportStart").isDisabled()) &&
      brokenNotice.includes("{{img:001}}") &&
      brokenNotice.includes("无法显示") &&
      brokenNotice.includes("1 张图片未绑定") &&
      brokenNotice.includes("请回到左侧本地图片绑定"));
    await page.click("#exportCancel");
    await page.waitForSelector("#exportModal", { state: "hidden" });

    const [recoverChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('#imageBindList [data-action="bind-image"][data-asset-id="001"]').click()
    ]);
    await recoverChooser.setFiles({ name: "重新绑定.png", mimeType: "image/png", buffer: SELF_MADE_PNG });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "").includes("已绑定 2 / 2"), undefined, { timeout: 3000 });
    await page.waitForFunction(() => {
      const row = document.querySelector("#imageBindList .image-bind-row");
      return !!row && row.textContent.includes("重新绑定.png") && !row.textContent.includes("无法显示");
    }, undefined, { timeout: 3000 });
    await page.waitForTimeout(300);
    const recoveredRowText = await page.locator("#imageBindList .image-bind-row").nth(0).innerText();
    const recoveredInspectorText = await page.locator("#inspectorBody").innerText();
    const recoveredFoots = await page.locator(".shot-card.kind-image .sc-foot").allInnerTexts();
    await page.click("#exportButton");
    await page.waitForSelector("#exportModal:not([hidden])");
    const recoveredNotice = await page.locator("#exportImageNotice").innerText();
    const recoveredStartDisabled = await page.locator("#exportStart").isDisabled();
    await page.click("#exportCancel");
    await page.waitForSelector("#exportModal", { state: "hidden" });
    await ok("R2b 重新选择有效图片后恢复已绑定与导出",
      recoveredRowText.includes("已绑定") && !recoveredRowText.includes("无法显示") &&
      recoveredInspectorText.includes("已绑定") && !recoveredInspectorText.includes("无法显示") &&
      recoveredFoots.length === 2 && recoveredFoots.every((text) => text.includes("已绑定") && !text.includes("无法显示")) &&
      recoveredStartDisabled === false &&
      recoveredNotice.includes("已绑定 2 张图片"));

    // ================= W7d：本地图片绑定持久化到 IndexedDB =================
    // A：此时 001=重新绑定.png、002=手动选图.png；等两条缓存落库后刷新，应自动恢复并标「来自上次缓存」。
    const storedBeforeReload = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const cachedBeforeReload = await waitForImageCache((records) =>
      records.length === 2 &&
      records.every((record) => record.hasFile && record.type === "image/png" && record.size > 0) &&
      records.some((record) => record.key === "url-pic-abc123def456" && record.name === "重新绑定.png") &&
      records.some((record) => record.key === "55aa66bb-cc77-48dd-99ee-0011223344ff" && record.name === "手动选图.png"),
      "A：001=重新绑定.png、002=手动选图.png 两条记录");
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 2 / 2", undefined, { timeout: 8000 });
    await page.waitForFunction(() => {
      const rows = [...document.querySelectorAll("#imageBindList .image-bind-row")];
      return rows.length === 2 && rows.every((row) => row.textContent.includes("来自上次缓存") && !row.textContent.includes("无法显示"));
    }, undefined, { timeout: 5000 });
    const reloadedRowTexts = await page.locator("#imageBindList .image-bind-row").allInnerTexts();
    const reloadedBlobThumbs = await page.locator('#imageBindList img[src^="blob:"]').count();
    const reloadedStoredRaw = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const reloadedRecords = await readImageCacheRecords();
    await ok("W7d A 刷新后按 src key 自动恢复两条绑定并标「来自上次缓存」",
      cachedBeforeReload.length === 2 &&
      cachedBeforeReload.map((record) => record.key).sort().join("|") === "55aa66bb-cc77-48dd-99ee-0011223344ff|url-pic-abc123def456" &&
      cachedBeforeReload.every((record) => record.hasFile && record.type === "image/png" && record.size > 0) &&
      reloadedRecords.length === 2 &&
      reloadedRowTexts.length === 2 &&
      reloadedRowTexts[0].includes("已绑定") && reloadedRowTexts[0].includes("重新绑定.png") && reloadedRowTexts[0].includes("来自上次缓存") &&
      reloadedRowTexts[1].includes("已绑定") && reloadedRowTexts[1].includes("手动选图.png") && reloadedRowTexts[1].includes("来自上次缓存") &&
      reloadedBlobThumbs === 2 &&
      reloadedStoredRaw === storedBeforeReload &&
      !reloadedStoredRaw.includes("imageData") && !reloadedStoredRaw.includes("data:image") && !reloadedStoredRaw.includes("blob:"));

    // ================= W7e B：成功带图项目包（W7d A 后 2/2 来自上次缓存） =================
    // 先把两张缩略图解码完再取状态；先点 #saveButton 取 JSON 字节基准（它会 saveLocalNow 写 localStorage），
    // 所以「导出前后只读」的比较基准必须在 #saveButton 之后取。
    await page.waitForFunction(() => {
      const thumbs = [...document.querySelectorAll('#imageBindList img[src^="blob:"]')];
      return thumbs.length === 2 && thumbs.every((img) => img.complete && img.naturalWidth > 0);
    }, undefined, { timeout: 5000 });
    await page.waitForTimeout(200);
    const [w7eSaveDownload] = await Promise.all([page.waitForEvent("download"), page.click("#saveButton")]);
    const w7eJsonBytes = fs.readFileSync(await w7eSaveDownload.path());
    const w7eBefore = {
      stored: await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      count: await page.locator("#imageBindCount").innerText(),
      rows: await page.locator("#imageBindList .image-bind-row").allInnerTexts(),
      thumbs: await page.locator('#imageBindList img[src^="blob:"]').count(),
      thumbSrcs: await page.locator('#imageBindList img[src^="blob:"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src"))),
      canvas: await hashCanvas(),
      records: await readImageCacheRecords(),
      errors: errors.length
    };
    const [w7eBundleDownload] = await Promise.all([page.waitForEvent("download"), page.click("#saveBundleButton")]);
    const w7eBundleFileName = w7eBundleDownload.suggestedFilename();
    const w7eBundleBytes = fs.readFileSync(await w7eBundleDownload.path());
    await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("带图项目包导出成功"), undefined, { timeout: 5000 });
    const w7eToast = await page.locator("#toastStack").innerText();
    const w7eAfter = {
      stored: await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      count: await page.locator("#imageBindCount").innerText(),
      rows: await page.locator("#imageBindList .image-bind-row").allInnerTexts(),
      thumbs: await page.locator('#imageBindList img[src^="blob:"]').count(),
      thumbSrcs: await page.locator('#imageBindList img[src^="blob:"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src"))),
      canvas: await hashCanvas(),
      records: await readImageCacheRecords(),
      errors: errors.length
    };
    const w7eZip = parseStoredZip(w7eBundleBytes);
    const w7eByName = new Map(w7eZip.entries.map((entry) => [entry.name, entry]));
    const w7eNames = w7eZip.entries.map((entry) => entry.name);
    const w7eExpectedNames = [
      "dice-reel-bundle/project.json",
      "dice-reel-bundle/manifest.json",
      "dice-reel-bundle/assets/001-url-pic-abc123def456.png",
      "dice-reel-bundle/assets/002-55aa66bb-cc77-48dd-99ee-0011223344ff.png"
    ];
    const w7eProjectEntry = w7eByName.get(w7eExpectedNames[0]);
    const w7eManifestEntry = w7eByName.get(w7eExpectedNames[1]);
    const w7eProjectBytes = w7eProjectEntry ? Buffer.from(w7eProjectEntry.data) : Buffer.alloc(0);
    const w7eProjectText = w7eProjectBytes.toString("utf8");
    const w7eProjectObject = JSON.parse(w7eProjectText);
    const w7eManifest = w7eManifestEntry ? JSON.parse(Buffer.from(w7eManifestEntry.data).toString("utf8")) : null;
    const w7eExpectedAssets = [
      {
        id: "001",
        key: "url-pic-abc123def456",
        path: w7eExpectedNames[2],
        originalName: "重新绑定.png",
        type: "image/png",
        size: SELF_MADE_PNG.length,
        src: importedBinding.assets[0].src
      },
      {
        id: "002",
        key: "55aa66bb-cc77-48dd-99ee-0011223344ff",
        path: w7eExpectedNames[3],
        originalName: "手动选图.png",
        type: "image/png",
        size: SELF_MADE_PNG.length,
        src: importedBinding.assets[1].src
      }
    ];
    if (process.env.W7E_SAMPLE_DIR) {
      const sampleDir = path.resolve(process.env.W7E_SAMPLE_DIR);
      fs.mkdirSync(sampleDir, { recursive: true });
      fs.writeFileSync(path.join(sampleDir, "w7e-sample.zip"), w7eBundleBytes);
      fs.writeFileSync(path.join(sampleDir, "w7e-sample-project.json"), w7eJsonBytes);
      fs.writeFileSync(path.join(sampleDir, "w7e-sample-source.png"), SELF_MADE_PNG);
      fs.writeFileSync(path.join(sampleDir, "w7e-sample-meta.json"), JSON.stringify({ downloadName: w7eBundleFileName, manifest: w7eManifest, names: w7eNames }, null, 2));
    }
    await ok("W7e B 成功带图包：project.json 与保存 JSON 逐字节相同、两条 assets/manifest 正确、localStorage/UI/画面不变",
      w7eBundleFileName === "骰幕素材包-图片绑定自检.zip" &&
      w7eZip.entries.length === 4 &&
      JSON.stringify(w7eNames) === JSON.stringify(w7eExpectedNames) &&
      new Set(w7eNames).size === 4 &&
      w7eNames.every((name) => /^[\x20-\x7e]+$/.test(name)) &&
      w7eZip.entries.every((entry) => entry.method === 0 && entry.flags === 0) &&
      !!w7eProjectEntry && w7eProjectBytes.equals(w7eJsonBytes) &&
      w7eProjectText === JSON.stringify(JSON.parse(w7eBefore.stored), null, 2) &&
      w7eProjectObject.title === "图片绑定自检" &&
      w7eProjectObject.assets?.length === 2 &&
      !Object.keys(w7eProjectObject).some((key) => /imageData|binding|cache/i.test(key)) &&
      !w7eProjectText.includes("imageData") && !w7eProjectText.includes("data:image") && !w7eProjectText.includes("blob:") &&
      w7eManifest?.format === "dice-reel.bundle/1" &&
      typeof w7eManifest?.createdAt === "string" && new Date(w7eManifest.createdAt).toISOString() === w7eManifest.createdAt &&
      JSON.stringify(w7eManifest?.project) === JSON.stringify({ schema: w7eProjectObject.schema, title: "图片绑定自检" }) &&
      JSON.stringify(w7eManifest?.assets) === JSON.stringify(w7eExpectedAssets) &&
      JSON.stringify(w7eManifest?.missing) === "[]" &&
      w7eManifest.assets.every((asset) => w7eByName.has(asset.path) && w7eNames.includes(asset.path)) &&
      Buffer.from(w7eByName.get(w7eExpectedNames[2]).data).equals(SELF_MADE_PNG) &&
      Buffer.from(w7eByName.get(w7eExpectedNames[3]).data).equals(SELF_MADE_PNG) &&
      w7eToast.includes("带图项目包导出成功") &&
      !w7eToast.includes("有 2 张图片未能随包") &&
      w7eBefore.count === "已绑定 2 / 2" && w7eAfter.count === w7eBefore.count &&
      w7eBefore.thumbs === 2 && w7eAfter.thumbs === w7eBefore.thumbs &&
      JSON.stringify(w7eAfter.thumbSrcs) === JSON.stringify(w7eBefore.thumbSrcs) &&
      w7eAfter.thumbSrcs.every((src) => src?.startsWith("blob:")) &&
      JSON.stringify(w7eAfter.rows) === JSON.stringify(w7eBefore.rows) &&
      w7eAfter.stored === w7eBefore.stored &&
      w7eAfter.canvas === w7eBefore.canvas &&
      JSON.stringify(w7eAfter.records) === JSON.stringify(w7eBefore.records) &&
      w7eAfter.records.length === 2 &&
      w7eAfter.errors === w7eBefore.errors && errors.length === w7eBefore.errors);

    // B：换一份把两个 src 对调的 HTML，按 key 而非 assetId 恢复（两行文件名互换）。
    const reorderedHtml = `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>图片重排自检</title></head>
<body>
<article data-floor="1" data-author="楼主甲">
  <p>第一张图改用原来第二张图的 src。</p>
  <img src="${importedBinding.assets[1].src}" alt="">
  <p>第二张图改用原来第一张图的 src。</p>
  <img src="${importedBinding.assets[0].src}" alt="">
</article>
</body>
</html>`;
    await page.locator("#fileInput").setInputFiles({
      name: "图片重排自检.html",
      mimeType: "text/html",
      buffer: Buffer.from(reorderedHtml, "utf8")
    });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 2 / 2", undefined, { timeout: 8000 });
    await page.waitForFunction((firstSrc) => {
      try {
        const stored = JSON.parse(localStorage.getItem("dice-reel-demo-project-v1") || "null");
        return stored?.assets?.[0]?.src === firstSrc;
      } catch {
        return false;
      }
    }, importedBinding.assets[1].src, { timeout: 4000 });
    await page.waitForTimeout(150);
    const reorderedRows = await page.locator("#imageBindList .image-bind-row").allInnerTexts();
    const reorderedStoredRaw = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const reorderedStored = JSON.parse(reorderedStoredRaw);
    await ok("W7d B 换用重排 src 的 HTML 后按 key 恢复（两行文件名互换，仍来自上次缓存）",
      reorderedStored.assets?.[0]?.src === importedBinding.assets[1].src &&
      reorderedStored.assets?.[1]?.src === importedBinding.assets[0].src &&
      reorderedRows.length === 2 &&
      reorderedRows[0].includes("手动选图.png") && reorderedRows[0].includes("来自上次缓存") && !reorderedRows[0].includes("重新绑定.png") &&
      reorderedRows[1].includes("重新绑定.png") && reorderedRows[1].includes("来自上次缓存") && !reorderedRows[1].includes("手动选图.png"));

    // C：清除按钮二次确认后清空 IDB 与当前绑定，项目 JSON 原样保留，刷新不复活。
    await page.locator("#imageCacheClearButton").click();
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 0 / 2", undefined, { timeout: 8000 });
    await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("本地图片缓存已清除"), undefined, { timeout: 5000 });
    const clearedRecords = await readImageCacheRecords();
    const clearedBlobThumbs = await page.locator('#imageBindList img[src^="blob:"]').count();
    const clearedToast = await page.locator("#toastStack").innerText();
    const clearedStoredRaw = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 0 / 2", undefined, { timeout: 8000 });
    await page.waitForTimeout(250);
    const clearedAfterReloadCount = await page.locator("#imageBindCount").innerText();
    const clearedAfterReloadRecords = await readImageCacheRecords();
    const clearedAfterReloadThumbs = await page.locator('#imageBindList img[src^="blob:"]').count();
    await ok("W7d C 清除本地图片缓存后归零、刷新不复活且项目 JSON 未被清空",
      clearedRecords.length === 0 &&
      clearedBlobThumbs === 0 &&
      clearedToast.includes("本地图片缓存已清除") &&
      clearedStoredRaw === reorderedStoredRaw &&
      !clearedStoredRaw.includes("imageData") && !clearedStoredRaw.includes("data:image") && !clearedStoredRaw.includes("blob:") &&
      clearedAfterReloadCount === "已绑定 0 / 2" &&
      clearedAfterReloadRecords.length === 0 &&
      clearedAfterReloadThumbs === 0);

    // D：单图 20 MB 上限——超限只 toast，不覆盖旧缓存，刷新回到旧图。
    await bindImageManually("001", "缓存旧图.png", SELF_MADE_PNG);
    const dOldCache = await waitForImageCache((records) =>
      records.length === 1 && records[0].name === "缓存旧图.png" && records[0].key === "55aa66bb-cc77-48dd-99ee-0011223344ff",
      "D：001 缓存旧图.png 落库");
    const errorsBeforeOversize = errors.length;
    const oversizedPng = Buffer.alloc(20 * 1024 * 1024 + 1);
    SELF_MADE_PNG.copy(oversizedPng);
    await bindImageManually("001", "超限大图.png", oversizedPng);
    await page.waitForFunction(() => {
      const text = document.querySelector("#toastStack")?.textContent || "";
      return text.includes("20 MB") && text.includes("未写入缓存");
    }, undefined, { timeout: 6000 });
    const oversizedToast = await page.locator("#toastStack").innerText();
    const dCacheAfterOversize = await readImageCacheRecords();
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => {
      const count = document.querySelector("#imageBindCount")?.textContent || "";
      const row = document.querySelector("#imageBindList .image-bind-row");
      return count === "已绑定 1 / 2" && !!row && row.textContent.includes("缓存旧图.png") && row.textContent.includes("来自上次缓存");
    }, undefined, { timeout: 8000 });
    const dReloadedRowText = await page.locator("#imageBindList .image-bind-row").nth(0).innerText();
    const dReloadedRecords = await readImageCacheRecords();
    await page.locator("#imageCacheClearButton").click();
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 0 / 2", undefined, { timeout: 8000 });
    const dAfterClear = await waitForImageCache((records) => records.length === 0, "D：最后清空缓存");
    const dCountAfterClear = await page.locator("#imageBindCount").innerText();
    await ok("W7d D 超单图 20 MB 不写缓存、保留旧记录，刷新恢复旧图后清空",
      dOldCache.length === 1 &&
      oversizedToast.includes("20 MB") && oversizedToast.includes("未写入缓存") &&
      errors.length === errorsBeforeOversize &&
      dCacheAfterOversize.length === 1 && dCacheAfterOversize[0].name === "缓存旧图.png" &&
      dReloadedRowText.includes("已绑定") && dReloadedRowText.includes("缓存旧图.png") && dReloadedRowText.includes("来自上次缓存") &&
      dReloadedRecords.length === 1 && dReloadedRecords[0].name === "缓存旧图.png" &&
      dAfterClear.length === 0 &&
      dCountAfterClear === "已绑定 0 / 2");

    // E：临时让 IDB put 抛配额错误——旧缓存仍保留，当前会话仍显示新图并标「未写入缓存」。
    await bindImageManually("001", "缓存旧图2.png", SELF_MADE_PNG);
    await waitForImageCache((records) => records.length === 1 && records[0].name === "缓存旧图2.png", "E：001 缓存旧图2.png 落库");
    let quotaTestPassed = false;
    try {
      await page.evaluate(() => {
        window.__w7dOriginalPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () {
          throw new DOMException("配额已满", "QuotaExceededError");
        };
      });
      await bindImageManually("001", "新图失败.png", SELF_MADE_PNG);
      await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("本地图片缓存写入失败"), undefined, { timeout: 6000 });
      await page.waitForFunction(() => {
        const row = document.querySelector("#imageBindList .image-bind-row");
        const text = row?.textContent || "";
        return text.includes("新图失败.png") && text.includes("未写入缓存") && text.includes("本次选择");
      }, undefined, { timeout: 5000 });
      await page.locator('#imageBindList [data-action="select-image"][data-asset-id="001"]').click();
      await page.waitForTimeout(200);
      const quotaToast = await page.locator("#toastStack").innerText();
      const quotaRowText = await page.locator("#imageBindList .image-bind-row").nth(0).innerText();
      const quotaInspectorText = await page.locator("#inspectorBody").innerText();
      const quotaRecords = await readImageCacheRecords();
      quotaTestPassed = quotaToast.includes("本地图片缓存写入失败") &&
        (quotaToast.includes("空间不足") || quotaToast.includes("清理缓存") || quotaToast.includes("清除本地图片缓存")) &&
        quotaRowText.includes("已绑定") && quotaRowText.includes("新图失败.png") &&
        quotaRowText.includes("本次选择") && quotaRowText.includes("未写入缓存") && !quotaRowText.includes("无法显示") &&
        quotaInspectorText.includes("新图失败.png") && quotaInspectorText.includes("本次选择") && quotaInspectorText.includes("未写入缓存") &&
        (await page.locator("#imageBindCount").innerText()) === "已绑定 1 / 2" &&
        (await page.locator('#imageBindList img[src^="blob:"]').count()) === 1 &&
        quotaRecords.length === 1 && quotaRecords[0].name === "缓存旧图2.png" &&
        errors.length === 0;
    } finally {
      await page.evaluate(() => {
        if (window.__w7dOriginalPut) {
          IDBObjectStore.prototype.put = window.__w7dOriginalPut;
          delete window.__w7dOriginalPut;
        }
      }).catch(() => {});
    }
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => {
      const count = document.querySelector("#imageBindCount")?.textContent || "";
      const row = document.querySelector("#imageBindList .image-bind-row");
      return count === "已绑定 1 / 2" && !!row && row.textContent.includes("缓存旧图2.png") && row.textContent.includes("来自上次缓存");
    }, undefined, { timeout: 8000 });
    const eRestoredRowText = await page.locator("#imageBindList .image-bind-row").nth(0).innerText();
    const eRestoredRecords = await readImageCacheRecords();
    await page.locator("#imageCacheClearButton").click();
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 0 / 2", undefined, { timeout: 8000 });
    const eRecordsAfterClear = await waitForImageCache((records) => records.length === 0, "E：最后清空缓存");
    const eCountAfterClear = await page.locator("#imageBindCount").innerText();
    await ok("W7d E 配额失败有可读提示、当前选择仍可用且未写入缓存，保留旧记录并在恢复后刷新回到旧图再清空",
      quotaTestPassed &&
      eRestoredRowText.includes("已绑定") && eRestoredRowText.includes("缓存旧图2.png") && eRestoredRowText.includes("来自上次缓存") &&
      eRestoredRecords.length === 1 && eRestoredRecords[0].name === "缓存旧图2.png" &&
      eRecordsAfterClear.length === 0 &&
      eCountAfterClear === "已绑定 0 / 2");

    // F：M4 复审必须项的时序回归——选图后在同一个 JS 任务里立刻重拆。
    // 旧 binding 的 persist 被 identity 拦下，loadProject 从 session record 恢复的新 binding 必须补写缓存。
    await page.evaluate((pngBase64) => {
      const bytes = Uint8Array.from(atob(pngBase64), (ch) => ch.charCodeAt(0));
      const file = new File([bytes], "55aa66bb-cc77-48dd-99ee-0011223344ff-时序补写.png", { type: "image/png" });
      const dt = new DataTransfer();
      dt.items.add(file);
      const folderInput = document.querySelector("#imageFolderInput");
      folderInput.files = dt.files;
      folderInput.dispatchEvent(new Event("change", { bubbles: true }));
      document.querySelector("#parseButton").click();
    }, SELF_MADE_PNG.toString("base64"));
    await page.waitForTimeout(1200);
    const timingRecords = await waitForImageCache((records) => records.length === 1 && records[0].name.endsWith("时序补写.png"), "F：立刻重拆后补写缓存");
    const timingAfterReparse = await page.locator("#imageBindList .image-bind-row").first().innerText();
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => {
      const row = document.querySelector("#imageBindList .image-bind-row");
      return (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 1 / 2" &&
        !!row && row.textContent.includes("时序补写.png") && row.textContent.includes("来自上次缓存");
    }, undefined, { timeout: 8000 });
    const timingReloadRow = await page.locator("#imageBindList .image-bind-row").first().innerText();
    await page.locator("#imageCacheClearButton").click();
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 0 / 2", undefined, { timeout: 8000 });
    const timingRecordsAfterClear = await waitForImageCache((records) => records.length === 0, "F：时序断言后清空缓存");
    await ok("W7d F 选图后立刻重拆仍补写缓存，刷新后恢复并标「来自上次缓存」",
      timingRecords.length === 1 &&
      timingAfterReparse.includes("时序补写.png") && timingAfterReparse.includes("本次选择") && !timingAfterReparse.includes("未写入缓存") &&
      timingReloadRow.includes("已绑定") && timingReloadRow.includes("时序补写.png") && timingReloadRow.includes("来自上次缓存") &&
      timingRecordsAfterClear.length === 0);

    // ================= W7f：导入带图项目包（读取侧全量校验 → 现有 loadProject / bindImageFile） =================
    // A：W7d F 清缓存后是 0/2、IDB0；送 W7e B 的成功包（同作用域 w7eBundleBytes），两图应恢复为「本次选择」并重新落库。
    await page.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    await page.locator("#bundleInput").setInputFiles({
      name: "骰幕素材包-图片绑定自检.zip",
      mimeType: "application/zip",
      buffer: w7eBundleBytes
    });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 2 / 2", undefined, { timeout: 8000 });
    await page.waitForFunction(() => {
      const rows = [...document.querySelectorAll("#imageBindList .image-bind-row")];
      return rows.length === 2 && rows.every((row) => row.textContent.includes("本次选择") && !row.textContent.includes("来自上次缓存") && !row.textContent.includes("未写入缓存") && !row.textContent.includes("无法显示"));
    }, undefined, { timeout: 5000 });
    await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("随包导入 2 张"), undefined, { timeout: 5000 });
    const w7fImportedToast = await page.locator("#toastStack").innerText();
    const w7fImportedRows = await page.locator("#imageBindList .image-bind-row").allInnerTexts();
    const w7fImportedThumbs = await page.locator('#imageBindList img[src^="blob:"]').count();
    const w7fImportedRecords = await waitForImageCache((records) =>
      records.length === 2 &&
      records.some((record) => record.name === "重新绑定.png") &&
      records.some((record) => record.name === "手动选图.png"),
      "W7f A：成功包导入后两张图重新落库");
    // 自动保存有 260ms 定时器；等项目 JSON 真写进 localStorage 再取快照（前一个项目是 W7d B 的重排项目）。
    await page.waitForFunction((expectedFirstSrc) => {
      try {
        const stored = JSON.parse(localStorage.getItem("dice-reel-demo-project-v1") || "null");
        return stored?.title === "图片绑定自检" && stored?.assets?.[0]?.src === expectedFirstSrc;
      } catch {
        return false;
      }
    }, w7eProjectObject.assets[0].src, { timeout: 4000 });
    const w7fStoredAfterImport = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const w7fImportedTitle = await page.locator("#headerTitle").innerText();
    const w7fImportedErrors = errors.length;
    await page.waitForFunction(() => {
      const thumbs = [...document.querySelectorAll('#imageBindList img[src^="blob:"]')];
      return thumbs.length === 2 && thumbs.every((img) => img.complete && img.naturalWidth > 0);
    }, undefined, { timeout: 5000 });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 2 / 2", undefined, { timeout: 8000 });
    await page.waitForFunction(() => {
      const rows = [...document.querySelectorAll("#imageBindList .image-bind-row")];
      return rows.length === 2 && rows.every((row) => row.textContent.includes("来自上次缓存") && !row.textContent.includes("无法显示"));
    }, undefined, { timeout: 5000 });
    await page.waitForFunction(() => {
      const thumbs = [...document.querySelectorAll('#imageBindList img[src^="blob:"]')];
      return thumbs.length === 2 && thumbs.every((img) => img.complete && img.naturalWidth > 0);
    }, undefined, { timeout: 5000 });
    await page.waitForTimeout(200);
    const w7fReloadedRows = await page.locator("#imageBindList .image-bind-row").allInnerTexts();
    const w7fReloadedThumbs = await page.locator('#imageBindList img[src^="blob:"]').count();
    const w7fReloadedRecords = await readImageCacheRecords();
    const w7fReloadedStored = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    // M4 复审必须项回归：本机已有同 key 缓存时再导入同一包。loadProject 先恢复 cache，随后包内逐项覆盖为 session；
    // M 必须在 bindImageFile 循环之后数，最终 cache 为 0，toast 不能再出现「随包2 + 本机缓存2」的重复计数。
    await page.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    await page.locator("#bundleInput").setInputFiles({
      name: "骰幕素材包-图片绑定自检.zip",
      mimeType: "application/zip",
      buffer: w7eBundleBytes
    });
    await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("随包导入 2 张"), undefined, { timeout: 5000 });
    await page.waitForFunction(() => {
      const rows = [...document.querySelectorAll("#imageBindList .image-bind-row")];
      return (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 2 / 2" &&
        rows.length === 2 && rows.every((row) => row.textContent.includes("本次选择") && !row.textContent.includes("来自上次缓存"));
    }, undefined, { timeout: 5000 });
    const w7fCacheOverlapToast = (await page.locator("#toastStack").innerText()).replace(/\s+/g, " ");
    await ok("W7f A 成功包导入后两图恢复为本次选择并落库；刷新后 2/2 来自上次缓存；同 key 旧缓存再导入 M=0 不重复计",
      w7fImportedTitle === "图片绑定自检" &&
      w7fImportedRows.length === 2 &&
      w7fImportedRows[0].includes("重新绑定.png") && w7fImportedRows[0].includes("本次选择") &&
      w7fImportedRows[1].includes("手动选图.png") && w7fImportedRows[1].includes("本次选择") &&
      w7fImportedRows.every((row) => row.includes("已绑定") && !row.includes("来自上次缓存") && !row.includes("未写入缓存") && !row.includes("无法显示")) &&
      w7fImportedThumbs === 2 &&
      w7fImportedToast.includes("随包导入 2 张") && w7fImportedToast.includes("本机缓存恢复 0 张") && w7fImportedToast.includes("仍缺 0 张") &&
      w7fImportedErrors === 0 && errors.length === 0 &&
      w7fImportedRecords.length === 2 &&
      w7fImportedRecords.some((record) => record.name === "重新绑定.png") &&
      w7fImportedRecords.some((record) => record.name === "手动选图.png") &&
      w7fStoredAfterImport && JSON.stringify(JSON.parse(w7fStoredAfterImport)) === JSON.stringify(w7eProjectObject) &&
      !w7fStoredAfterImport.includes("imageData") && !w7fStoredAfterImport.includes("data:image") && !w7fStoredAfterImport.includes("blob:") &&
      JSON.stringify(w7fReloadedRecords) === JSON.stringify(w7fImportedRecords) &&
      w7fReloadedRecords.length === 2 &&
      w7fReloadedRows.length === 2 &&
      w7fReloadedRows[0].includes("重新绑定.png") && w7fReloadedRows[0].includes("来自上次缓存") && w7fReloadedRows[0].includes("已绑定") &&
      w7fReloadedRows[1].includes("手动选图.png") && w7fReloadedRows[1].includes("来自上次缓存") && w7fReloadedRows[1].includes("已绑定") &&
      w7fReloadedThumbs === 2 &&
      w7fReloadedStored === w7fStoredAfterImport &&
      w7fCacheOverlapToast.includes("随包导入 2 张") && w7fCacheOverlapToast.includes("本机缓存恢复 0 张") && w7fCacheOverlapToast.includes("仍缺 0 张") &&
      errors.length === 0);

    // B：A reload 后 2/2、IDB2 先快照；做一次真实 dirty 编辑（切换风格），再用 5 类坏包逐次硬拒。
    const w7fSnapshot = async () => ({
      headerTitle: await page.locator("#headerTitle").innerText(),
      docTitle: await page.title(),
      count: await page.locator("#imageBindCount").innerText(),
      rows: await page.locator("#imageBindList .image-bind-row").allInnerTexts(),
      thumbs: await page.locator('#imageBindList img[src^="blob:"]').count(),
      thumbSrcs: await page.locator('#imageBindList img[src^="blob:"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute("src"))),
      canvas: await hashCanvas(),
      records: await readImageCacheRecords(),
      stored: await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      errors: errors.length
    });
    const w7fBaseline = await w7fSnapshot();
    let w7fDialogs = 0;
    page.on("dialog", () => { w7fDialogs += 1; });
    let w7fDownloads = 0;
    page.on("download", () => { w7fDownloads += 1; });
    const w7fActiveStyle = await page.locator(".style-switch button.is-active").getAttribute("data-style");
    const w7fDirtyStyle = w7fActiveStyle === "novel" ? "collage" : "novel";
    await page.locator(`.style-switch button[data-style="${w7fDirtyStyle}"]`).click();
    await page.waitForFunction((baseline) => localStorage.getItem("dice-reel-demo-project-v1") !== baseline, w7fBaseline.stored, { timeout: 3000 });
    await page.waitForTimeout(150);
    await page.waitForFunction(() => !document.querySelector("#undoButton").disabled, undefined, { timeout: 2000 });
    const w7fDirty = await w7fSnapshot();
    const w7fDirtyChanged = w7fDirty.stored !== w7fBaseline.stored && w7fDirty.canvas !== w7fBaseline.canvas;

    const w7fBaseZipEntries = w7eZip.entries.map((entry) => ({ name: entry.name, data: Buffer.from(entry.data) }));
    const w7fReplaceEntry = (entries, name, data) => entries.map((entry) => (entry.name === name ? { ...entry, data } : entry));
    const w7fBadTraversal = buildW7fRawZip([
      ...w7fBaseZipEntries,
      { name: "dice-reel-bundle/assets/../../w7f-escape.txt", data: Buffer.from("escape") }
    ]);
    const w7fBadNoManifest = buildW7fRawZip(w7fBaseZipEntries.filter((entry) => entry.name !== "dice-reel-bundle/manifest.json"));
    const w7fBadManifest = structuredClone(w7eManifest);
    w7fBadManifest.assets[0].path = "dice-reel-bundle/assets/001-not-here.png";
    const w7fBadPath = buildW7fRawZip(w7fReplaceEntry(w7fBaseZipEntries, "dice-reel-bundle/manifest.json", Buffer.from(JSON.stringify(w7fBadManifest, null, 2))));
    const w7fBadTopProject = { ...structuredClone(w7eProjectObject), imageData: "data:image/png;base64,AAAA" };
    const w7fBadTop = buildW7fRawZip(w7fReplaceEntry(w7fBaseZipEntries, "dice-reel-bundle/project.json", Buffer.from(JSON.stringify(w7fBadTopProject, null, 2))));
    const w7fBadNestedProject = structuredClone(w7eProjectObject);
    w7fBadNestedProject.meta = { ...(w7fBadNestedProject.meta || {}), imageData: { nested: true } };
    const w7fBadNested = buildW7fRawZip(w7fReplaceEntry(w7fBaseZipEntries, "dice-reel-bundle/project.json", Buffer.from(JSON.stringify(w7fBadNestedProject, null, 2))));
    const w7fBadAttempts = [
      { label: "越界条目名", zip: w7fBadTraversal, keyword: "条目名" },
      { label: "缺 manifest", zip: w7fBadNoManifest, keyword: "manifest.json" },
      { label: "manifest.assets.path 不符", zip: w7fBadPath, keyword: ".path" },
      { label: "顶层 project.imageData", zip: w7fBadTop, keyword: "project.imageData" },
      { label: "嵌套 project.meta.imageData", zip: w7fBadNested, keyword: "project.meta.imageData" }
    ];
    const w7fAttemptResults = [];
    for (const attempt of w7fBadAttempts) {
      await page.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
      const beforeSnapshot = await w7fSnapshot();
      const beforeDialogs = w7fDialogs;
      const beforeDownloads = w7fDownloads;
      await page.locator("#bundleInput").setInputFiles({
        name: `W7f-坏包-${attempt.label}.zip`,
        mimeType: "application/zip",
        buffer: attempt.zip
      });
      await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("带图项目包无法导入"), undefined, { timeout: 5000 });
      await page.waitForTimeout(150);
      const toastText = await page.locator("#toastStack").innerText();
      const afterSnapshot = await w7fSnapshot();
      w7fAttemptResults.push({
        label: attempt.label,
        keywordOk: toastText.includes(attempt.keyword),
        toast: toastText.replace(/\s+/g, " ").trim().slice(0, 160),
        unchanged: JSON.stringify(afterSnapshot) === JSON.stringify(beforeSnapshot),
        dialogsUnchanged: w7fDialogs === beforeDialogs,
        downloadsUnchanged: w7fDownloads === beforeDownloads
      });
    }
    await page.locator("#undoButton").click();
    await page.waitForFunction((baseline) => localStorage.getItem("dice-reel-demo-project-v1") === baseline, w7fBaseline.stored, { timeout: 4000 });
    await page.waitForTimeout(150);
    const w7fUndone = await w7fSnapshot();
    const w7fUndoRestored = JSON.stringify(w7fUndone) === JSON.stringify(w7fBaseline);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 2 / 2", undefined, { timeout: 8000 });
    await page.waitForFunction(() => {
      const rows = [...document.querySelectorAll("#imageBindList .image-bind-row")];
      return rows.length === 2 && rows.every((row) => row.textContent.includes("来自上次缓存"));
    }, undefined, { timeout: 5000 });
    await page.waitForFunction(() => {
      const thumbs = [...document.querySelectorAll('#imageBindList img[src^="blob:"]')];
      return thumbs.length === 2 && thumbs.every((img) => img.complete && img.naturalWidth > 0);
    }, undefined, { timeout: 5000 });
    await page.waitForTimeout(200);
    const w7fAfterUndoReload = await w7fSnapshot();
    await ok("W7f B 五类坏包（越界名/缺 manifest/path 不符/顶层与嵌套 imageData）硬拒：dirty 编辑后当前状态、IDB、localStorage、画面全不变，不弹确认、无下载、无报错",
      w7fDirtyChanged &&
      w7fBaseline.count === "已绑定 2 / 2" &&
      w7fBaseline.thumbs === 2 && w7fBaseline.thumbSrcs.length === 2 &&
      w7fBaseline.records.length === 2 &&
      w7fBaseline.errors === 0 &&
      w7fAttemptResults.length === 5 &&
      w7fAttemptResults.every((result) => result.keywordOk && result.unchanged) &&
      w7fAttemptResults.every((result) => result.dialogsUnchanged && result.downloadsUnchanged) &&
      w7fDialogs === 0 &&
      w7fUndoRestored &&
      w7fAfterUndoReload.count === "已绑定 2 / 2" && w7fAfterUndoReload.records.length === 2 &&
      w7fAfterUndoReload.errors === 0);

    // C：B 后清缓存到 IDB0/0/2，送 W7e A 的缺图包 → 0/2、仍缺 2；可再次导出同样的缺失清单，末尾仍 0/2 IDB0。
    await page.locator("#imageCacheClearButton").click();
    await page.waitForFunction(() => (document.querySelector("#imageBindCount")?.textContent || "") === "已绑定 0 / 2", undefined, { timeout: 8000 });
    await waitForImageCache((records) => records.length === 0, "W7f C：清空缓存");
    await page.evaluate(() => { document.querySelector("#toastStack").innerHTML = ""; });
    await page.locator("#bundleInput").setInputFiles({
      name: "骰幕素材包-图片绑定自检-缺图.zip",
      mimeType: "application/zip",
      buffer: missingBundleBytes
    });
    await page.waitForFunction(() => (document.querySelector("#toastStack")?.textContent || "").includes("仍缺 2 张"), undefined, { timeout: 5000 });
    await page.waitForTimeout(200);
    const w7fMissingToast = await page.locator("#toastStack").innerText();
    const w7fMissingTitle = await page.locator("#headerTitle").innerText();
    const w7fMissingCount = await page.locator("#imageBindCount").innerText();
    const w7fMissingRows = await page.locator("#imageBindList .image-bind-row").allInnerTexts();
    const w7fMissingRecords = await readImageCacheRecords();
    const w7fMissingStored = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    const w7fMissingErrors = errors.length;
    const [w7fReexportDownload] = await Promise.all([page.waitForEvent("download"), page.locator("#saveBundleButton").click()]);
    const w7fReexportBytes = fs.readFileSync(await w7fReexportDownload.path());
    const w7fReexportZip = parseStoredZip(w7fReexportBytes);
    const w7fReexportManifest = JSON.parse(Buffer.from(w7fReexportZip.entries.find((entry) => entry.name === "dice-reel-bundle/manifest.json").data).toString("utf8"));
    const w7fFinalCount = await page.locator("#imageBindCount").innerText();
    const w7fFinalRecords = await readImageCacheRecords();
    await ok("W7f C 清缓存后缺图包可打开（0/2、仍缺 2、可再导出缺失清单），末尾仍 0/2 IDB0",
      w7fMissingTitle === "图片绑定自检" &&
      w7fMissingCount === "已绑定 0 / 2" &&
      w7fMissingRows.length === 2 &&
      w7fMissingRows.every((row) => row.includes("未绑定") && !row.includes("已绑定") && !row.includes("无法显示")) &&
      w7fMissingToast.includes("随包导入 0 张") && w7fMissingToast.includes("本机缓存恢复 0 张") && w7fMissingToast.includes("仍缺 2 张") &&
      w7fMissingRecords.length === 0 &&
      w7fMissingErrors === 0 && errors.length === 0 &&
      w7fMissingStored && JSON.stringify(JSON.parse(w7fMissingStored)) === JSON.stringify(w7eProjectObject) &&
      w7fReexportManifest?.assets?.length === 0 && w7fReexportManifest?.missing?.length === 2 &&
      w7fReexportManifest.missing[0]?.id === "001" && w7fReexportManifest.missing[1]?.id === "002" &&
      w7fFinalCount === "已绑定 0 / 2" &&
      w7fFinalRecords.length === 0);
  }
  const beforeImage = await hashCanvas();
  await page.locator("#sourceInput").fill("# 占位自检\n\n雨下了整晚。\n{{img:001}}");
  await page.click("#parseButton");
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const originalFillText = CanvasRenderingContext2D.prototype.fillText;
    window.__drawnText = [];
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      window.__drawnText.push(String(text));
      return originalFillText.call(this, text, ...args);
    };
  });
  await page.locator(".shot-card.kind-image").click();
  await page.waitForTimeout(300);
  await ok("图片占位节点能上屏并画出占位卡",
    (await page.locator(".shot-card.kind-image").count()) === 1 && (await hashCanvas()) !== beforeImage);
  await ok("图片节点右栏只读，不出现可编辑的类型 / 字幕字段",
    (await page.locator("#fieldKind").count()) === 0 &&
    (await page.locator("#fieldText").count()) === 0 &&
    (await page.locator("#inspectorBody").innerText()).includes("未绑定"));
  const imageCardText = (await page.locator(".shot-card.kind-image").innerText()).replace(/\s+/g, " ");
  await ok("图片镜头时间线卡不再显示空段落",
    imageCardText.includes("图片 {{001}}") &&
    imageCardText.includes("占位符 · 素材未绑定") &&
    !imageCardText.includes("（空段落）") &&
    !imageCardText.includes("原文叙事"));
  const drawnImageText = await page.evaluate(() => (window.__drawnText || []).join("|"));
  await ok("图片占位卡真正写入画布文案",
    drawnImageText.includes("素材尚未绑定") && drawnImageText.includes("图片占位符"));
  // 这两条断言后当前项目变为 gbk.txt 的 1 段结果；再往后依赖示例项目状态须排在前面或限定 !withExport。
  await page.locator("#fileInput").setInputFiles({
    name: "gbk.txt",
    mimeType: "text/plain",
    // GBK 编码的"年糕：测试"
    buffer: Buffer.from([0xC4, 0xEA, 0xB8, 0xE2, 0xA3, 0xBA, 0xB2, 0xE2, 0xCA, 0xD4])
  });
  await page.waitForTimeout(500);
  await ok("GBK 文本文件能读成中文并拆解",
    (await page.locator("#sourceInput").inputValue()).includes("年糕：测试") &&
    (await page.locator("#sourceStats").innerText()).includes("1 段内容"));
  await page.locator("#fileInput").setInputFiles({
    name: "图片.png",
    mimeType: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00])
  });
  await page.waitForTimeout(400);
  await ok("非文本文件被拒绝且不改动原文",
    (await page.locator("#sourceInput").inputValue()).includes("年糕：测试") &&
    (await page.locator("#toastStack").innerText()).includes("这看起来不是文本文件"));
  if (!withExport) {
    const startupContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await startupContext.addInitScript(({ storageKey, raw }) => {
      if (location.protocol === "http:" || location.protocol === "https:") {
        try {
          localStorage.setItem(storageKey, raw);
        } catch {
          // 自检环境若禁用了存储，就让后续断言明确失败。
        }
      }
    }, { storageKey: "dice-reel-demo-project-v1", raw: r2aBadArchiveRaw });
    const startupPage = await startupContext.newPage();
    const startupErrors = [];
    startupPage.on("pageerror", (error) => startupErrors.push(error.message));
    await startupPage.goto(origin + "/", { waitUntil: "networkidle" });
    await startupPage.waitForTimeout(500);
    const startupState = {
      source: await startupPage.locator("#sourceInput").inputValue(),
      title: await startupPage.locator("#headerTitle").innerText(),
      toast: await startupPage.locator("#toastStack").innerText(),
      stored: await startupPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      backup: await startupPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1-bad")),
      canvasVisible: await startupPage.locator("#previewCanvas").isVisible()
    };
    // 关闭前 beforeunload 会按正常流程保存示例项目并覆盖主键；独立备份键必须仍逐字保留坏 raw。
    await startupPage.evaluate(() => window.dispatchEvent(new Event("beforeunload")));
    const startupAfterUnload = {
      stored: await startupPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1")),
      backup: await startupPage.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1-bad"))
    };
    await startupContext.close();
    await ok("R2a 启动时遇坏存档不恢复、另存备份且关闭覆盖后备份仍在",
      startupState.source.includes("雾港的雨") &&
      startupState.title.includes("雾港夜班邮局") &&
      startupState.toast.includes("本地存档有问题") &&
      startupState.toast.includes("原始存档已另存备份") &&
      startupState.stored === r2aBadArchiveRaw &&
      startupState.backup === r2aBadArchiveRaw &&
      startupState.canvasVisible &&
      startupAfterUnload.stored !== r2aBadArchiveRaw &&
      startupAfterUnload.stored?.includes("雾港夜班邮局") &&
      startupAfterUnload.backup === r2aBadArchiveRaw &&
      startupErrors.length === 0);
  }
  if (!withExport) {
    // R2b 自动保存：临时让项目存储键的 setItem 抛出配额错误，验证首次提示、常驻错误态、去重与恢复。
    const storedBeforeSaveFailure = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
    let saveFailureOk = false;
    try {
      await page.evaluate(() => {
        window.__r2bOriginalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === "dice-reel-demo-project-v1") throw new DOMException("配额已满", "QuotaExceededError");
          return window.__r2bOriginalSetItem.call(this, key, value);
        };
      });
      const clickInactiveStyle = async () => {
        const activeStyle = await page.locator(".style-switch button.is-active").getAttribute("data-style");
        const nextStyle = activeStyle === "novel" ? "collage" : "novel";
        await page.locator(`.style-switch button[data-style="${nextStyle}"]`).click();
      };
      const countSaveFailureToasts = () => page.locator("#toastStack .toast").evaluateAll((nodes) => nodes.filter((node) => node.textContent.includes("自动保存失败")).length);
      await clickInactiveStyle();
      await page.waitForTimeout(450);
      const failedToastText = await page.locator("#toastStack").innerText();
      const failedToastCount = await countSaveFailureToasts();
      const failedStatusText = await page.locator("#saveStatus").innerText();
      const failedStatusClass = (await page.locator(".status-left").getAttribute("class")) || "";
      const failedStored = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
      await clickInactiveStyle();
      await page.waitForTimeout(450);
      const repeatedToastCount = await countSaveFailureToasts();
      const repeatedStatusText = await page.locator("#saveStatus").innerText();
      const repeatedStatusClass = (await page.locator(".status-left").getAttribute("class")) || "";
      await page.evaluate(() => {
        Storage.prototype.setItem = window.__r2bOriginalSetItem;
        delete window.__r2bOriginalSetItem;
      });
      await clickInactiveStyle();
      await page.waitForTimeout(450);
      const recoveredStatusText = await page.locator("#saveStatus").innerText();
      const recoveredStatusClass = (await page.locator(".status-left").getAttribute("class")) || "";
      const recoveredStoredRaw = await page.evaluate(() => localStorage.getItem("dice-reel-demo-project-v1"));
      const recoveredStored = recoveredStoredRaw ? JSON.parse(recoveredStoredRaw) : null;
      const recoveredActiveStyle = await page.locator(".style-switch button.is-active").getAttribute("data-style");
      saveFailureOk =
        failedToastText.includes("自动保存失败") &&
        failedToastText.includes("保存项目") &&
        failedToastCount === 1 &&
        failedStatusText.includes("自动保存失败") &&
        failedStatusText.includes("保存项目") &&
        failedStatusClass.includes("is-error") &&
        failedStored === storedBeforeSaveFailure &&
        repeatedToastCount === 1 &&
        repeatedStatusText.includes("自动保存失败") &&
        repeatedStatusClass.includes("is-error") &&
        recoveredStatusText.includes("项目已自动保存") &&
        !recoveredStatusClass.includes("is-error") &&
        !!recoveredStored && recoveredStored.theme?.style === recoveredActiveStyle;
    } finally {
      await page.evaluate(() => {
        if (window.__r2bOriginalSetItem) {
          Storage.prototype.setItem = window.__r2bOriginalSetItem;
          delete window.__r2bOriginalSetItem;
        }
      }).catch(() => {});
    }
    await ok("R2b 自动保存失败会提示并保持错误态，恢复成功后复位", saveFailureOk);
  }
  await ok("整个回归期间页面无脚本错误", errors.length === 0);
  console.log(`界面回归完成：${passed} 项通过${withExport ? "（含真实短导出）" : ""}。`);
} finally {
  await browser.close().catch(() => {});
  await new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); });
  fs.rmSync(w8ProfileRoot, { recursive: true, force: true });
  for (const name of sweep(exportsDir)) {
    if (!oldExports.has(name) && name !== "jobs" && fs.statSync(path.join(exportsDir, name)).isFile()) fs.rmSync(path.join(exportsDir, name), { force: true });
  }
  for (const name of sweep(jobsDir)) if (!oldJobs.has(name)) fs.rmSync(path.join(jobsDir, name), { force: true });
}
