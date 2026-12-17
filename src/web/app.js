import { BACKGROUNDS, DEMO_TEXT, EXPRESSIONS, KIND_LABELS, SPEAKERS } from "../core/sample.mjs";
import { parseSource } from "../core/parser.mjs";
import { autoDuration, deriveTimeline, formatTime, nodeDuration, shotAt } from "../core/timeline.mjs";
import { drawFrame } from "./renderer.js";
import { extractBlocks, linearize } from "../core/html-blocks.js";
import { imageMatchKey, matchImageNames } from "../core/image-bindings.js";
import { validateProject } from "../core/project-validation.mjs";
import {
  NGA_LINK_MAX_IMAGES,
  NGA_LINK_IMAGE_LIMIT_MESSAGE,
  parseNgaLink,
  validateNgaRange,
  countNgaImageBlocks,
  mergeNgaExtractions,
  verifyNgaLinearization
} from "../core/nga-link.js";
import { crc32, crc32Update, buildStoredZipParts } from "../core/zip-store.js";
import {
  BUNDLE_PROJECT_PATH,
  BUNDLE_MANIFEST_PATH,
  BUNDLE_LARGE_ARCHIVE_BYTES,
  assertBundleArchiveSize,
  validateBundleArchive,
  createBundlePlan,
  createBundleManifest,
  bundleDownloadName
} from "../core/project-bundle.js";

const STORAGE_KEY = "dice-reel-demo-project-v1";
const BAD_STORAGE_KEY = "dice-reel-demo-project-v1-bad";
const IMAGE_CACHE_DB_NAME = "dice-reel-image-bindings";
const IMAGE_CACHE_DB_VERSION = 1;
const IMAGE_CACHE_STORE = "bindings";
const IMAGE_CACHE_MAX_FILE_BYTES = 20 * 1024 * 1024;
const IMAGE_CACHE_MAX_PROJECT_BYTES = 300 * 1024 * 1024;
const NGA_IMAGE_HOST = "img.nga.cn";
const NGA_IMAGE_FETCH_CONCURRENCY = 2;
const NGA_IMAGE_NAME_MAX_LENGTH = 60;
// W7e 导出：CRC 分块读文件，块大小 1 MiB；一次只保留一个块的 ArrayBuffer。
const BUNDLE_CRC_CHUNK_BYTES = 1024 * 1024;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const ICON = {
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 4.5 6v5.5c0 4.4 3.1 7.8 7.5 9.5 4.4-1.7 7.5-5.1 7.5-9.5V6L12 3Z"/><path d="m8.7 12 2.3 2.3 4.4-4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 18h6M10 21h4"/><path d="M8.5 15a7 7 0 1 1 7 0c-.6.6-1 1.2-1 2h-5c0-.8-.4-1.4-1-2Z"/></svg>',
  film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M8 4.5v15M16 4.5v15M3 9.5h5M3 14.5h5M16 9.5h5M16 14.5h5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>'
};

const canvas = $("#previewCanvas");
const sourceInput = $("#sourceInput");
const inspectorBody = $("#inspectorBody");

const state = {
  project: null,
  timeline: null,
  selectedId: null,
  currentShotId: null,
  time: 0,
  playing: false,
  playOrigin: 0,
  playWall: 0,
  raf: 0,
  undoStack: [],
  redoStack: [],
  dirtyEdits: false,
  lastEditKey: null,
  lastEditTime: 0,
  saveTimer: 0,
  pendingTitle: null,
  exportJobId: null,
  exportTimer: 0,
  exportBusy: false,
  bundleBusy: false,
  bundleImportBusy: false,
  imageBindings: new Map(),
  imageElements: new Map(),
  imageCache: new Map(),
  bindingTargetId: null,
  ngaImageFetchBusy: false,
  ngaImageFetchStatus: "",
  ngaImageFetchStatusProject: null,
  ngaImageFetchSummaryShown: false,
  saveFailedNotified: false
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function toast(message, type = "info") {
  const stack = $("#toastStack");
  const node = document.createElement("div");
  node.className = `toast ${type === "warn" ? "warn" : type === "error" ? "error" : ""}`;
  node.textContent = message;
  stack.append(node);
  window.setTimeout(() => {
    node.classList.add("is-leaving");
    window.setTimeout(() => node.remove(), 270);
  }, 3800);
}

function issueList(issues, limit = 3) {
  const shown = issues.slice(0, limit).map((item) => `${item.path}：${item.message}`).join("；");
  return `${shown}${issues.length > limit ? "；……" : ""}`;
}

function toastProjectErrors(errors) {
  toast(`项目有错误，不能打开；当前项目未改动：${issueList(errors)}（共 ${errors.length} 条）`, "error");
}

function normalizeProject(project) {
  if (!project.theme) project.theme = { style: "novel" };
  if (!["novel", "collage"].includes(project.theme.style)) project.theme.style = "novel";
  if (!project.export) project.export = { width: 1920, height: 1080, fps: 30 };
  if (!project.cover) project.cover = { kicker: "安科原文 · 动态预演", duration: 3.2, seal: "原文保真重演" };
  if (!Number.isFinite(project.cover.duration)) project.cover.duration = 3.2;
  if (!Array.isArray(project.nodes)) project.nodes = [];
  if (!Array.isArray(project.warnings)) project.warnings = [];
  if (!project.source) project.source = { text: "", paragraphs: project.nodes.length };
  if (!Array.isArray(project.assets)) project.assets = [];
  return project;
}

function snapshot() {
  return structuredClone(state.project);
}

const SAVE_FAILED_MESSAGE = "自动保存失败：本地存储空间不足或不可用。请立即点“保存项目”导出备份。";

function markSaveFailed() {
  const status = $("#saveStatus");
  if (status) status.textContent = SAVE_FAILED_MESSAGE;
  $(".status-left")?.classList.add("is-error");
  if (!state.saveFailedNotified) {
    state.saveFailedNotified = true;
    toast(SAVE_FAILED_MESSAGE, "error");
  }
}

function saveLocalNow() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
  } catch {
    markSaveFailed();
    return false;
  }
  state.saveFailedNotified = false;
  $(".status-left")?.classList.remove("is-error");
  const now = new Date();
  const status = $("#saveStatus");
  if (status) status.textContent = `项目已自动保存 · ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return true;
}

function scheduleSave() {
  window.clearTimeout(state.saveTimer);
  state.saveTimer = window.setTimeout(() => {
    saveLocalNow();
  }, 260);
}

/** 坏存档会被下一次自动保存覆盖；有原文时先另存一份独立备份，跨关闭仍可找回。 */
function badArchiveToast(raw, detail = "") {
  let backedUp = false;
  try {
    localStorage.setItem(BAD_STORAGE_KEY, raw);
    backedUp = true;
  } catch {
    // 备份写不进去时，原文至少还保留到本次关闭前。
  }
  const kept = backedUp ? "原始存档已另存备份" : "原始存档仍保留到关闭前";
  return `本地存档有问题，已载入示例；${kept}。${detail}`;
}

function loadSaved() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    toast("浏览器本地存储不可用，自动保存可能也无法使用；已载入示例，请用“保存项目”导出备份。", "warn");
    const status = $("#saveStatus");
    if (status) status.textContent = "浏览器本地存储不可用，自动保存可能无法使用，请用“保存项目”导出备份";
    $(".status-left")?.classList.add("is-error");
    return null;
  }
  if (!raw) return null;
  let project;
  try {
    project = JSON.parse(raw);
  } catch {
    toast(badArchiveToast(raw), "error");
    return null;
  }
  const validation = validateProject(project);
  if (!validation.ok) {
    toast(badArchiveToast(raw, `${issueList(validation.errors, 2)}（共 ${validation.errors.length} 条）`), "error");
    return null;
  }
  try {
    const normalized = normalizeProject(project);
    if (validation.warnings.length) {
      toast(`已恢复本地存档，但有提示：${issueList(validation.warnings)}（共 ${validation.warnings.length} 条）`, "warn");
    }
    return normalized;
  } catch (error) {
    toast(badArchiveToast(raw, error?.message || String(error)), "error");
    return null;
  }
}

function shotForNode(id) {
  return state.timeline.shots.find((s) => s.nodeId === id) || null;
}

function nodeById(id) {
  return state.project.nodes.find((n) => n.id === id) || null;
}

function revealTimeForShot(shot) {
  if (!shot) return 0;
  const node = shot.nodeId ? nodeById(shot.nodeId) : null;
  if (shot.kind === "titleCard") return Math.min(shot.duration - 0.2, 1.75);
  if (!node) return shot.start + shot.duration * 0.62;
  if (node.kind === "choiceRoll") {
    const settle = 2.95 * Math.min(1, shot.duration / 7.6);
    return shot.start + Math.min(shot.duration - 0.45, settle + 1.55);
  }
  if (node.kind === "checkRoll" || node.kind === "valueRoll") {
    return shot.start + Math.min(shot.duration - 0.7, node.kind === "checkRoll" ? 5.7 : 4.9);
  }
  if (node.kind === "aside") return shot.start + Math.min(shot.duration - 0.4, shot.duration * 0.68);
  return shot.start + Math.min(shot.duration - 0.3, Math.max(1.45, shot.duration * 0.7));
}

function preferredNodeId(project) {
  const rolls = project.nodes.filter((n) => n.roll);
  return (rolls.find((n) => n.kind === "choiceRoll") || rolls[0] || project.nodes.find((n) => n.onScreen !== false) || project.nodes[0])?.id || null;
}

/** 只把本次页面里 source="session" 的绑定按 src key 留给切换后的项目；cache 来源继续从 IndexedDB 内存副本恢复。 */
function collectSessionImageRecords(previous) {
  const records = new Map();
  const assets = Array.isArray(previous.project?.assets) ? previous.project.assets : [];
  const assetsById = new Map(assets.map((asset) => [asset?.id, asset]));
  for (const [id, binding] of previous.imageBindings) {
    if (!binding || binding.source !== "session") continue;
    const key = binding.key || imageMatchKey(assetsById.get(id)?.src);
    if (!key) continue;
    if (!records.has(key)) records.set(key, { key, file: binding.file, name: binding.name, size: binding.size, type: binding.type, cacheNote: binding.cacheNote === "not-persisted" ? "not-persisted" : null });
  }
  return records;
}

/** 每个新 asset 都新建 binding 与 blob URL（不复用旧对象）；本次选择优先，其次 IndexedDB 缓存。 */
function buildRestoredImageBindings(project, sessionRecords) {
  const bindings = new Map();
  try {
    for (const { id, key } of projectImageEntries(project)) {
      if (!key) continue;
      const session = sessionRecords.get(key);
      const record = session || state.imageCache.get(key);
      if (!record?.file) continue;
      bindings.set(id, makeRestoredBinding(record, session ? "session" : "cache", key));
    }
  } catch (error) {
    for (const binding of bindings.values()) if (binding?.url) URL.revokeObjectURL(binding.url);
    throw error;
  }
  return bindings;
}

function loadProject(project, { preserveHistory = false, deferImageDecode = false } = {}) {
  const validation = validateProject(project);
  if (!validation.ok) {
    toastProjectErrors(validation.errors);
    return false;
  }
  let preparedProject;
  let preparedTimeline;
  try {
    preparedProject = normalizeProject(structuredClone(project));
    preparedTimeline = deriveTimeline(preparedProject);
  } catch (error) {
    toast(`项目打开失败，当前项目未改动：${error?.message || String(error)}`, "error");
    return false;
  }

  // W7h：切换项目时取消尚未完成的正文图片拉取，旧任务不能把绑定或进度写进新项目。
  if (activeNgaImageFetchRun) cancelNgaImageFetch();
  state.ngaImageFetchStatus = "";
  state.ngaImageFetchStatusProject = null;
  state.ngaImageFetchSummaryShown = false;

  const previous = {
    project: state.project,
    timeline: state.timeline,
    selectedId: state.selectedId,
    currentShotId: state.currentShotId,
    time: state.time,
    undoStack: state.undoStack,
    redoStack: state.redoStack,
    dirtyEdits: state.dirtyEdits,
    lastEditKey: state.lastEditKey,
    lastEditTime: state.lastEditTime,
    imageBindings: state.imageBindings,
    imageElements: state.imageElements,
    bindingTargetId: state.bindingTargetId
  };
  const previousSourceText = sourceInput.value;
  const sessionRecords = collectSessionImageRecords(previous);
  let nextBindings = null;
  try {
    state.project = preparedProject;
    state.timeline = preparedTimeline;
    // 新项目按自己的 assets src key 恢复绑定；旧 Map 与 blob URL 在提交成功前保持原样，供回滚使用。
    nextBindings = buildRestoredImageBindings(preparedProject, sessionRecords);
    state.imageBindings = nextBindings;
    state.imageElements = new Map();
    state.bindingTargetId = null;
    if (!preserveHistory) {
      state.undoStack = [];
      state.redoStack = [];
      state.dirtyEdits = false;
      state.lastEditKey = null;
    }
    const wanted = nodeById(state.selectedId)?.id || preferredNodeId(state.project);
    state.selectedId = wanted;
    const shot = wanted ? shotForNode(wanted) : state.timeline.shots[0];
    state.time = shot ? revealTimeForShot(shot) : 1.4;
    state.currentShotId = shotAt(state.timeline, state.time).id;
    sourceInput.value = state.project.source?.text || "";
    updateSourceCount();
    renderAll();
  } catch (error) {
    try {
      Object.assign(state, previous);
      sourceInput.value = previousSourceText;
      updateSourceCount();
      try {
        const context = canvas.getContext("2d");
        if (typeof context.reset === "function") context.reset();
        else canvas.width = canvas.width;
        renderAll();
      } catch {
        // 回滚重绘若仍失败，也保留旧状态并报告本次打开失败，不让异常逃出事务。
      }
    } finally {
      // 先把 DOM 换回旧 URL；等本轮缩略图的 blob 加载结束（下一个任务）再收回，避免已撤 URL 的 <img> 触发资源加载错误。
      if (nextBindings) {
        const staleUrls = [];
        for (const binding of nextBindings.values()) {
          if (binding?.url) staleUrls.push(binding.url);
        }
        if (staleUrls.length) window.setTimeout(() => { for (const url of staleUrls) URL.revokeObjectURL(url); }, 0);
      }
    }
    toast(`项目打开失败，当前项目未改动：${error?.message || String(error)}`, "error");
    return false;
  }

  const previousImageUrls = [];
  for (const binding of previous.imageBindings.values()) {
    if (binding?.url) previousImageUrls.push(binding.url);
  }
  previous.imageBindings.clear();
  previous.imageElements.clear();
  // 带图包导入需要先把缓存恢复的旧绑定替换成包内图片，可由调用方延迟这一步 decode，避免撤 URL 时报错。
  if (!deferImageDecode) for (const [id, binding] of state.imageBindings) void loadBindingImage(id, binding);
  // 旧缩略图/预览的 DOM 已被新项目替换；延迟一个任务再收回旧 URL，避免仍在加载的 <img> 报资源错误。
  if (previousImageUrls.length) window.setTimeout(() => { for (const url of previousImageUrls) URL.revokeObjectURL(url); }, 0);
  scheduleSave();
  if (validation.warnings.length) {
    toast(`项目已打开，但有提示：${issueList(validation.warnings)}（共 ${validation.warnings.length} 条）`, "warn");
  }
  return true;
}

/* ================================ 左栏 ================================ */

function updateSourceCount() {
  $("#sourceCount").textContent = `${Array.from(sourceInput.value).length} 字符`;
}

function renderSourceStats() {
  const nodes = state.project.nodes;
  const rolls = nodes.filter((n) => n.roll);
  const dialogues = nodes.filter((n) => n.kind === "dialogue").length;
  const warnings = state.project.warnings?.length || 0;
  $("#sourceStats").innerHTML = [
    `<span><strong>${Array.from(state.project.source.text || "").length}</strong> 字符原文</span>`,
    `<span><strong>${nodes.length}</strong> 段内容</span>`,
    `<span><strong>${dialogues}</strong> 段对白</span>`,
    `<span><strong>${rolls.length}</strong> 条骰点</span>`,
    warnings ? `<span class="stat-warn"><strong>${warnings}</strong> 处待核对</span>` : ""
  ].join("");
  $("#evidenceCount").textContent = `${rolls.length} 条`;
}

/* 左栏：本地图片绑定（本次选择在内存里，成功的副本会缓存到本机 IndexedDB；不进项目数据） */

function isImageFile(file) {
  return (file.type || "").startsWith("image/") || /\.(png|jpe?g|gif|webp|bmp|svg|avif|ico|tiff?)$/i.test(file.name || "");
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return "大小未知";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/* ---- W7d 本地图片缓存：IndexedDB 里按 src 的 imageMatchKey 存 File/Blob 快照，不存 objectURL 或 assetId。 ---- */
let imageCacheDbPromise = null;
let imageCacheInitPromise = Promise.resolve();
let imageCacheAvailable = false;
let imageCacheQueue = Promise.resolve();
let activeNgaImageFetchRun = null;

function describeImageCacheError(error) {
  const name = error?.name || "";
  if (name === "QuotaExceededError") return "浏览器本地空间不足";
  if (name === "SecurityError") return "浏览器禁止了本地图片缓存";
  if (name === "InvalidStateError") return "本地图片缓存暂时不可用";
  if (name === "AbortError") return "本地图片缓存事务被中止";
  return error?.message || name || "未知原因";
}

function openImageCacheDb() {
  if (imageCacheDbPromise) return imageCacheDbPromise;
  imageCacheDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("当前浏览器不支持 IndexedDB"));
      return;
    }
    let request;
    try {
      request = indexedDB.open(IMAGE_CACHE_DB_NAME, IMAGE_CACHE_DB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IMAGE_CACHE_STORE)) {
        db.createObjectStore(IMAGE_CACHE_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error("无法打开本地图片缓存"));
    request.onblocked = () => reject(new Error("本地图片缓存被其他页面占用"));
  });
  return imageCacheDbPromise;
}

function imageCacheTransaction(mode, run) {
  return openImageCacheDb().then((db) => new Promise((resolve, reject) => {
    let tx;
    let request;
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    try {
      tx = db.transaction(IMAGE_CACHE_STORE, mode);
      request = run(tx.objectStore(IMAGE_CACHE_STORE));
    } catch (error) {
      fail(error);
      return;
    }
    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve(request?.result);
    };
    tx.onerror = () => fail(tx.error || request?.error || new Error("本地图片缓存事务失败"));
    tx.onabort = () => fail(tx.error || request?.error || new DOMException("本地图片缓存事务被中止", "AbortError"));
  }));
}

function imageCacheGetAllRecords() {
  return imageCacheTransaction("readonly", (store) => store.getAll());
}

function imageCachePutRecord(record) {
  return imageCacheTransaction("readwrite", (store) => store.put(record));
}

function imageCacheDeleteRecord(key) {
  return imageCacheTransaction("readwrite", (store) => store.delete(key));
}

function imageCacheClearRecords() {
  return imageCacheTransaction("readwrite", (store) => store.clear());
}

/** 写入/删除都排在同一条队列里，并等 init 的 getAll 完成后才执行，避免异步乱序。 */
function queueImageCacheOperation(operation) {
  const result = imageCacheQueue.then(async () => {
    await imageCacheInitPromise;
    return operation();
  });
  imageCacheQueue = result.catch(() => {});
  return result;
}

function projectImageEntries(project) {
  const assets = Array.isArray(project?.assets) ? project.assets : [];
  const assetsById = new Map(assets.map((asset) => [asset?.id, asset]));
  const entries = [];
  const seen = new Set();
  for (const node of Array.isArray(project?.nodes) ? project.nodes : []) {
    if (node?.kind !== "image" || !node.assetId || seen.has(node.assetId)) continue;
    seen.add(node.assetId);
    entries.push({ id: node.assetId, key: imageMatchKey(assetsById.get(node.assetId)?.src) });
  }
  return entries;
}

function currentProjectImageKeys() {
  const keys = new Set();
  for (const asset of Array.isArray(state.project?.assets) ? state.project.assets : []) {
    const key = imageMatchKey(asset?.src);
    if (key) keys.add(key);
  }
  return keys;
}

function makeRestoredBinding(record, source, key) {
  const file = record.file;
  return {
    name: record.name || file.name || "本地图片",
    size: file.size ?? record.size ?? 0,
    type: file.type || record.type || "",
    url: URL.createObjectURL(file),
    file,
    key,
    source,
    restored: true,
    cacheNote: source === "session" && record.cacheNote === "not-persisted" ? "not-persisted" : null
  };
}

/** 用 IndexedDB 的内存副本追补当前项目里尚未绑定的 asset；绝不覆盖刚手动选好的绑定。 */
function restoreImageBindingsFromCache() {
  const restored = [];
  for (const { id, key } of projectImageEntries(state.project)) {
    if (state.imageBindings.has(id) || !key) continue;
    const record = state.imageCache.get(key);
    if (!record?.file) continue;
    state.imageBindings.set(id, makeRestoredBinding(record, "cache", key));
    restored.push([id, state.imageBindings.get(id)]);
  }
  return restored;
}

function initImageCache() {
  imageCacheInitPromise = (async () => {
    try {
      const records = await imageCacheGetAllRecords();
      const cache = new Map();
      for (const record of Array.isArray(records) ? records : []) {
        if (record && typeof record.key === "string" && record.file) cache.set(record.key, record);
      }
      state.imageCache = cache;
      imageCacheAvailable = true;
      const restored = restoreImageBindingsFromCache();
      if (restored.length > 0) {
        renderImageBindings();
        renderInspector();
        renderTimeline();
        syncExportImageNotice();
        drawNow();
        // 缓存里取出的 File/Blob 也要重建 blob URL 后走同一个 decode/broken 流程，才能进入画面。
        for (const [id, binding] of restored) void loadBindingImage(id, binding);
      }
    } catch (error) {
      imageCacheAvailable = false;
      toast(`本地图片缓存不可用（${describeImageCacheError(error)}），已降级为仅在本次会话保留图片绑定。`, "warn");
    }
  })();
  return imageCacheInitPromise;
}

function imageBindingKeyForAsset(id) {
  const asset = (Array.isArray(state.project?.assets) ? state.project.assets : []).find((item) => item.id === id);
  return imageMatchKey(asset?.src);
}

function bindImageFile(id, file, deferredRevokes = null) {
  const previous = state.imageBindings.get(id);
  if (previous?.url) {
    // 带图包导入会先由 loadProject 建出缓存恢复 binding（DOM 可能已开始加载它的 blob URL），
    // 此时把旧 URL 的回收交给调用方在替换 DOM 后再做，避免已撤 URL 的加载报错。
    if (deferredRevokes) deferredRevokes.push(previous.url);
    else URL.revokeObjectURL(previous.url);
  }
  state.imageElements.delete(id);
  const key = imageBindingKeyForAsset(id);
  const binding = {
    name: file.name,
    size: file.size,
    type: file.type,
    url: URL.createObjectURL(file),
    file,
    key,
    source: "session",
    cacheNote: null
  };
  state.imageBindings.set(id, binding);
  if (file.size > IMAGE_CACHE_MAX_FILE_BYTES) {
    binding.cacheNote = "not-persisted";
    const kept = key && state.imageCache.has(key) ? "旧的缓存记录仍保留，刷新后会恢复上次成功的图片。" : "";
    toast(`这张图片 ${formatFileSize(file.size)}，超过单图 20 MB 上限，未写入缓存；当前页面仍会保留这次选择。${kept}`, "warn");
  } else if (!key) {
    binding.cacheNote = "not-persisted";
    toast("这张图片没有可用的 src 标识，未写入缓存；当前页面仍会保留这次选择，刷新或重新拆解后需重新选择。", "warn");
  }
  // 返回 decode 的 Promise，供 W7h 在计数前等待既有 decode 流程；其它调用方仍按原方式忽略返回值。
  return loadBindingImage(id, binding);
}

async function loadBindingImage(id, binding) {
  const img = new Image();
  img.src = binding.url;
  try {
    await img.decode();
  } catch {
    if (state.imageBindings.get(id) === binding) {
      binding.broken = true;
      state.imageElements.delete(id);
      toast("这张图片无法显示，请换一张", "warn");
      renderImageBindings();
      renderInspector();
      renderTimeline();
      syncExportImageNotice();
      drawNow();
    }
    return;
  }
  if (state.imageBindings.get(id) !== binding) return;
  state.imageElements.set(id, img);
  drawNow();
  if (binding.source === "session" && binding.cacheNote !== "not-persisted" &&
      (!binding.restored || state.imageCache.get(binding.key)?.file !== binding.file)) void persistBindingImage(id, binding);
}

function refreshImageBindingViews(id) {
  renderImageBindings();
  const selected = state.selectedId ? nodeById(state.selectedId) : null;
  if (selected?.kind === "image" && selected.assetId === id) renderInspector();
  renderTimeline();
  syncExportImageNotice();
}

/** 只有新图 decode 成功且仍是最后选择时才落库；失败只标「未写入缓存」，绝不删除旧记录。 */
function persistBindingImage(id, binding) {
  return queueImageCacheOperation(async () => {
    if (state.imageBindings.get(id) !== binding || binding.broken || binding.source !== "session") return;
    if (binding.cacheNote === "not-persisted") return;
    const key = binding.key || imageBindingKeyForAsset(id);
    if (!key || binding.file.size > IMAGE_CACHE_MAX_FILE_BYTES) {
      binding.cacheNote = "not-persisted";
      if (state.imageBindings.get(id) === binding) refreshImageBindingViews(id);
      return;
    }
    if (!imageCacheAvailable) {
      binding.cacheNote = "not-persisted";
      if (state.imageBindings.get(id) === binding) refreshImageBindingViews(id);
      return;
    }
    const projectKeys = currentProjectImageKeys();
    let total = 0;
    for (const projectKey of projectKeys) {
      if (projectKey === key) total += binding.file.size;
      else {
        const record = state.imageCache.get(projectKey);
        if (record?.file) total += Number(record.file.size) || 0;
      }
    }
    if (!projectKeys.has(key)) total += binding.file.size;
    if (total > IMAGE_CACHE_MAX_PROJECT_BYTES) {
      binding.cacheNote = "not-persisted";
      toast("当前项目的图片缓存总量将超过 300 MB 上限，未写入缓存；当前页面仍会保留这次选择。可点“清除本地图片缓存”后重试。", "warn");
      if (state.imageBindings.get(id) === binding) refreshImageBindingViews(id);
      return;
    }
    const record = { key, file: binding.file, name: binding.name, type: binding.type, size: binding.size, savedAt: Date.now() };
    try {
      await imageCachePutRecord(record);
    } catch (error) {
      if (state.imageBindings.get(id) === binding) {
        binding.cacheNote = "not-persisted";
        refreshImageBindingViews(id);
      }
      toast(`本地图片缓存写入失败（${describeImageCacheError(error)}）。当前选择仅在本次会话可用，未写入缓存；可点“清除本地图片缓存”清理旧缓存后重试。`, "warn");
      return;
    }
    state.imageCache.set(key, record);
    if (state.imageBindings.get(id) === binding) {
      binding.cacheNote = null;
      binding.persisted = true;
    }
  }).catch((error) => {
    // 兜底：任何意外异常都不能变成 pageerror；当前会话仍可用。
    if (state.imageBindings.get(id) === binding) {
      binding.cacheNote = "not-persisted";
      refreshImageBindingViews(id);
    }
    toast(`本地图片缓存写入失败（${describeImageCacheError(error)}）。当前选择仅在本次会话可用，未写入缓存；可点“清除本地图片缓存”清理旧缓存后重试。`, "warn");
  });
}

async function clearLocalImageCache() {
  if (!window.confirm("清除本地图片缓存？\n\n会清空这台浏览器里缓存的全部图片副本，并取消当前项目的图片绑定；项目 JSON、原文与 localStorage 中的项目不受影响。此操作不能撤销。")) return;
  if (activeNgaImageFetchRun) cancelNgaImageFetch();
  let clearError = null;
  try {
    await queueImageCacheOperation(async () => {
      if (imageCacheAvailable) await imageCacheClearRecords();
    });
  } catch (error) {
    clearError = error;
  }
  for (const binding of state.imageBindings.values()) {
    if (binding?.url) URL.revokeObjectURL(binding.url);
  }
  state.imageBindings.clear();
  state.imageElements.clear();
  state.imageCache.clear();
  if (!activeNgaImageFetchRun) resetNgaImageFetchSummary();
  renderImageBindings();
  renderInspector();
  renderTimeline();
  syncExportImageNotice();
  drawNow();
  if (clearError) {
    toast(`本地图片缓存清除失败（${describeImageCacheError(clearError)}）。当前页面已取消绑定，但浏览器里的旧缓存可能仍在；请稍后重试。`, "error");
  } else {
    toast("本地图片缓存已清除：当前项目的图片绑定已取消，刷新后不会恢复。", "success");
  }
}

function imageBindingStatus(binding) {
  if (!binding) return "未绑定";
  if (binding.broken) return `无法显示 · ${esc(binding.name)}（请换一张）`;
  const source = binding.source === "cache" ? "来自上次缓存" : "本次选择";
  const cache = binding.cacheNote === "not-persisted" ? " · 未写入缓存" : "";
  return `已绑定 · ${esc(binding.name)} · ${source}${cache}`;
}

function renderImageBindings() {
  const panel = $("#imageBindPanel");
  const list = $("#imageBindList");
  const images = state.project.nodes.filter((node) => node.kind === "image");
  panel.hidden = images.length === 0;
  updateNgaImageFetchUi();
  if (images.length === 0) {
    list.innerHTML = "";
    $("#imageBindCount").textContent = "已绑定 0 / 0";
    return;
  }
  const selected = state.selectedId ? nodeById(state.selectedId) : null;
  let bound = 0;
  list.innerHTML = images.map((node) => {
    const id = node.assetId;
    const binding = state.imageBindings.get(id);
    const broken = !!binding?.broken;
    const usable = !!binding && !broken;
    if (usable) bound += 1;
    const active = selected?.kind === "image" && selected.id === node.id;
    const thumb = usable
      ? `<img class="image-bind-thumb" src="${esc(binding.url)}" alt="${esc(binding.name)}" />`
      : `<span class="image-bind-thumb image-bind-placeholder" aria-hidden="true">${esc(id)}</span>`;
    const status = imageBindingStatus(binding);
    return `<div class="image-bind-row${active ? " is-active" : ""}${broken ? " is-broken" : ""}">
      <button type="button" class="image-bind-item" data-action="select-image" data-asset-id="${esc(id)}" data-node-id="${esc(node.id)}" title="跳到这个图片分镜">
        ${thumb}
        <span class="image-bind-copy"><strong>图片 {{${esc(id)}}}</strong><span class="image-bind-state">${status}</span></span>
      </button>
      <div class="image-bind-actions">
        <button type="button" class="image-bind-button" data-action="bind-image" data-asset-id="${esc(id)}">${binding ? "换一张" : "选择这张图"}</button>
        ${binding ? `<button type="button" class="image-bind-button" data-action="unbind-image" data-asset-id="${esc(id)}">清除</button>` : ""}
      </div>
    </div>`;
  }).join("");
  $("#imageBindCount").textContent = `已绑定 ${bound} / ${images.length}`;
}

function handleImageFolderChange(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = "";
  const images = files.filter(isImageFile);
  if (images.length === 0) {
    toast("所选文件夹里没有可用的图片文件（支持 image/* 与常见图片扩展名）。", "warn");
    return;
  }
  const { matched, ambiguous, unmatched } = matchImageNames(state.project.assets, images.map((file) => file.name));
  let bound = 0;
  for (const item of matched) {
    const file = images.find((candidate) => candidate.name === item.name);
    if (!file) continue;
    bindImageFile(item.id, file);
    bound += 1;
  }
  if (bound > 0) resetNgaImageFetchSummary();
  renderImageBindings();
  renderInspector();
  renderTimeline();
  const manual = ambiguous.length + unmatched.length;
  const ambiguousNote = ambiguous.length ? `（其中 ${ambiguous.length} 张文件名有歧义）` : "";
  if (bound === 0) {
    toast(`已自动绑定 0 张；${manual} 张可手动选择${ambiguousNote}。可点图片条目的“选择这张图”。`, "warn");
  } else if (manual > 0) {
    toast(`已自动绑定 ${bound} 张；另有 ${manual} 张可手动选择${ambiguousNote}。`, "info");
  } else {
    toast(`已自动绑定 ${bound} 张图片。`, "success");
  }
}

function handleImageManualChange(event) {
  const file = event.target.files?.[0] || null;
  event.target.value = "";
  const id = state.bindingTargetId;
  state.bindingTargetId = null;
  if (!file) return;
  if (!id || !state.project.nodes.some((node) => node.kind === "image" && node.assetId === id)) {
    toast("图片条目已经改变，请重新点“选择这张图”或“换一张”。", "warn");
    return;
  }
  if (!isImageFile(file)) {
    toast(`“${file.name}”不是图片文件，未绑定。`, "warn");
    return;
  }
  resetNgaImageFetchSummary();
  bindImageFile(id, file);
  renderImageBindings();
  renderInspector();
  renderTimeline();
  toast(`已为图片 {{${id}}} 绑定 ${file.name}。`, "success");
}

/* ===================== W7h 正文图片拉取：只有点击「拉取正文图片」才会联网 ===================== */

function allowedNgaImageUrl(src) {
  if (typeof src !== "string" || !src) return null;
  let url;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.hostname !== NGA_IMAGE_HOST || url.username || url.password || url.port) return null;
  return url;
}

/** 可拉取候选：asset.src 是严格 img.nga.cn，并且该 assetId 确有 image 节点（孤儿 asset 不算）。 */
function collectNgaImageTargets(project = state.project) {
  const assetsById = new Map((Array.isArray(project?.assets) ? project.assets : []).map((asset) => [asset?.id, asset]));
  const nodes = [];
  for (const node of Array.isArray(project?.nodes) ? project.nodes : []) {
    if (node?.kind !== "image" || !node.assetId) continue;
    const asset = assetsById.get(node.assetId);
    const url = allowedNgaImageUrl(asset?.src);
    if (!url) continue;
    nodes.push({ nodeId: node.id, assetId: node.assetId, href: url.href });
  }
  return { nodes, urls: new Set(nodes.map((item) => item.href)) };
}

function countNgaBoundNodes(run) {
  let bound = 0;
  for (const item of run.candidates) {
    const binding = state.imageBindings.get(item.assetId);
    if (binding && !binding.broken) bound += 1;
  }
  return bound;
}

function ngaImageFileName(href) {
  let name = "";
  try {
    name = new URL(href).pathname.split("/").pop() || "";
  } catch {
    name = "";
  }
  try {
    name = decodeURIComponent(name);
  } catch {
    // 保留未解码的尾段作文件名。
  }
  name = name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "_").trim() || "正文图片";
  return Array.from(name).slice(0, NGA_IMAGE_NAME_MAX_LENGTH).join("");
}

function setNgaImageFetchStatus(text, run = null) {
  if (run && activeNgaImageFetchRun !== run) return;
  if (run && state.project !== run.project) return;
  state.ngaImageFetchStatus = text;
  state.ngaImageFetchStatusProject = state.project;
  const statusEl = $("#ngaImageFetchStatus");
  if (statusEl) statusEl.textContent = text;
}

function resetNgaImageFetchSummary() {
  if (activeNgaImageFetchRun || state.ngaImageFetchBusy) return;
  state.ngaImageFetchStatus = "";
  state.ngaImageFetchStatusProject = state.project;
  state.ngaImageFetchSummaryShown = false;
}

function updateNgaImageFetchUi() {
  const button = $("#ngaImageFetchButton");
  if (!button) return;
  const cancelButton = $("#ngaImageCancelButton");
  const statusEl = $("#ngaImageFetchStatus");
  const targets = collectNgaImageTargets();
  const totalNodes = targets.nodes.length;
  const totalUrls = targets.urls.size;
  if (statusEl && state.ngaImageFetchStatusProject !== state.project) {
    state.ngaImageFetchStatus = "";
    state.ngaImageFetchStatusProject = state.project;
    state.ngaImageFetchSummaryShown = false;
  }
  button.hidden = totalNodes === 0;
  button.disabled = totalNodes === 0 || state.ngaImageFetchBusy;
  button.setAttribute("aria-busy", state.ngaImageFetchBusy ? "true" : "false");
  if (cancelButton) {
    cancelButton.hidden = !state.ngaImageFetchBusy;
    cancelButton.disabled = !state.ngaImageFetchBusy;
  }
  if(!statusEl) return;
  if (!state.ngaImageFetchBusy && !state.ngaImageFetchSummaryShown) {
    if (totalNodes === 0) {
      state.ngaImageFetchStatus = "";
    } else {
      let bound = 0;
      for (const item of targets.nodes) {
        const binding = state.imageBindings.get(item.assetId);
        if (binding && !binding.broken) bound += 1;
      }
      state.ngaImageFetchStatus = bound === totalNodes
        ? `全部已有本地图片，无需拉取（跳过 ${totalNodes} 张已有绑定）`
        : `共 ${totalNodes} 张正文图（${totalUrls} 个不同地址）；点击「拉取正文图片」后才会联网。`;
    }
    state.ngaImageFetchStatusProject = state.project;
  }
  statusEl.textContent = state.ngaImageFetchStatus;
}

/** 只接受完整成功的响应：200 + image/* + blob() 完整读完 + 有 Content-Length 时字节数严格相等。 */
async function fetchNgaImageComplete(href, signal) {
  let response;
  try {
    response = await fetch(`/api/nga-image?url=${encodeURIComponent(href)}`, {
      method: "GET",
      signal,
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer"
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("无法连接本地图片代理（请确认本地服务仍在运行），未绑定，可重试。");
  }
  if (response.status !== 200) {
    let message = `图片代理返回 HTTP ${response.status}，未取得图片，请稍后重试。`;
    try {
      const data = await response.json();
      if (data && typeof data.error === "string" && data.error) message = data.error;
    } catch (error) {
      if (signal.aborted) throw error;
    }
    throw new Error(message);
  }
  const contentType = response.headers.get("content-type") || "";
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  if (!/^image\/[a-z0-9!#$&^_.+-]+$/i.test(mediaType)) {
    try { await response.body?.cancel(); } catch {}
    throw new Error(`图片代理返回的不是图片（${mediaType || "缺少类型"}），未绑定。`);
  }
  const lengthHeader = response.headers.get("content-length");
  let expectedLength = null;
  if (lengthHeader !== null) {
    const trimmed = lengthHeader.trim();
    if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(Number(trimmed))) {
      throw new Error("图片响应的 Content-Length 无效，未绑定，可重试。");
    }
    expectedLength = Number(trimmed);
  }
  let blob;
  try {
    blob = await response.blob();
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("图片读取中断或未完成（连接中断/数据不完整），未绑定，可重试。");
  }
  if (expectedLength !== null && blob.size !== expectedLength) {
    throw new Error(`图片读取不完整：收到 ${blob.size} 字节，长度为 ${expectedLength} 字节，不一致，未绑定，可重试。`);
  }
  if (blob.size > IMAGE_CACHE_MAX_FILE_BYTES) throw new Error("图片超过 20 MB 上限，未绑定。");
  if (blob.size === 0) throw new Error("图片代理返回了空响应，未绑定，可重试。");
  return { blob, mediaType };
}

async function processNgaImageGroup(run, group) {
  if (run.cancelled || state.project !== run.project) return { status: "cancelled" };
  let downloaded;
  try {
    downloaded = await fetchNgaImageComplete(group.href, run.controller.signal);
  } catch (error) {
    if (run.cancelled || run.controller.signal.aborted || state.project !== run.project) return { status: "cancelled" };
    return { status: "failed", reason: error?.message || "拉取图片失败，请稍后重试。", affectedNodes: group.nodes.length };
  }
  if (run.cancelled || state.project !== run.project) return { status: "cancelled" };
  let file;
  try {
    file = new File([downloaded.blob], ngaImageFileName(group.href), { type: downloaded.mediaType });
  } catch {
    return { status: "failed", reason: "无法生成图片文件，未绑定，可重试。", affectedNodes: group.nodes.length };
  }
  const key = imageMatchKey(group.href);
  // 实现期裁定：同 key 混合组的新 File 只在本会话绑定，绝不覆盖被跳过绑定的旧 IDB 记录。
  // 保护不依赖旧记录当前是否已加载/是否存在：只要同 key 有被跳过的 nonbroken 绑定，就不写缓存。
  const preserveCacheRecord = !!(key && run.protectedCacheKeys.has(key));
  const pending = [];
  let bindError = null;
  for (const assetId of group.assetIds) {
    if (run.cancelled || state.project !== run.project) break;
    const current = state.imageBindings.get(assetId);
    if (current && !current.broken) {
      // 拉取途中被用户手动绑成有效图的 asset 也不覆盖。
      for (const item of group.nodes) {
        if (item.assetId === assetId) run.skippedNodeIds.add(item.nodeId);
      }
      continue;
    }
    try {
      const decodePromise = bindImageFile(assetId, file);
      const created = state.imageBindings.get(assetId);
      if (created && preserveCacheRecord) {
        // 在 img.decode() 完成、persistBindingImage 运行以前就标成不持久化。
        created.cacheNote = "not-persisted";
      }
      pending.push({ assetId, promise: Promise.resolve(decodePromise) });
    } catch (error) {
      bindError = error;
      break;
    }
  }
  const settled = await Promise.allSettled(pending.map((item) => item.promise));
  if (state.project !== run.project) return { status: "cancelled" };
  const failedAssets = pending
    .filter(({ assetId }) => {
      const binding = state.imageBindings.get(assetId);
      return !binding || binding.broken;
    })
    .map((item) => item.assetId);
  const affectedNodes = group.nodes.filter((item) => failedAssets.includes(item.assetId)).length;
  if (!bindError && affectedNodes === 0 && settled.every((item) => item.status === "fulfilled")) return { status: "success" };
  if (run.cancelled) return affectedNodes === 0 && !bindError ? { status: "success" } : { status: "cancelled" };
  if (bindError) {
    return {
      status: "failed",
      reason: `图片已下载，但绑定失败（${bindError?.message || "未知原因"}），可重试。`,
      affectedNodes: affectedNodes || group.nodes.length
    };
  }
  return {
    status: "failed",
    reason: affectedNodes > 0
      ? "图片已下载，但无法解码或绑定，未写入缓存，可重试。"
      : "图片已下载，但绑定过程出现异常，未写入缓存，可重试。",
    affectedNodes: affectedNodes || group.nodes.length
  };
}

function updateNgaImageFetchProgress(run) {
  if (activeNgaImageFetchRun !== run || state.project !== run.project) return;
  const parts = [`正在拉取正文图片：已绑定 ${countNgaBoundNodes(run)}/${run.totalNodes} 张（已请求 ${run.requestedUrls}/${run.totalUrls} 个地址）`];
  if (run.skippedNodeIds.size > 0) parts.push(`跳过 ${run.skippedNodeIds.size} 张已有绑定`);
  const failures = [...run.failures.values()];
  if (failures.length > 0) {
    const affected = failures.reduce((sum, item) => sum + item.affectedNodes, 0);
    parts.push(`${failures.length} 个地址拉取失败，影响 ${affected} 张图`);
  }
  setNgaImageFetchStatus(parts.join(" · "), run);
}

function describeNgaImageFetchResult(run) {
  const failures = [...run.failures.values()];
  const affected = failures.reduce((sum, item) => sum + item.affectedNodes, 0);
  const parts = [`${run.cancelled ? "已取消" : "已完成"}：已绑定 ${countNgaBoundNodes(run)}/${run.totalNodes} 张`];
  if (run.skippedNodeIds.size > 0) parts.push(`跳过 ${run.skippedNodeIds.size} 张已有绑定`);
  if (failures.length > 0) parts.push(`${failures.length} 个地址拉取失败，影响 ${affected} 张图`);
  if (run.cancelled) {
    const unfinished = Math.max(0, run.totalUrls - run.succeededUrls - failures.length);
    parts.push(`已成功 ${run.succeededUrls} 个地址，未完成 ${unfinished} 个地址`);
  }
  if (run.skippedNodeIds.size === run.totalNodes && run.totalNodes > 0) parts.push("全部已有本地图片，无需拉取");
  let text = parts.join(" · ");
  if (run.fatalError) text += `\n异常：${run.fatalError}`;
  failures.forEach((item, index) => {
    text += `\n失败 ${index + 1}：${item.label}（影响 ${item.affectedNodes} 张）：${item.reason}`;
  });
  return text;
}

function cancelNgaImageFetch() {
  const run = activeNgaImageFetchRun;
  if (!run || run.cancelled) return;
  run.cancelled = true;
  try { run.controller.abort(); } catch {}
  const cancelButton = $("#ngaImageCancelButton");
  if (cancelButton) cancelButton.disabled = true;
  setNgaImageFetchStatus(`正在取消… 已绑定 ${countNgaBoundNodes(run)}/${run.totalNodes} 张`, run);
}

async function startNgaImageFetch() {
  if (activeNgaImageFetchRun) return;
  const project = state.project;
  const targets = collectNgaImageTargets(project);
  if (targets.nodes.length === 0) return;
  const run = {
    project,
    candidates: targets.nodes,
    totalNodes: targets.nodes.length,
    totalUrls: 0,
    groupsByHref: new Map(),
    skippedNodeIds: new Set(),
    initiallySkippedAssetIds: new Set(),
    protectedCacheKeys: new Set(),
    controller: new AbortController(),
    cancelled: false,
    requestedUrls: 0,
    succeededUrls: 0,
    failures: new Map(),
    fatalError: null
  };
  for (const item of run.candidates) {
    const binding = state.imageBindings.get(item.assetId);
    if (binding && !binding.broken) {
      run.skippedNodeIds.add(item.nodeId);
      run.initiallySkippedAssetIds.add(item.assetId);
      continue;
    }
    let group = run.groupsByHref.get(item.href);
    if (!group) {
      group = { href: item.href, label: ngaImageFileName(item.href), nodes: [], assetIds: [] };
      run.groupsByHref.set(item.href, group);
    }
    group.nodes.push(item);
    if (!group.assetIds.includes(item.assetId)) group.assetIds.push(item.assetId);
  }
  for (const item of run.candidates) {
    if (!run.initiallySkippedAssetIds.has(item.assetId)) continue;
    const binding = state.imageBindings.get(item.assetId);
    if (!binding || binding.broken) continue;
    const key = binding.key || imageBindingKeyForAsset(item.assetId);
    if (key) run.protectedCacheKeys.add(key);
  }
  const groups = [...run.groupsByHref.values()];
  run.totalUrls = groups.length;
  if (groups.length === 0) {
    state.ngaImageFetchSummaryShown = true;
    setNgaImageFetchStatus(`已绑定 ${run.totalNodes}/${run.totalNodes} 张 · 跳过 ${run.totalNodes} 张已有绑定 · 全部已有本地图片，无需拉取。`);
    return;
  }
  activeNgaImageFetchRun = run;
  state.ngaImageFetchBusy = true;
  state.ngaImageFetchStatusProject = project;
  state.ngaImageFetchSummaryShown = false;
  const skipText = run.skippedNodeIds.size > 0 ? ` · 跳过 ${run.skippedNodeIds.size} 张已有绑定` : "";
  setNgaImageFetchStatus(`正在拉取正文图片：已绑定 ${countNgaBoundNodes(run)}/${run.totalNodes} 张（已请求 0/${run.totalUrls} 个地址）${skipText}`, run);
  try {
    renderImageBindings();
    const queue = groups.slice();
    const worker = async () => {
      while (!run.cancelled) {
        const group = queue.shift();
        if (!group) return;
        run.requestedUrls += 1;
        updateNgaImageFetchProgress(run);
        let result;
        try {
          result = await processNgaImageGroup(run, group);
        } catch (error) {
          result = {
            status: run.cancelled ? "cancelled" : "failed",
            reason: `处理图片时出现异常（${error?.message || "未知原因"}），未绑定，可重试。`,
            affectedNodes: group.nodes.length
          };
        }
        if (result.status === "cancelled") return;
        if (run.cancelled && result.status !== "success") return;
        if (result.status === "success") run.succeededUrls += 1;
        else run.failures.set(group.href, { label: group.label, reason: result.reason, affectedNodes: result.affectedNodes });
        if (state.project !== run.project) return;
        if (!run.cancelled) updateNgaImageFetchProgress(run);
        renderImageBindings();
      }
    };
    await Promise.all(Array.from({ length: NGA_IMAGE_FETCH_CONCURRENCY }, () => worker()));
  } catch (error) {
    run.fatalError = error?.message || "未知错误";
  } finally {
    if (activeNgaImageFetchRun === run) {
      activeNgaImageFetchRun = null;
      state.ngaImageFetchBusy = false;
      if (state.project === run.project) {
        state.ngaImageFetchSummaryShown = true;
        setNgaImageFetchStatus(describeNgaImageFetchResult(run));
        renderImageBindings();
        renderInspector();
        renderTimeline();
        syncExportImageNotice();
        drawNow();
      } else {
        state.ngaImageFetchStatus = "";
        state.ngaImageFetchStatusProject = state.project;
        state.ngaImageFetchSummaryShown = false;
        renderImageBindings();
      }
    }
  }
}

/* ===================== W8 NGA 链接导入（CDP 专用 Chrome，仅楼主，单页/≤20 页） ===================== */
// 抓取/解析/合并/validate 都只生成候选；全部成功且校验后，才 askDiscardEdits → loadProject。

class NgaLinkCancelledError extends Error {
  constructor(message = "已取消链接导入；当前项目未改动。") {
    super(message);
    this.name = "NgaLinkCancelledError";
  }
}

let activeNgaLinkRun = null;
let ngaLinkDialogOpener = null;

function setNgaLinkProgress(message, { error = false, success = false } = {}) {
  const progress = $("#linkImportProgress");
  if (!progress) return;
  progress.textContent = message;
  progress.classList.toggle("is-error", error === true);
  progress.classList.toggle("is-success", success === true);
}

function setNgaLinkBrowserStatus(message, { error = false } = {}) {
  const status = $("#ngaBrowserStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("is-error", error === true);
}

function setNgaLinkBusy(busy) {
  const submit = $("#linkImportSubmitButton");
  if (!submit) return;
  submit.disabled = busy === true;
  submit.setAttribute("aria-busy", busy === true ? "true" : "false");
  for (const id of ["#linkImportUrl", "#linkImportStartPage", "#linkImportEndPage", "#ngaBrowserOpenButton", "#ngaBrowserClearButton"]) {
    const el = $(id);
    if (el) el.disabled = busy === true;
  }
  const cancel = $("#linkImportCancelButton");
  if (cancel) {
    cancel.disabled = false;
    cancel.title = busy === true ? "取消正在进行的链接导入；当前项目不会改变" : "关闭链接导入窗口";
  }
}

function updateNgaLinkAuthorHint() {
  const hint = $("#linkImportAuthorHint");
  if (!hint) return;
  const parsed = parseNgaLink($("#linkImportUrl")?.value || "");
  const authorMode = parsed.ok && parsed.authorId !== null;
  hint.textContent = authorMode
    ? "此链接带 authorid：将按作者页导入。楼层编号只代表作者页序（作者页重新编号，如 0–19、20–39），不是原帖楼号；不要把它当作原帖楼层。"
    : "普通链接按原帖楼层号导入。带 authorid 的链接会按作者页导入：楼层编号只代表作者页里的重新编号（作者页序），不是原帖楼号。";
  hint.classList.toggle("is-author-mode", authorMode);
}

function prefillNgaLinkPageFields() {
  const parsed = parseNgaLink($("#linkImportUrl")?.value || "");
  if (!parsed.ok || parsed.page === null) return;
  for (const id of ["#linkImportStartPage", "#linkImportEndPage"]) {
    const field = $(id);
    if (!field) continue;
    if (!field.value.trim() || field.dataset.autofilled === "1") {
      field.value = String(parsed.page);
      field.dataset.autofilled = "1";
    }
  }
}

function handleNgaLinkUrlChanged() {
  prefillNgaLinkPageFields();
  updateNgaLinkAuthorHint();
}

function openNgaLinkDialog() {
  const dialog = $("#linkImportDialog");
  if (!dialog || !dialog.hidden) return;
  ngaLinkDialogOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!activeNgaLinkRun) setNgaLinkProgress("填写链接与起止页后开始导入；当前项目在导入成功前不会改变。");
  updateNgaLinkAuthorHint();
  dialog.hidden = false;
  $("#linkImportUrl")?.focus();
}

function closeNgaLinkDialog({ cancelRunning = true } = {}) {
  const dialog = $("#linkImportDialog");
  if (!dialog || dialog.hidden) return;
  if (cancelRunning && activeNgaLinkRun) cancelNgaLinkRun();
  dialog.hidden = true;
  if (ngaLinkDialogOpener?.isConnected) {
    try { ngaLinkDialogOpener.focus(); } catch {}
  }
  ngaLinkDialogOpener = null;
}

function sendNgaLinkCancel(jobId) {
  if (!jobId) return Promise.resolve();
  try {
    return fetch("/api/nga-link/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId }),
      credentials: "same-origin",
      cache: "no-store"
    }).then(() => undefined, () => undefined);
  } catch {
    return Promise.resolve();
  }
}

function cancelNgaLinkRun() {
  const run = activeNgaLinkRun;
  if (!run) return false;
  if (run.cancelled) return true;
  run.cancelled = true;
  try { run.controller.abort(); } catch {}
  if (run.jobId) void sendNgaLinkCancel(run.jobId);
  setNgaLinkProgress("已取消链接导入；当前项目未改动。");
  return true;
}

async function ngaLinkPostJson(route, payload, { signal } = {}) {
  let response;
  try {
    response = await fetch(`/api/nga-link/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload ?? {}),
      credentials: "same-origin",
      cache: "no-store",
      signal
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new Error("无法连接本地服务（请确认通过 node src/server.mjs 启动页面），当前项目未改动。");
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || !data || data.ok !== true) {
    const message = data && typeof data.error === "string" && data.error
      ? data.error
      : `本地服务返回 HTTP ${response.status}，链接导入未完成。`;
    const error = new Error(message);
    error.status = response.status;
    error.cancelled = data?.cancelled === true;
    throw error;
  }
  return data;
}

async function ngaLinkRequestNext(run) {
  if (run.cancelled) throw new NgaLinkCancelledError();
  let data;
  try {
    data = await ngaLinkPostJson("next", { jobId: run.jobId }, { signal: run.controller.signal });
  } catch (error) {
    if (run.cancelled || error?.name === "AbortError" || error?.cancelled) throw new NgaLinkCancelledError();
    throw error;
  }
  if (run.cancelled) throw new NgaLinkCancelledError();
  if (data.kind !== "confirm" && data.kind !== "body") throw new Error("本地服务返回了无法识别的页面结果。");
  return data;
}

function readNgaLinkPageField(raw) {
  const text = String(raw ?? "").trim();
  if (!/^[1-9]\d*$/.test(text)) return Number.NaN;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : Number.NaN;
}

function deriveNgaLinkFallbackTitle(doc) {
  const docTitle = String(doc?.title || "").trim();
  if (docTitle.endsWith(" NGA玩家社区")) {
    const stripped = docTitle.slice(0, -" NGA玩家社区".length).trim();
    if (stripped) return stripped;
  }
  return docTitle || null;
}

function buildNgaLinkCandidate(linear, style, fallbackTitle) {
  let project;
  try {
    project = parseSource(linear.text, { style, fallbackTitle: fallbackTitle || state.project.title || "未命名安科" });
  } catch (error) {
    return { error: `拆解链接正文时遇到问题：${error?.message || "未知错误"}` };
  }
  if (!Array.isArray(project.nodes) || project.nodes.length === 0) {
    return { error: "没有拆出可上屏的段落。请检查这个链接页面是否包含楼主正文。" };
  }
  const sourceAssets = new Map((linear.assets || []).map((asset) => [asset.id, asset]));
  project.assets = project.nodes.filter((node) => node.kind === "image").map((node) => {
    const asset = sourceAssets.get(node.assetId);
    return {
      id: node.assetId,
      src: asset?.src ?? "",
      alt: asset?.alt ?? "",
      width: asset?.width ?? null,
      height: asset?.height ?? null
    };
  });
  return { project };
}

async function runNgaLinkImport(link, range) {
  const run = {
    jobId: null,
    cancelled: false,
    succeeded: false,
    controller: new AbortController(),
    totalPages: range.totalPages,
    expectedUid: null,
    extractions: [],
    blocks: [],
    floors: [],
    imageCount: 0,
    pagesDone: 0,
    skippedCount: 0,
    collapsedCount: 0
  };
  activeNgaLinkRun = run;
  setNgaLinkBusy(true);
  setNgaLinkProgress(`正在连接骰幕专用登录浏览器并确认楼主 UID（普通第 1 页）…… 已抓取 0/${run.totalPages} 页 · 已筛出楼主 0 楼 · 图片累计 0/${NGA_LINK_MAX_IMAGES}`);
  try {
    const started = await ngaLinkPostJson("start", {
      url: $("#linkImportUrl").value.trim(),
      startPage: range.startPage,
      endPage: range.endPage
    });
    if (run.cancelled) {
      void sendNgaLinkCancel(started?.jobId);
      throw new NgaLinkCancelledError();
    }
    if (!started.jobId) throw new Error("本地服务没有返回链接导入任务编号。");
    run.jobId = started.jobId;

    // 无论普通还是 authorid 链接：先取普通第 1 页，用 #0 的 UID 确认楼主。
    const confirmation = await ngaLinkRequestNext(run);
    if (confirmation.kind !== "confirm") throw new Error("本地服务没有先返回普通第 1 页的楼主确认结果。");
    let confirmDoc;
    try {
      confirmDoc = new DOMParser().parseFromString(confirmation.html || "", "text/html");
    } catch {
      throw new Error("未登录或登录失效，请打开专用登录浏览器登录后重试（普通第 1 页无法解析）。");
    }
    if (!confirmDoc.querySelector(".postbox")) {
      throw new Error("未登录或登录失效，请打开专用登录浏览器登录后重试（普通第 1 页没有可读帖子）。");
    }
    const probe = extractBlocks(confirmDoc);
    if (probe.error || !probe.mainUid) {
      throw new Error("未登录或登录失效，请打开专用登录浏览器登录后重试（普通第 1 页未找到可确认的主楼 #0）。");
    }
    run.expectedUid = String(probe.mainUid);
    if (link.authorId !== null && link.authorId !== undefined && String(link.authorId) !== run.expectedUid) {
      throw new Error(`链接里的 authorid（${link.authorId}）不是本帖主楼 UID（${run.expectedUid}），这不是本帖楼主，已拒绝导入。`);
    }
    const fallbackTitle = deriveNgaLinkFallbackTitle(confirmDoc);

    for (let page = range.startPage; page <= range.endPage; page += 1) {
      if (run.cancelled) throw new NgaLinkCancelledError();
      let doc;
      if (link.authorId === null && page === 1) {
        // 普通模式且范围含第 1 页：复用刚拿到的普通第 1 页，不再发一次请求。
        doc = confirmDoc;
      } else {
        setNgaLinkProgress(`正在抓取第 ${page - range.startPage + 1}/${range.totalPages} 页…… 已抓取 ${run.pagesDone}/${run.totalPages} 页 · 已筛出楼主 ${run.floors.length} 楼 · 图片累计 ${run.imageCount}/${NGA_LINK_MAX_IMAGES}`);
        const next = await ngaLinkRequestNext(run);
        if (next.kind !== "body" || next.page !== page) {
          throw new Error(`本地服务返回的页码与计划不一致（期望第 ${page} 页），已停止导入。`);
        }
        doc = new DOMParser().parseFromString(next.html || "", "text/html");
      }
      if (run.cancelled) throw new NgaLinkCancelledError();
      if (!doc.querySelector(".postbox")) {
        throw new Error("该页无法读取（页码可能错误），或登录已失效；请打开专用登录浏览器确认登录后重试。");
      }
      const extraction = extractBlocks(doc, { expectedUid: run.expectedUid, imageStart: run.imageCount });
      if (extraction.error) throw new Error(extraction.error);
      if (extraction.site !== "nga") throw new Error("该页无法读取（不是 NGA 帖子页，页码可能错误）。");
      const pageImages = countNgaImageBlocks(extraction.blocks);
      if (run.imageCount + pageImages > NGA_LINK_MAX_IMAGES) {
        // 抓取阶段逐页累加：立即停止后续导航，绝不截断到 999，也不先抓完再报。
        throw new Error(NGA_LINK_IMAGE_LIMIT_MESSAGE);
      }
      const merged = mergeNgaExtractions([...run.extractions, extraction]);
      if (merged.error) throw new Error(merged.error);
      run.extractions.push(extraction);
      run.blocks = merged.blocks;
      run.floors = merged.floors;
      run.imageCount += pageImages;
      run.pagesDone += 1;
      run.skippedCount += Array.isArray(extraction.skipped) ? extraction.skipped.length : 0;
      run.collapsedCount += Number.isInteger(extraction.collapsedContentCount) ? extraction.collapsedContentCount : 0;
      setNgaLinkProgress(`正在导入：第 ${run.pagesDone}/${run.totalPages} 页已完成 · 已抓取 ${run.pagesDone}/${run.totalPages} 页 · 已筛出楼主 ${run.floors.length} 楼 · 图片累计 ${run.imageCount}/${NGA_LINK_MAX_IMAGES}`);
    }
    if (run.cancelled) throw new NgaLinkCancelledError();

    // 全部页成功后才合并 → linearize 恰好一次（严格拒绝重复 floor.index）。
    const linear = linearize(run.blocks, run.floors, { rejectDuplicateFloors: true });
    if (linear.error) throw new Error(linear.error);
    const verifyMessage = verifyNgaLinearization(linear, run.blocks);
    if (verifyMessage) throw new Error(verifyMessage);
    const style = state.project.theme?.style || "novel";
    const candidateResult = buildNgaLinkCandidate(linear, style, fallbackTitle);
    if (candidateResult.error) throw new Error(candidateResult.error);
    const candidate = candidateResult.project;
    const validation = validateProject(candidate);
    if (!validation.ok) {
      throw new Error(`导入候选项目校验未通过，当前项目未改动：${issueList(validation.errors, 3)}（共 ${validation.errors.length} 条）`);
    }
    if (run.cancelled) throw new NgaLinkCancelledError();
    if (!askDiscardEdits("导入 NGA 链接")) throw new NgaLinkCancelledError("已取消导入，当前项目未改动。");
    if (run.cancelled) throw new NgaLinkCancelledError();
    if (!loadProject(candidate)) throw new Error("项目打开失败，当前项目未改动。");

    run.succeeded = true;
    // 行内 {{img:NNN}} 按既有合约留在正文、不生成 image 节点，因此成功提示必须按候选项目的实际图片节点数计；
    // 不能用 linear.assets.length（它还包含行内占位），否则会和紧随其后的 W7h「检测到 N 张正文图」矛盾。
    const candidateImageCount = candidate.nodes.filter((node) => node.kind === "image").length;
    const summary = `已导入 NGA 链接：${run.floors.length} 楼、${candidateImageCount} 张正文图（仅楼主）。`;
    setNgaLinkProgress(`导入成功：${summary}`);
    closeNgaLinkDialog({ cancelRunning: false });
    toast(summary, "success");
    if (run.skippedCount > 0) toast(`有 ${run.skippedCount} 楼未能识别楼层号或正文容器，未导入`, "warn");
    if (run.collapsedCount > 0) toast(`有 ${run.collapsedCount} 处折叠内容未导入`, "warn");
    const detectedTargets = collectNgaImageTargets();
    if (detectedTargets.nodes.length > 0) {
      // 只提示，不自动请求；用户必须亲自点「拉取正文图片」。
      toast(`检测到 ${detectedTargets.nodes.length} 张正文图（${detectedTargets.urls.size} 个不同地址）`);
    }
  } catch (error) {
    const cancelled = error instanceof NgaLinkCancelledError || run.cancelled || error?.name === "AbortError";
    if (cancelled) {
      const message = error instanceof NgaLinkCancelledError && error.message ? error.message : "已取消链接导入；当前项目未改动。";
      setNgaLinkProgress(message);
      toast(message, "info");
    } else {
      const message = error?.message || String(error);
      setNgaLinkProgress(`导入失败：${message}`, { error: true });
      toast(`链接导入失败：${message}`, "error");
    }
  } finally {
    if (!run.succeeded && run.jobId) void sendNgaLinkCancel(run.jobId);
    if (activeNgaLinkRun === run) activeNgaLinkRun = null;
    setNgaLinkBusy(false);
  }
}

async function startNgaLinkImportFromDialog() {
  if (activeNgaLinkRun) {
    toast("已有一个链接导入任务在进行，请等待完成或先取消。", "warn");
    return;
  }
  const dialog = $("#linkImportDialog");
  if (!dialog || dialog.hidden) return;
  const link = parseNgaLink($("#linkImportUrl")?.value || "");
  if (!link.ok) {
    setNgaLinkProgress(`链接无效：${link.error}`, { error: true });
    return;
  }
  const range = validateNgaRange(
    readNgaLinkPageField($("#linkImportStartPage")?.value),
    readNgaLinkPageField($("#linkImportEndPage")?.value)
  );
  if (!range.ok) {
    setNgaLinkProgress(`页码范围无效：${range.error}`, { error: true });
    return;
  }
  await runNgaLinkImport(link, range);
}

async function handleNgaBrowserOpenClick() {
  if (activeNgaLinkRun) return;
  setNgaLinkBrowserStatus("正在打开骰幕专用登录浏览器……");
  try {
    const data = await ngaLinkPostJson("browser/open", {});
    const message = data.message || "专用登录浏览器已打开，请在该窗口手动登录 NGA。";
    setNgaLinkBrowserStatus(message);
    toast(message, "info");
  } catch (error) {
    const message = error?.message || "未知错误";
    setNgaLinkBrowserStatus(`打开专用登录浏览器失败：${message}`, { error: true });
    toast(`打开专用登录浏览器失败：${message}`, "error");
  }
}

async function handleNgaBrowserClearClick() {
  if (activeNgaLinkRun) return;
  if (!window.confirm("退出并清除登录会关闭骰幕专用登录浏览器，并只删除骰幕专用登录资料目录（%LOCALAPPDATA%\\骰幕\\nga-browser-profile）。\n\n其它目录、其它浏览器和当前项目都不会受影响。继续吗？")) return;
  setNgaLinkBrowserStatus("正在退出专用登录浏览器并清除专用登录资料……");
  try {
    const data = await ngaLinkPostJson("browser/clear", {});
    const message = data.message || "已退出专用登录浏览器并清除专用登录资料。";
    setNgaLinkBrowserStatus(message);
    toast(message, "info");
  } catch (error) {
    const message = error?.message || "未知错误";
    setNgaLinkBrowserStatus(`退出并清除登录失败：${message}`, { error: true });
    toast(`退出并清除登录失败：${message}`, "error");
  }
}

function rollFormulaHtml(node) {
  const r = node.roll;
  if (!r) return "";
  if (node.kind === "choiceRoll") {
    return `${esc(r.notation)} <span class="form-muted">=</span> <span class="form-hit">${esc(r.rawValue ?? "?")}</span>`;
  }
  const raw = `<span>${esc(r.rawValue ?? "?")}</span>`;
  const mod = r.modifier ? ` <span class="form-plus">${r.modifier > 0 ? "+" : "−"} ${Math.abs(r.modifier)}</span>` : "";
  const eq = r.modifier || r.total !== r.rawValue ? ` <span class="form-muted">=</span> <span class="form-hit">${esc(r.total ?? "?")}</span>` : "";
  return `${esc(r.notation)} <span class="form-muted">·</span> ${raw}${mod}${eq}`;
}

function evidenceHitText(node) {
  const r = node.roll;
  if (!r) return "";
  if (r.status === "warning") {
    return state.project.warnings.find((w) => w.nodeId === node.id)?.message || "这条记录待人工核对";
  }
  if (node.kind === "choiceRoll") {
    const c = r.chosen;
    if (!c) return "骰值没有命中候选区间";
    return `命中${c.from === c.to ? `第 ${c.from} 项` : ` ${c.from}–${c.to} 项`} · ${c.label}`;
  }
  const check = r.check;
  if (check) {
    if (check.passed === true) return `检定成功 · ${r.total} ${check.phrase} ${check.threshold}`;
    if (check.passed === false) return `未达门槛 · ${r.total} ${check.phrase} ${check.threshold}`;
    return "阈值关系待人工核对";
  }
  return `原文记录总值 · ${r.total ?? "?"}`;
}

function renderEvidence() {
  const rolls = state.project.nodes.filter((n) => n.roll);
  if (!rolls.length) {
    $("#evidenceList").innerHTML = '<div class="evidence-empty"><b>还没有识别到骰点记录。</b><br />若原文里确实有已发生的骰点，请检查它是否写成“【1d10：2】”这样的记录。这里不会补骰，也不会猜结果。</div>';
    return;
  }
  $("#evidenceList").innerHTML = rolls
    .map((node) => {
      const warn = node.roll.status === "warning";
      const hit = evidenceHitText(node);
      return `<button type="button" class="evidence-card ${state.selectedId === node.id ? "is-active" : ""} ${warn ? "is-warning" : ""}" data-node-id="${esc(node.id)}" aria-pressed="${state.selectedId === node.id}">
        <span class="evidence-top"><span class="evidence-dot ${node.kind === "checkRoll" ? "check" : ""}"></span>${esc(KIND_LABELS[node.kind])}<span class="evidence-lock">${warn ? "待核对" : `${ICON.lock}原文锁定`}</span></span>
        <div class="evidence-formula">${rollFormulaHtml(node)}</div>
        <div class="evidence-hit ${node.roll.check?.passed === true ? "pass" : ""} ${warn ? "warn" : ""}"><span class="arrow">${warn ? "!" : "→"}</span><span>${esc(hit)}</span></div>
      </button>`;
    })
    .join("");
}

/* ================================ 中栏 ================================ */

function renderStyleSwitch() {
  for (const button of $$(".style-switch button")) {
    const active = button.dataset.style === (state.project.theme?.style || "novel");
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function locationFor(node) {
  if (!node) return "开场标题 · 片头";
  if (node.kind === "aside") return "场外手记 · 默认不上屏";
  if (node.sceneName && node.sceneName !== "未标名的场景") return node.sceneName;
  return BACKGROUNDS.find((b) => b.id === node.scene)?.label || "演示场景";
}

function updateCaption(shot) {
  const node = shot.nodeId ? nodeById(shot.nodeId) : null;
  const chip = $("#shotKindChip");
  chip.textContent = KIND_LABELS[shot.kind] || "镜头";
  chip.className = `shot-kind-chip kind-${shot.kind}`;
  $("#shotLocation").textContent = locationFor(node);
}

function cardWidth(duration) {
  return Math.round(Math.max(94, Math.min(176, duration * 18.5)));
}

function shotCardLabel(node) {
  if (!node) return state.project.title || "未命名安科";
  if (node.kind === "choiceRoll") {
    return `${node.roll.notation} → ${node.roll.chosen?.label || "待核对"}`;
  }
  if (node.kind === "checkRoll" || node.kind === "valueRoll") {
    return `${node.text || "数值记录"} · ${node.roll.total ?? "?"}`;
  }
  if (node.kind === "dialogue") return `${node.speaker || "画外音"}：${node.text || ""}`;
  if (node.kind === "aside") return `${node.noteLabel || "作者手记"}（场外）`;
  if (node.kind === "image") return `图片 {{${node.assetId}}}`;
  return node.text || "（空段落）";
}

function renderTimeline() {
  const shots = state.timeline.shots;
  const rolls = state.project.nodes.filter((n) => n.roll).length;
  const offscreen = state.project.nodes.filter((n) => n.onScreen === false).length;
  $("#timelineSummary").textContent = `${shots.length} 个上屏镜头 · ${rolls} 条骰点已锁定${offscreen ? ` · ${offscreen} 段场外手记` : ""}`;
  const parts = [];
  let index = 0;
  for (const shot of shots) {
    const node = shot.nodeId ? nodeById(shot.nodeId) : null;
    index += 1;
    const title = shotCardLabel(node);
    const footer = !node
      ? "开场 · 片头"
      : node.roll
        ? node.kind === "choiceRoll"
          ? `${node.roll.options?.length || 0} 项候选`
          : node.roll.check
            ? `阈值 ${node.roll.check.threshold} · 原文锁定`
            : "原文锁定"
        : node.kind === "dialogue"
          ? `${node.speaker || "画外音"} · 原句对白`
          : node.kind === "image"
            ? state.imageBindings.get(node.assetId)?.broken
              ? "本地图片 · 无法显示"
              : state.imageBindings.get(node.assetId)
                ? "本地图片 · 已绑定"
                : "占位符 · 素材未绑定"
            : "原文叙事";
    parts.push(`<button type="button" role="listitem" class="shot-card kind-${shot.kind}" data-shot-id="${esc(shot.id)}" style="width:${cardWidth(shot.duration)}px" title="${esc(title)}" aria-label="${esc(`${KIND_LABELS[shot.kind]}：${title}，${shot.duration.toFixed(1)} 秒`)}">
      <span class="sc-top"><span>${String(index).padStart(2, "0")}</span><span class="sc-kind">${esc(KIND_LABELS[shot.kind])}</span></span>
      <span class="sc-title">${esc(title)}</span>
      <span class="sc-foot">${node?.roll ? '<span class="sc-dice-pip"><i></i><i></i><i></i></span>' : ""}<span>${esc(footer)}</span><span class="sc-duration">${shot.duration.toFixed(1)} 秒</span></span>
    </button>`);
  }
  // 不参与成片的段落保留为“场外”卡片，仍可点开检查和重新启用。
  for (const node of state.project.nodes) {
    if (shotForNode(node.id)) continue;
    index += 1;
    const title = shotCardLabel(node);
    parts.push(`<button type="button" role="listitem" class="shot-card is-offscreen kind-${node.kind}" data-node-id="${esc(node.id)}" style="width:${cardWidth(nodeDuration(node))}px" title="${esc(title)}" aria-label="场外手记：${esc(title)}，当前不参与成片">
      <span class="sc-top"><span>${String(index).padStart(2, "0")}</span><span class="sc-kind">${esc(KIND_LABELS[node.kind])}</span></span>
      <span class="sc-title">${esc(title)}</span>
      <span class="sc-foot"><span>不参与成片</span><span class="sc-duration">场外</span></span>
    </button>`);
  }
  $("#timelineTrack").innerHTML = parts.join("");
  updateActiveCard();
  window.requestAnimationFrame(() => {
    const active = document.querySelector(".shot-card.is-active");
    if (!active) return;
    const track = $("#timelineTrack");
    const left = active.offsetLeft;
    const right = left + active.offsetWidth;
    const visibleLeft = track.scrollLeft + 8;
    const visibleRight = track.scrollLeft + track.clientWidth - 34;
    if (left < visibleLeft || right > visibleRight) {
      track.scrollLeft = Math.max(0, left - Math.round(track.clientWidth * 0.3));
    }
  });
}

function updateActiveCard() {
  for (const el of $$(".shot-card.is-active")) el.classList.remove("is-active");
  const key = state.selectedId || state.currentShotId || "opening";
  const active = [...$$(".shot-card")].find((el) => (el.dataset.shotId || el.dataset.nodeId) === key);
  if (active) active.classList.add("is-active");
  renderImageBindings();
}

function drawNow() {
  drawFrame(canvas, state.project, state.time, state.imageElements);
}

function updateTransport() {
  const total = state.timeline.total;
  const t = Math.max(0, Math.min(state.time, total));
  $("#timeNow").textContent = formatTime(t, true);
  $("#timeTotal").textContent = formatTime(total, false);
  const scrub = $("#scrubber");
  scrub.max = String(total);
  scrub.value = String(t);
  scrub.style.setProperty("--fill", `${total ? (t / total) * 100 : 0}%`);
}

function updatePlayButton() {
  const button = $("#playButton");
  button.classList.toggle("is-playing", state.playing);
  button.setAttribute("aria-label", state.playing ? "暂停预演" : "播放预演");
  button.title = state.playing ? "暂停预演（空格）" : "播放预演（空格）";
}

function followCurrentShot() {
  const shot = shotAt(state.timeline, state.time);
  const nextSelected = shot.nodeId || null;
  if (state.currentShotId !== shot.id || state.selectedId !== nextSelected) {
    const selectionChanged = state.selectedId !== nextSelected;
    state.currentShotId = shot.id;
    state.selectedId = nextSelected;
    updateCaption(shot);
    updateActiveCard();
    if (selectionChanged) renderInspector();
  }
}

function pausePlayback() {
  if (!state.playing) return;
  state.playing = false;
  window.cancelAnimationFrame(state.raf);
  updatePlayButton();
}

function playLoop(now) {
  if (!state.playing) return;
  const total = state.timeline.total;
  const next = state.playOrigin + (now - state.playWall) / 1000;
  if (next >= total) {
    state.time = Math.max(0, total - 0.001);
    state.playing = false;
    followCurrentShot();
    drawNow();
    updateTransport();
    updatePlayButton();
    return;
  }
  state.time = next;
  followCurrentShot();
  drawNow();
  updateTransport();
  state.raf = window.requestAnimationFrame(playLoop);
}

function startPlayback() {
  if (state.playing) return;
  if (state.time >= state.timeline.total - 0.04) state.time = 0;
  state.playing = true;
  state.playOrigin = state.time;
  state.playWall = performance.now();
  updatePlayButton();
  state.raf = window.requestAnimationFrame(playLoop);
}

function togglePlayback() {
  if (state.playing) pausePlayback();
  else startPlayback();
}

function seekTo(time, { follow = true } = {}) {
  if (state.playing) pausePlayback();
  state.time = Math.max(0, Math.min(state.timeline.total - 0.001, Number(time) || 0));
  if (follow) followCurrentShot();
  drawNow();
  updateTransport();
}

function selectShot(shot) {
  if (!shot) return;
  pausePlayback();
  state.selectedId = shot.nodeId || null;
  state.currentShotId = shot.id;
  state.time = revealTimeForShot(shot);
  updateCaption(shot);
  updateActiveCard();
  renderInspector();
  drawNow();
  updateTransport();
}

function selectNodeById(id, { jump = true } = {}) {
  const node = nodeById(id);
  if (!node) return;
  const shot = shotForNode(id);
  if (shot && jump) {
    selectShot(shot);
    return;
  }
  pausePlayback();
  state.selectedId = id;
  updateActiveCard();
  renderInspector();
}

function stepShot(direction) {
  pausePlayback();
  const shots = state.timeline.shots;
  let idx = shots.findIndex((s) => s.id === state.currentShotId);
  if (idx < 0) idx = 0;
  const next = Math.max(0, Math.min(shots.length - 1, idx + direction));
  if (next === idx) return;
  selectShot(shots[next]);
}

function goToStart() {
  pausePlayback();
  const opening = state.timeline.shots[0];
  state.selectedId = null;
  state.currentShotId = opening.id;
  state.time = 1.15;
  updateCaption(opening);
  updateActiveCard();
  renderInspector();
  drawNow();
  updateTransport();
}

/* ================================ 右栏 ================================ */

function optionsHtml(items, selected) {
  return items.map((item) => `<option value="${esc(item.id)}" ${item.id === selected ? "selected" : ""}>${esc(item.label)}</option>`).join("");
}

function backgroundField(node) {
  return `<div class="field-group"><label for="fieldBackground">画面场景 <small>演示用原创矢量底图</small></label><select id="fieldBackground" data-field="scene">${optionsHtml(BACKGROUNDS, node.scene)}</select></div>`;
}

function expressionField(node) {
  return `<div class="field-group"><label for="fieldExpression">角色表情 <small>只改变绘制神态</small></label><select id="fieldExpression" data-field="expression">${optionsHtml(EXPRESSIONS, node.expression || "neutral")}</select></div>`;
}

function durationField(node, { cover = false } = {}) {
  const auto = !cover && node.duration === null;
  const value = cover ? state.project.cover.duration : nodeDuration(node);
  const autoLabel = cover ? "片头时长" : auto ? "自动估算" : "手动设定";
  return `<div class="field-group">
    <label for="${cover ? "coverDuration" : "nodeDuration"}"><span>镜头停留 <small class="duration-mode">${autoLabel}</small></span><small>单位：秒</small></label>
    <div class="duration-control">
      <input id="${cover ? "coverDuration" : "nodeDuration"}" type="range" min="${cover ? 1.5 : 2}" max="${cover ? 8 : 14}" step="0.1" value="${value.toFixed(1)}" data-field="${cover ? "coverDuration" : "duration"}" aria-label="镜头停留时间" />
      <span class="duration-value" id="${cover ? "coverDurationValue" : "nodeDurationValue"}">${value.toFixed(1)} 秒</span>
      ${cover ? "" : `<button type="button" class="duration-auto" data-action="auto-duration" ${auto ? "hidden" : ""}>恢复自动</button>`}
    </div>
  </div>`;
}

function coverInspector() {
  const cover = state.project.cover;
  return `<div class="type-summary"><span class="type-badge titleCard"><i></i>片头 · 标题卡</span><span class="line-ref">自动生成</span></div>
    <div class="intro-card">
      <span class="intro-icon">${ICON.film}</span>
      <h3>先给故事一张入场签。</h3>
      <p>片头来自原文的标题行与你的片名设定，不会改动剧情。切换皮肤后，它会分别变成书法开场或大字报封面。</p>
      <div class="intro-facts"><div><strong>${state.timeline.shots.length}</strong><span>上屏镜头</span></div><div><strong>${state.project.nodes.filter((n) => n.roll).length}</strong><span>骰点锁定</span></div><div><strong>${state.project.nodes.filter((n) => n.kind === "dialogue").length}</strong><span>原句对白</span></div></div>
    </div>
    <div class="fields-stack">
      <div class="field-group"><label for="coverTitle">片名</label><input id="coverTitle" type="text" maxlength="30" data-cover-field="title" value="${esc(state.project.title)}" /></div>
      <div class="field-group"><label for="coverSubtitle">题记 · 副标题</label><input id="coverSubtitle" type="text" maxlength="40" data-cover-field="subtitle" value="${esc(state.project.subtitle)}" /></div>
      <div class="field-group"><label for="coverKicker">片头上方小引 <small>像书页眉题</small></label><input id="coverKicker" type="text" maxlength="26" data-cover-field="kicker" value="${esc(cover.kicker || "")}" /></div>
      ${durationField(null, { cover: true })}
    </div>
    <div class="inspector-tip">${ICON.bulb}<span>点“播一遍”时，片头结束后会自动进入下一镜。想直接看开场，可以按 Home 或点时间线的第一格。</span></div>`;
}

function rollInspector(node) {
  const r = node.roll;
  const original = node.raw?.match(/[【\[][^】\]]+[】\]]/)?.[0] || node.raw || "";
  let formula;
  if (node.kind === "choiceRoll") {
    formula = `<span>${esc(r.notation)}</span><span class="lf-operation">=</span><span class="lf-total">${esc(r.rawValue ?? "?")}</span>`;
  } else {
    const raw = `<span>${esc(r.rawValue ?? "?")}</span>`;
    const mod = r.modifier ? `<span class="lf-plus">${r.modifier > 0 ? "+" : "−"} ${Math.abs(r.modifier)}</span>` : "";
    const eq = `<span class="lf-operation">=</span>`;
    formula = `<span>${esc(r.notation)}</span><span class="lf-operation">·</span>${raw}${mod ? `<span class="lf-operation">${mod}</span>` : ""}${eq}<span class="lf-total">${esc(r.total ?? "?")}</span>`;
  }
  let resultLine = "";
  let resultClass = "";
  if (r.status === "warning") {
    resultLine = state.project.warnings.find((w) => w.nodeId === node.id)?.message || "这条记录待人工核对";
    resultClass = "fail";
  } else if (node.kind === "choiceRoll" && r.chosen) {
    const c = r.chosen;
    resultLine = `原文命中 · ${c.from === c.to ? `第 ${c.from} 项` : `${c.from}–${c.to} 项`}：${c.label}`;
  } else if (r.check) {
    resultClass = r.check.passed === true ? "pass" : r.check.passed === false ? "fail" : "";
    const verdict = r.check.passed === true ? "检定成功" : r.check.passed === false ? "未达门槛" : "待人工核对";
    resultLine = `${verdict} · ${r.total ?? "?"} ${r.check.phrase} ${r.check.threshold}`;
  } else {
    resultLine = `原文记录总值 · ${r.total ?? "?"}`;
  }
  const editableExpression = ["dialogue", "checkRoll", "valueRoll"].includes(node.kind);
  const fields = [
    backgroundField(node),
    editableExpression ? expressionField(node) : "",
    durationField(node)
  ].join("");
  return `<div class="type-summary"><span class="type-badge ${esc(node.kind)}"><i></i>${esc(KIND_LABELS[node.kind])}</span><span class="line-ref">原文第 ${node.line} 行</span></div>
    <div class="lock-card">
      <div class="lock-card-head">${ICON.lock}<span style="margin:0;border:0;padding:0;color:inherit;font:inherit;letter-spacing:inherit">原文骰值</span><span>只读 · 不可重掷</span></div>
      <div class="lock-formula">${formula}</div>
      <div class="lock-source">原文写法：<code>${esc(original)}</code></div>
      <div class="lock-result-line ${resultClass}"><i></i><span>${esc(resultLine)}</span></div>
    </div>
    <p class="lock-note">${ICON.shield}<span>骰值来自原文字面记录。下面的设置只改变底图、神态与节奏，不会重骰，也不能在这里改动数字。</span></p>
    <div class="inspector-divider"></div>
    <div class="fields-stack">${fields}</div>
    <div class="inspector-tip">${ICON.lock}<span>骰点镜头固定在成片中保留。若原文记错了骰点，请回到左侧修改原文后重新拆解；本工具不提供“重掷到满意”的出口。</span></div>`;
}

function revealSourceForNode(node) {
  if (!node) return;
  pausePlayback();
  const text = sourceInput.value || "";
  const start = Math.max(0, Math.min(Number.isFinite(node.sourceStart) ? node.sourceStart : 0, text.length));
  const end = Math.max(start, Math.min(Number.isFinite(node.sourceEnd) ? node.sourceEnd : start, text.length));
  sourceInput.focus();
  sourceInput.setSelectionRange(start, end);
  const style = window.getComputedStyle(sourceInput);
  const lineHeight = parseFloat(style.lineHeight) || 24;
  const paddingTop = parseFloat(style.paddingTop) || 12;
  const lineIndex = text.slice(0, start).split("\n").length - 1;
  const maxScroll = Math.max(0, sourceInput.scrollHeight - sourceInput.clientHeight);
  const targetTop = Math.max(0, lineIndex * lineHeight + paddingTop - sourceInput.clientHeight / 3);
  sourceInput.scrollTop = Math.min(maxScroll, targetTop);
}

function imageInspector(node) {
  const binding = state.imageBindings.get(node.assetId);
  const broken = !!binding?.broken;
  const status = imageBindingStatus(binding);
  const preview = binding && !broken
    ? `<img class="image-binding-preview" src="${esc(binding.url)}" alt="${esc(binding.name)}" />
      <div class="image-binding-meta">${esc(formatFileSize(binding.size))} · ${esc(binding.name)}</div>`
    : "";
  return `<div class="type-summary"><span class="type-badge ${esc(node.kind)}"><i></i>${esc(KIND_LABELS[node.kind])}</span><span class="line-ref">原文第 ${node.line} 行</span></div>
    <div class="lock-card">
      <div class="lock-card-head">${ICON.lock}<span style="margin:0;border:0;padding:0;color:inherit;font:inherit;letter-spacing:inherit">图片占位符</span><span>只读编号</span></div>
      <div class="lock-formula" style="font-family:var(--font);font-size:26px">图片 {{${esc(node.assetId)}}}</div>
      <div class="lock-source">图片编号：<code>${esc(node.assetId)}</code> · 原文第 ${node.line} 行</div>
      <div class="lock-result-line ${broken ? "fail" : binding ? "pass" : ""}"><i></i><span>${status}</span></div>
      ${preview}
    </div>
    <p class="lock-note">${ICON.shield}<span>图片绑定：可从左侧“选择图片文件夹”按编号自动匹配，也可在条目上手动选择。选过的图片副本会按 src 标识缓存在本机 IndexedDB（不写入项目文件或 localStorage；只是上次选择的副本，可能过期），刷新或重新拆解后可自动恢复，可在左栏“清除本地图片缓存”里清除。</span></p>
    <button type="button" class="button-small image-reveal-button" data-action="reveal-source" data-node-id="${esc(node.id)}">在原文中定位</button>`;
}

function editableInspector(node) {
  const knownSpeaker = !!SPEAKERS[node.speaker];
  const editedFlag = node.edited ? '<span class="edit-flag">字幕已人工校对</span>' : "";
  const speakerChoices = [
    ...Object.keys(SPEAKERS).map((name) => ({ name, label: name, bound: true })),
    ...(node.speaker && !SPEAKERS[node.speaker] ? [{ name: node.speaker, label: `${node.speaker}（未绑定演示角色）`, bound: false }] : [])
  ];
  const speakerField = node.kind === "dialogue"
    ? `<div class="field-group"><label for="fieldSpeaker">说话人 <small>决定字幕名牌与立绘焦点</small></label><select id="fieldSpeaker" data-field="speaker">${speakerChoices.map((s) => `<option value="${esc(s.name)}" ${s.name === node.speaker ? "selected" : ""}>${esc(s.label)}</option>`).join("")}</select></div>`
    : "";
  const expression = node.kind === "dialogue" && knownSpeaker ? expressionField(node) : "";
  const typeField = node.kind === "aside"
    ? ""
    : `<div class="field-group"><label for="fieldKind">呈现类型 <small>可人工校正对白 / 旁白</small></label><select id="fieldKind" data-field="kind"><option value="narrative" ${node.kind === "narrative" ? "selected" : ""}>叙事 · 画外字幕</option><option value="dialogue" ${node.kind === "dialogue" ? "selected" : ""}>对白 · 名牌加立绘</option></select></div>`;
  const onCopy = node.kind === "aside" ? "打开后以信纸手记样式放到片尾" : "关闭后仍保留在项目中，只从预演与成片略过";
  const switchField = `<label class="switch-row"><input type="checkbox" data-field="onScreen" ${node.onScreen !== false ? "checked" : ""} /><span class="switch-track"></span><span class="switch-copy"><strong>${node.kind === "aside" ? "允许这篇手记上屏" : "让这一段进入成片"}</strong><small>${onCopy}</small></span></label>`;
  const specialIntro = node.kind === "aside"
    ? `<div class="intro-card"><span class="intro-icon">${ICON.film}</span><h3>这是场外手记，不是剧情。</h3><p>程序把它与正文和骰点分开保存。默认不占片长；如果你想保留作者的碎碎念，可以打开下方开关，它会以一张信纸进入片尾。</p></div>`
    : "";
  const textareaLabel = node.kind === "dialogue" ? "字幕文案 · 对白" : node.kind === "aside" ? "手记文案" : "字幕文案 · 旁白";
  return `<div class="type-summary"><span class="type-badge ${esc(node.kind)}"><i></i>${esc(KIND_LABELS[node.kind])}</span>${editedFlag}<span class="line-ref">原文第 ${node.line} 行</span></div>
    ${specialIntro}
    <div class="fields-stack">
      <div class="field-group"><label for="fieldText">${textareaLabel} <small>可校对，不改左侧原文</small></label><textarea id="fieldText" data-field="text" rows="3" spellcheck="false">${esc(node.text || "")}</textarea>${node.edited ? '<p class="edited-hint">这版字幕经过人工校对，左侧证据仍保留原始文本。</p>' : ""}</div>
      ${typeField}${speakerField}${expression}
      ${node.kind === "aside" ? "" : backgroundField(node)}
      ${durationField(node)}
    </div>
    ${switchField}
    <div class="inspector-tip">${ICON.bulb}<span>${node.kind === "aside" ? "场外手记不参与骰点识别，也不会被误当作叙事或角色发言。" : "这里只改变这段话怎么被看见。若想更正故事内容或骰点，请修改左侧原文并重新拆解。"}</span></div>`;
}

function renderInspector() {
  const node = state.selectedId ? nodeById(state.selectedId) : null;
  if (!node) {
    inspectorBody.innerHTML = coverInspector();
    inspectorBody.scrollTop = 0;
    return;
  }
  if (node.kind === "image") {
    inspectorBody.innerHTML = imageInspector(node);
  } else {
    inspectorBody.innerHTML = node.roll ? rollInspector(node) : editableInspector(node);
  }
  inspectorBody.scrollTop = 0;
}

function updateUndoButtons() {
  $("#undoButton").disabled = state.undoStack.length === 0;
  $("#redoButton").disabled = state.redoStack.length === 0;
}

function updateProjectHeader() {
  $("#headerTitle").textContent = state.project.title || "未命名安科";
  document.title = `${state.project.title || "未命名安科"} · 骰幕`;
}

function renderAll() {
  state.timeline = deriveTimeline(state.project);
  updateProjectHeader();
  renderStyleSwitch();
  renderSourceStats();
  renderEvidence();
  renderTimeline();
  renderImageBindings();
  renderInspector();
  updateUndoButtons();
  updateCaption(shotAt(state.timeline, state.time));
  drawNow();
  updateTransport();
  updatePlayButton();
}

/* ================================ 修改与历史 ================================ */

function recordEdit(mutator, { light = false, coalesceKey = null } = {}) {
  const now = performance.now();
  const coalesce = !!coalesceKey && state.lastEditKey === coalesceKey && now - state.lastEditTime < 900;
  if (!coalesce) {
    state.undoStack.push(snapshot());
    if (state.undoStack.length > 80) state.undoStack.shift();
    state.redoStack = [];
  }
  state.lastEditKey = coalesceKey;
  state.lastEditTime = now;
  mutator(state.project);
  state.dirtyEdits = true;
  normalizeProject(state.project);
  state.timeline = deriveTimeline(state.project);
  if (state.time > state.timeline.total - 0.001) state.time = Math.max(0, state.timeline.total - 0.001);
  if (light) {
    updateProjectHeader();
    updateUndoButtons();
    drawNow();
    updateTransport();
  } else {
    renderAll();
  }
  scheduleSave();
}

function undo() {
  if (!state.undoStack.length) return;
  pausePlayback();
  const previous = state.undoStack.pop();
  state.redoStack.push(snapshot());
  state.project = normalizeProject(previous);
  state.lastEditKey = null;
  state.timeline = deriveTimeline(state.project);
  if (state.selectedId && !nodeById(state.selectedId)) state.selectedId = preferredNodeId(state.project);
  state.time = Math.min(state.time, Math.max(0, state.timeline.total - 0.001));
  renderAll();
  scheduleSave();
  toast("已撤销上一步修改");
}

function redo() {
  if (!state.redoStack.length) return;
  pausePlayback();
  const next = state.redoStack.pop();
  state.undoStack.push(snapshot());
  state.project = normalizeProject(next);
  state.lastEditKey = null;
  state.timeline = deriveTimeline(state.project);
  if (state.selectedId && !nodeById(state.selectedId)) state.selectedId = preferredNodeId(state.project);
  state.time = Math.min(state.time, Math.max(0, state.timeline.total - 0.001));
  renderAll();
  scheduleSave();
  toast("已重做这一步修改");
}

/* ================================ 导入与保存 ================================ */

function askDiscardEdits(actionLabel) {
  if (!state.dirtyEdits) return true;
  return window.confirm(`当前项目的展示修改会被替换，然后${actionLabel}。原文本身不会被改写，导出的文件也不会被删除。\n\n继续吗？`);
}

function splitSource(text, fallbackTitle = null, { skipConfirm = false, imageAssets = null } = {}) {
  if (!String(text).trim()) {
    toast("原文是空的。先放入一段已有安科原文，再拆解为分镜。", "warn");
    return false;
  }
  if (!skipConfirm && !askDiscardEdits("重新拆解原文")) return false;
  // imageAssets 为 null 表示继承当前项目素材；显式传入数组（含 []）时只用该数组。
  const sourceAssetsArg = imageAssets === null
    ? (Array.isArray(state.project.assets) ? state.project.assets : [])
    : imageAssets;
  const style = state.project.theme?.style || "novel";
  let project;
  try {
    project = parseSource(text, { style, fallbackTitle: fallbackTitle || state.project.title || "未命名安科" });
  } catch (error) {
    toast(`拆解时遇到问题：${error.message}`, "error");
    return false;
  }
  if (!project.nodes.length) {
    toast("没有拆出可上屏的段落。检查原文是否为空，或至少写一行普通文字。", "warn");
    return false;
  }
  const sourceAssets = new Map((Array.isArray(sourceAssetsArg) ? sourceAssetsArg : []).map((asset) => [asset.id, asset]));
  project.assets = project.nodes.filter((node) => node.kind === "image").map((node) => {
    const asset = sourceAssets.get(node.assetId);
    return {
      id: node.assetId,
      src: asset?.src ?? "",
      alt: asset?.alt ?? "",
      width: asset?.width ?? null,
      height: asset?.height ?? null
    };
  });
  const previousSelection = {
    pendingTitle: state.pendingTitle,
    selectedId: state.selectedId,
    currentShotId: state.currentShotId
  };
  state.pendingTitle = null;
  state.selectedId = null;
  state.currentShotId = null;
  if (!loadProject(project)) {
    state.pendingTitle = previousSelection.pendingTitle;
    state.selectedId = previousSelection.selectedId;
    state.currentShotId = previousSelection.currentShotId;
    try {
      renderAll();
    } catch {
      // loadProject 已给出失败提示；重绘失败不再向事件回调抛错。
    }
    return false;
  }
  const rolls = project.nodes.filter((n) => n.roll).length;
  if (project.warnings.length) {
    toast(`已拆出 ${project.nodes.length} 段、${rolls} 条骰点；另有 ${project.warnings.length} 处写法待人工核对，已保留原文。`, "warn");
  } else {
    toast(`拆解完成：${project.nodes.length} 段内容，${rolls} 条骰点原值已锁定。`, "success");
  }
  return true;
}

async function handleFile(file) {
  if (!file) return;
  const isHtml = /\.(html|htm)$/i.test(file.name);
  const sizeLimit = isHtml ? 20 * 1024 * 1024 : 2 * 1024 * 1024;
  if (file.size > sizeLimit) {
    toast(isHtml
      ? "这份网页超过 20 MB，演示版暂不支持这么大的单文件网页。"
      : "这份原文超过 2 MB，演示版先支持较短的安科文本。", "warn");
    return;
  }
  try {
    const buffer = await file.arrayBuffer();
    let text;
    let imageAssets = [];
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      try {
        text = new TextDecoder("gb18030").decode(buffer);
      } catch {
        toast("无法识别这份文件的编码", "error");
        return;
      }
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/.test(text)) {
        toast("这看起来不是文本文件；若是 UTF-16 文本请另存为 UTF-8", "warn");
        return;
      }
      toast("这份文本不是 UTF-8，已按 GBK 读取；若出现乱码请另存为 UTF-8", "warn");
    }
    let fallbackTitle = null;
    let importMeta = null;
    if (isHtml) {
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/.test(text)) {
        toast("这看起来不是文本文件；若是 UTF-16 文本请另存为 UTF-8", "warn");
        return;
      }
      const doc = new DOMParser().parseFromString(text, "text/html");
      const extraction = extractBlocks(doc);
      if (extraction.error) {
        toast(extraction.error, "warn");
        return;
      }
      const result = linearize(extraction.blocks, extraction.floors);
      if (result.error) {
        toast(result.error, "warn");
        return;
      }
      text = result.text;
      imageAssets = result.assets;
      importMeta = {
        isNga: extraction.site === "nga",
        confirmed: extraction.confirmed === true,
        floors: result.floors,
        skippedCount: Array.isArray(extraction.skipped) ? extraction.skipped.length : 0,
        collapsedContentCount: Number.isInteger(extraction.collapsedContentCount) ? extraction.collapsedContentCount : 0
      };
      const docTitle = (doc.title || "").trim();
      if (docTitle.endsWith(" NGA玩家社区")) {
        const strippedTitle = docTitle.slice(0, -" NGA玩家社区".length).trim();
        if (strippedTitle) fallbackTitle = strippedTitle;
      }
    }
    if (!askDiscardEdits("导入所选原文")) return;
    sourceInput.value = text;
    updateSourceCount();
    const base = fallbackTitle || file.name.replace(/\.[^.]+$/, "");
    const imported = splitSource(text, base || "导入的安科", { skipConfirm: true, imageAssets });
    if (imported && importMeta?.isNga) {
      const floorList = importMeta.floors.map((floor) => `#${floor.index}`).join("/");
      if (importMeta.confirmed) {
        toast(`识别为 NGA 保存页，只导入楼主 ${importMeta.floors.length} 楼（${floorList}）`);
      } else {
        toast(`未能确认是 NGA，已按“仅楼主”口径导入 ${importMeta.floors.length} 楼，请核对是否漏楼`, "warn");
      }
      if (importMeta.skippedCount > 0) {
        toast(`有 ${importMeta.skippedCount} 楼未能识别楼层号或正文容器，未导入`, "warn");
      }
      if (importMeta.collapsedContentCount > 0) {
        toast(`有 ${importMeta.collapsedContentCount} 处折叠内容未导入`, "warn");
      }
      const detectedTargets = collectNgaImageTargets();
      if (detectedTargets.nodes.length > 0) {
        // 只提示，不自动请求；用户必须亲自点「拉取正文图片」。
        toast(`检测到 ${detectedTargets.nodes.length} 张正文图（${detectedTargets.urls.size} 个不同地址）`);
      }
    }
  } catch (error) {
    toast(`文件没有读成功：${error.message}`, "error");
  }
}

async function handleProjectFile(file) {
  if (!file) return;
  if (file.size === 0) {
    toast("这个文件是空的", "warn");
    return;
  }
  if (file.size > 12 * 1024 * 1024) {
    toast("这份项目文件超过 12 MB", "warn");
    return;
  }
  let project;
  try {
    project = JSON.parse(await file.text());
  } catch {
    toast("这不是有效的 JSON 文件", "warn");
    return;
  }
  if (!project || project.schema !== "dice-reel.project/0.1" || !Array.isArray(project.nodes)) {
    toast("这不是骰幕项目文件", "warn");
    return;
  }
  const validation = validateProject(project);
  if (!validation.ok) {
    toastProjectErrors(validation.errors);
    return;
  }
  if (!askDiscardEdits("打开项目")) return;
  if (!loadProject(project)) return;
  toast(`已打开项目《${state.project.title}》：${state.project.nodes.length} 段内容。`, "success");
}

/* ===================== W7f 导入带图项目包（先全量校验，再走现有 loadProject / bindImageFile） ===================== */

/**
 * 两阶段事务：读 zip（先 file.size 上限）→ parseStoredZip/逐名校验/映射全量校验 → 全部通过才询问并 loadProject
 * → 逐项 bindImageFile → 汇总 toast。校验阶段只读内存，不碰 state/localStorage/IndexedDB/画面，不弹 confirm。
 * 第 7 步不做第二套事务：包内图片 decode 失败只走 R2b broken，不回滚已打开的项目。
 */
async function handleBundleFile(file) {
  if (!file || state.bundleImportBusy || state.bundleBusy) return;
  state.bundleImportBusy = true;
  const button = $("#openBundleButton");
  if (button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  }
  try {
    assertBundleArchiveSize(file.size);
    if (file.size > BUNDLE_LARGE_ARCHIVE_BYTES) {
      toast(`带图项目包较大（${formatFileSize(file.size)}），校验可能需要几秒，请稍候。`, "info");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = validateBundleArchive(bytes);
    // 必须排在第 1–4 步（全部校验）通过之后、loadProject 之前；用户取消则当前 state 完全不动。
    if (!askDiscardEdits("打开项目")) return;
    if (!loadProject(result.project, { deferImageDecode: true })) return;
    const boundIds = new Set();
    const deferredImageRevokes = [];
    for (const item of result.imports) {
      if (!item.bindable) continue;
      const imageFile = new File([item.bytes], item.originalName, { type: item.type || "" });
      bindImageFile(item.id, imageFile, deferredImageRevokes);
      boundIds.add(item.id);
    }
    // M：逐项 bindImageFile 之后才数仍为 source==="cache" 的绑定；包内同 key 已覆盖为 session，不能再重复计。
    let restoredFromCache = 0;
    for (const binding of state.imageBindings.values()) {
      if (binding?.source === "cache") restoredFromCache += 1;
    }
    // 未被包内图片覆盖的缓存恢复 binding 现在才开始 decode；被覆盖的不启动旧 URL 解码，避免已撤 URL 的报错。
    for (const [id, binding] of state.imageBindings) {
      if (!boundIds.has(id)) void loadBindingImage(id, binding);
    }
    renderImageBindings();
    renderInspector();
    renderTimeline();
    syncExportImageNotice();
    drawNow();
    if (deferredImageRevokes.length) {
      window.setTimeout(() => { for (const url of deferredImageRevokes) URL.revokeObjectURL(url); }, 0);
    }
    // K：逐项 bindImageFile 之后，仍没有 binding 的 image 节点（broken 已建 binding，不算 K）。
    let stillMissing = 0;
    for (const node of state.project.nodes) {
      if (node?.kind === "image" && !state.imageBindings.get(node.assetId)) stillMissing += 1;
    }
    const importedCount = result.manifest.assets.length;
    toast(`带图项目包已打开《${state.project.title || "未命名安科"}》：随包导入 ${importedCount} 张，本机缓存恢复 ${restoredFromCache} 张，仍缺 ${stillMissing} 张。`, "success");
    if (result.warnings.length > 0) {
      const shown = result.warnings.slice(0, 3).join("；");
      toast(`带图项目包导入提示：${shown}${result.warnings.length > 3 ? "；……" : ""}（共 ${result.warnings.length} 条）`, "warn");
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    toast(`带图项目包无法导入：${reason}`, "error");
  } finally {
    state.bundleImportBusy = false;
    if (button) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }
}

function downloadProjectJson() {
  const name = (state.project.title || "未命名安科").replace(/[\\/:*?"<>|]/g, " ").trim() || "未命名安科";
  const blob = new Blob([JSON.stringify(state.project, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-骰幕项目.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  saveLocalNow();
  toast("项目文件已保存，可在文本编辑器里查看版本化的原文证据与分镜字段。", "success");
}

/* ===================== W7e 导出带图项目包（客户端 ZIP store，只读） ===================== */

/**
 * 入口第一行同步捕获 projectJson 与 plan 快照；后续异步分块读图/CRC 只用快照，不再读 state.project。
 * 全程只读：不写 localStorage/IndexedDB、不改 state.project/imageBindings/imageElements、不发网络。
 * 缺图/坏图只进 manifest.missing 并 toast 提醒；图片合计超过 400 MB 时在构建前拒绝。
 */
async function downloadProjectBundle() {
  const projectJson = JSON.stringify(state.project, null, 2);
  if (state.bundleBusy || state.bundleImportBusy) return;
  let plan;
  let createdAt;
  try {
    plan = createBundlePlan({ project: state.project, bindings: state.imageBindings });
    createdAt = new Date().toISOString();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    toast(`导出带图项目包失败：${reason}`, "error");
    return;
  }
  state.bundleBusy = true;
  const button = $("#saveBundleButton");
  if (button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  }
  try {
    // 只拿 plan 快照里捕获的 file 引用；逐块 file.slice(...).arrayBuffer() 计算 CRC32，不整图读入内存。
    const imageEntries = [];
    for (const item of plan.files) {
      const file = item.file;
      let runningCrc = 0;
      for (let offset = 0; offset < file.size; offset += BUNDLE_CRC_CHUNK_BYTES) {
        const chunk = await file.slice(offset, Math.min(offset + BUNDLE_CRC_CHUNK_BYTES, file.size)).arrayBuffer();
        runningCrc = crc32Update(runningCrc, new Uint8Array(chunk));
      }
      imageEntries.push({ name: item.path, size: file.size, crc32: runningCrc, data: file });
    }
    const manifest = createBundleManifest(plan, createdAt);
    const projectBytes = new TextEncoder().encode(projectJson);
    const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest, null, 2));
    const zipParts = buildStoredZipParts([
      { name: BUNDLE_PROJECT_PATH, size: projectBytes.byteLength, crc32: crc32(projectBytes), data: projectBytes },
      { name: BUNDLE_MANIFEST_PATH, size: manifestBytes.byteLength, crc32: crc32(manifestBytes), data: manifestBytes },
      ...imageEntries
    ]);
    const blob = new Blob(zipParts, { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = bundleDownloadName(plan.project.title);
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    if (plan.missing.length > 0) {
      toast(`带图项目包已导出，有 ${plan.missing.length} 张图片未能随包（未绑定、解码失败或无本地文件）。补齐后可重新导出。`, "warn");
    } else {
      toast(`带图项目包导出成功：已打包 ${plan.assets.length} 张图片，可与项目 JSON 一起离线保存。`, "success");
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    toast(`导出带图项目包失败：${reason}。可尝试减少图片或确认浏览器允许下载后重试。`, "error");
  } finally {
    state.bundleBusy = false;
    if (button) {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }
}

/* ================================ 导出 ================================ */

function showExportPanel(name) {
  for (const id of ["exportIntro", "exportProgress", "exportDone", "exportError"]) {
    const el = document.getElementById(id);
    el.hidden = el.id !== `export${name[0].toUpperCase()}${name.slice(1)}`;
  }
}

function exportImageStatus() {
  const imageNodes = state.project.nodes.filter((n) => n.kind === "image");
  const missing = imageNodes.filter((n) => {
    const binding = state.imageBindings.get(n.assetId);
    return !binding || binding.broken;
  });
  return { imageNodes, missing };
}

function syncExportImageNotice() {
  const notice = $("#exportImageNotice");
  const start = $("#exportStart");
  const { imageNodes, missing } = exportImageStatus();
  if (missing.length > 0) {
    notice.hidden = false;
    const broken = missing.filter((n) => state.imageBindings.get(n.assetId)?.broken);
    const detail = broken.length
      ? `其中 ${broken.map((n) => `{{img:${n.assetId}}}`).join("、")} 无法显示，请回到左侧本地图片绑定后换一张可用的图片再导出。`
      : "请回到左侧本地图片绑定后再导出。";
    notice.textContent = `还有 ${missing.length} 张图片未绑定或无法显示：${missing.map((n) => `{{img:${n.assetId}}}`).join("、")}。${detail}`;
    start.disabled = true;
  } else if (imageNodes.length > 0) {
    notice.hidden = false;
    notice.textContent = `已绑定 ${imageNodes.length} 张图片，会随本次导出一起绘制。`;
    start.disabled = false;
  } else {
    notice.hidden = true;
    notice.textContent = "";
    start.disabled = false;
  }
  return missing;
}

function openExportModal() {
  pausePlayback();
  state.exportBusy = false;
  state.exportJobId = null;
  window.clearTimeout(state.exportTimer);
  const styleLabel = state.project.theme?.style === "collage" ? "漫画拼贴" : "视觉小说";
  $("#exportStyleLabel").textContent = styleLabel;
  $("#exportDurationLabel").textContent = formatTime(state.timeline.total, false);
  $("#exportShotsLabel").textContent = `${state.timeline.shots.length} 个`;
  $("#exportRollsLabel").textContent = `${state.project.nodes.filter((n) => n.roll).length} 条`;
  $("#exportWidth").value = String([1280, 1920].includes(Number(state.project.export?.width)) ? state.project.export.width : 1920);
  $("#exportVideo").removeAttribute("src");
  $("#exportVideo").load?.();
  showExportPanel("intro");
  $("#exportModal").hidden = false;
  syncExportImageNotice();
  $("#exportClose").disabled = false;
  window.setTimeout(() => $("#exportStart").focus(), 60);
}

function closeExportModal() {
  if (state.exportBusy) {
    toast("正在渲染中，请等成片完成后再关闭窗口。", "warn");
    return;
  }
  window.clearTimeout(state.exportTimer);
  state.exportTimer = 0;
  const video = $("#exportVideo");
  video.pause?.();
  $("#exportModal").hidden = true;
}

function exportFail(message) {
  state.exportBusy = false;
  window.clearTimeout(state.exportTimer);
  $("#exportClose").disabled = false;
  showExportPanel("error");
  $("#exportErrorDetail").textContent = message || "本机渲染器没有返回结果，请稍后再试。";
}

async function pollExport(jobId) {
  if (!jobId || state.exportJobId !== jobId) return;
  try {
    const response = await fetch(`/api/export/${encodeURIComponent(jobId)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "查询导出进度失败");
    const job = data.job;
    if (state.exportJobId !== jobId) return;
    const pct = Math.max(0, Math.min(1, Number(job.progress) || 0));
    $("#exportProgressBar").style.width = `${Math.round(pct * 100)}%`;
    $("#exportPercent").textContent = `${Math.round(pct * 100)}%`;
    if (pct < 0.04) $("#exportStatusLine").textContent = "正在热身浏览器与画面引擎，装载原文分镜。";
    else if (pct < 0.13) $("#exportStatusLine").textContent = "正在画片头与开场底色。";
    else if (pct < 0.95) $("#exportStatusLine").textContent = "正在逐帧绘制，并把画面流送入本机编码器。请先不要关闭页面。";
    else $("#exportStatusLine").textContent = "画面已画完，正在封装 MP4 成片并检查文件。";
    if (job.status === "done") {
      state.exportBusy = false;
      $("#exportProgressBar").style.width = "100%";
      $("#exportPercent").textContent = "100%";
      const video = $("#exportVideo");
      video.src = job.download;
      const link = $("#exportDownload");
      link.href = job.download;
      const safe = (state.project.title || "安科短片").replace(/[\\/:*?"<>|]/g, " ").trim() || "安科短片";
      link.download = `${safe}-骰幕演示成片.mp4`;
      $("#exportClose").disabled = false;
      showExportPanel("done");
      toast("成片已经出炉，可以回放或下载 MP4。", "success");
      return;
    }
    if (job.status === "failed") {
      exportFail(job.error || "渲染器未能完成这支成片。");
      return;
    }
    state.exportTimer = window.setTimeout(() => pollExport(jobId), 700);
  } catch (error) {
    exportFail(`读取导出进度时断开：${error.message}`);
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("读取失败"));
    reader.readAsDataURL(file);
  });
}

/** 只在本次导出请求里临时携带绑定图片的 data URL，不写回项目、快照或本地存储。 */
async function buildExportImageData() {
  const data = {};
  for (const node of state.project.nodes) {
    if (node.kind !== "image") continue;
    const id = node.assetId;
    if (Object.prototype.hasOwnProperty.call(data, id)) continue;
    const binding = state.imageBindings.get(id);
    if (!binding || binding.broken || !binding.file) throw new Error(`图片 {{${id}}} 无法显示或没有可读取的本地文件，请回到左侧本地图片绑定重新选择。`);
    try {
      data[id] = await readFileAsDataUrl(binding.file);
    } catch (error) {
      throw new Error(`图片 {{${id}}} 的本地文件读取失败：${error?.message || "请重新选择这张图片"}。`);
    }
  }
  return data;
}

async function startExport() {
  if (state.exportBusy) return;
  const { missing } = exportImageStatus();
  if (missing.length > 0) {
    syncExportImageNotice();
    const broken = missing.filter((n) => state.imageBindings.get(n.assetId)?.broken);
    toast(`还有 ${missing.length} 张图片未绑定或无法显示（${missing.map((n) => `{{img:${n.assetId}}}`).join("、")}）${broken.length ? "，无法显示的图片请换一张" : ""}，请回到左侧本地图片绑定后再导出。`, "warn");
    return;
  }
  state.exportBusy = true;
  const width = Number($("#exportWidth").value) === 1280 ? 1280 : 1920;
  const height = Math.round((width * 9) / 16);
  state.project.export = { width, height, fps: 30 };
  saveLocalNow();
  $("#exportStart").disabled = true;
  $("#exportClose").disabled = true;
  $("#exportProgressBar").style.width = "0%";
  $("#exportPercent").textContent = "0%";
  $("#exportStatusLine").textContent = "正在启动本机渲染器……";
  showExportPanel("progress");
  try {
    const hasImages = state.project.nodes.some((n) => n.kind === "image");
    if (hasImages) $("#exportStatusLine").textContent = "正在读取本地图片……";
    const imageData = await buildExportImageData();
    if (hasImages) $("#exportStatusLine").textContent = "正在启动本机渲染器……";
    const response = await fetch("/api/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...state.project, imageData }) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "导出请求没有被接受");
    state.exportJobId = data.job.id;
    state.exportTimer = window.setTimeout(() => pollExport(state.exportJobId), 450);
  } catch (error) {
    const message = /提交的数据过大/.test(error.message || "")
      ? "含图片的导出数据过大，请压缩或换用更小的图片后再试。"
      : error.message;
    exportFail(`导出没有启动：${message}`);
  }
}

/* ================================ 事件绑定 ================================ */

function bindEvents() {
  sourceInput.addEventListener("input", updateSourceCount);
  $("#parseButton").addEventListener("click", () => splitSource(sourceInput.value));
  $("#importButton").addEventListener("click", () => $("#fileInput").click());
  $("#linkImportButton").addEventListener("click", openNgaLinkDialog);
  $("#linkImportCloseButton").addEventListener("click", () => closeNgaLinkDialog());
  $("#linkImportSubmitButton").addEventListener("click", () => { void startNgaLinkImportFromDialog(); });
  $("#linkImportCancelButton").addEventListener("click", () => {
    if (activeNgaLinkRun) cancelNgaLinkRun();
    else closeNgaLinkDialog();
  });
  $("#ngaBrowserOpenButton").addEventListener("click", () => { void handleNgaBrowserOpenClick(); });
  $("#ngaBrowserClearButton").addEventListener("click", () => { void handleNgaBrowserClearClick(); });
  $("#linkImportUrl").addEventListener("input", handleNgaLinkUrlChanged);
  $("#linkImportUrl").addEventListener("change", handleNgaLinkUrlChanged);
  for (const id of ["#linkImportStartPage", "#linkImportEndPage"]) {
    $(id).addEventListener("input", (event) => { delete event.target.dataset.autofilled; });
  }
  $("#linkImportDialog").addEventListener("pointerdown", (event) => {
    if (event.target === $("#linkImportDialog")) closeNgaLinkDialog();
  });
  $("#fileInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    await handleFile(file);
  });
  $("#openButton").addEventListener("click", () => $("#projectInput").click());
  $("#projectInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    await handleProjectFile(file);
  });
  $("#openBundleButton").addEventListener("click", () => $("#bundleInput").click());
  $("#bundleInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    await handleBundleFile(file);
  });
  $("#sampleButton").addEventListener("click", () => {
    if (!askDiscardEdits("载入原创示例《雾港夜班邮局》")) return;
    const style = state.project.theme?.style || "novel";
    const previousSelection = {
      pendingTitle: state.pendingTitle,
      selectedId: state.selectedId,
      currentShotId: state.currentShotId
    };
    state.selectedId = null;
    state.currentShotId = null;
    state.pendingTitle = null;
    const project = parseSource(DEMO_TEXT, { style });
    if (!loadProject(project)) {
      state.pendingTitle = previousSelection.pendingTitle;
      state.selectedId = previousSelection.selectedId;
      state.currentShotId = previousSelection.currentShotId;
      try {
        renderAll();
      } catch {
        // loadProject 已给出失败提示；重绘失败不再向事件回调抛错。
      }
      return;
    }
    toast("已载入原创示例《雾港夜班邮局》：2 条骰点，13 段内容。", "success");
  });
  $("#saveButton").addEventListener("click", downloadProjectJson);
  $("#saveBundleButton").addEventListener("click", () => { void downloadProjectBundle(); });
  $("#undoButton").addEventListener("click", undo);
  $("#redoButton").addEventListener("click", redo);

  $("#evidenceList").addEventListener("click", (event) => {
    const card = event.target.closest("[data-node-id]");
    if (card) selectNodeById(card.dataset.nodeId);
  });
  $$(".style-switch button").forEach((button) => {
    button.addEventListener("click", () => {
      const style = button.dataset.style;
      if (style === state.project.theme.style) return;
      pausePlayback();
      recordEdit((project) => { project.theme.style = style; }, { light: true, coalesceKey: null });
      renderStyleSwitch();
      drawNow();
      toast(style === "novel" ? "已换成“视觉小说”：全幅场景、双角色与字幕框。" : "已换成“漫画拼贴”：纸雕分镜、半调网点与大字字幕。", "info");
    });
  });

  $("#playButton").addEventListener("click", togglePlayback);
  $("#restartButton").addEventListener("click", goToStart);
  $("#prevButton").addEventListener("click", () => stepShot(-1));
  $("#nextButton").addEventListener("click", () => stepShot(1));
  $("#scrubber").addEventListener("input", (event) => seekTo(Number(event.target.value)));
  const track = $("#timelineTrack");
  track.addEventListener("click", (event) => {
    const card = event.target.closest(".shot-card");
    if (!card) return;
    if (card.dataset.shotId) selectShot(state.timeline.shots.find((s) => s.id === card.dataset.shotId));
    else if (card.dataset.nodeId) selectNodeById(card.dataset.nodeId);
  });
  track.addEventListener("wheel", (event) => {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      event.preventDefault();
      track.scrollLeft += event.deltaY;
    }
  }, { passive: false });
  $("#timelineEnd").addEventListener("click", () => track.scrollTo({ left: track.scrollWidth, behavior: "smooth" }));

  // 左栏图片绑定：文件夹自动匹配、逐张手动选择、清除与跳到分镜。
  $("#imageFolderButton").addEventListener("click", () => $("#imageFolderInput").click());
  $("#imageFolderInput").addEventListener("change", handleImageFolderChange);
  $("#imageManualInput").addEventListener("change", handleImageManualChange);
  $("#imageCacheClearButton").addEventListener("click", () => { void clearLocalImageCache(); });
  $("#ngaImageFetchButton").addEventListener("click", () => {
    void startNgaImageFetch().catch((error) => {
      toast(`拉取正文图片时出错：${error?.message || "未知错误"}`, "error");
    });
  });
  $("#ngaImageCancelButton").addEventListener("click", () => cancelNgaImageFetch());
  $("#imageBindList").addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-action]");
    if (!trigger) return;
    const action = trigger.dataset.action;
    const assetId = trigger.dataset.assetId;
    if (action === "select-image") {
      const node = state.project.nodes.find((item) => item.id === trigger.dataset.nodeId)
        || state.project.nodes.find((item) => item.kind === "image" && item.assetId === assetId);
      if (node) selectNodeById(node.id, { jump: true });
      return;
    }
    if (action === "bind-image") {
      state.bindingTargetId = assetId;
      $("#imageManualInput").click();
      return;
    }
    if (action === "unbind-image") {
      const binding = state.imageBindings.get(assetId);
      if (!binding) return;
      const key = binding.key || imageBindingKeyForAsset(assetId);
      if (binding.url) URL.revokeObjectURL(binding.url);
      state.imageBindings.delete(assetId);
      state.imageElements.delete(assetId);
      if (key) {
        state.imageCache.delete(key);
        void queueImageCacheOperation(async () => {
          if (!imageCacheAvailable) return;
          await imageCacheDeleteRecord(key);
          state.imageCache.delete(key);
        }).catch((error) => {
          toast(`本地图片缓存删除失败（${describeImageCacheError(error)}）。刷新后这张图片可能仍会恢复；可重试或点“清除本地图片缓存”。`, "warn");
        });
      }
      resetNgaImageFetchSummary();
      renderImageBindings();
      renderInspector();
      renderTimeline();
      drawNow();
      toast(`已清除图片 {{${assetId}}} 的本地绑定。`, "info");
    }
  });

  // 右栏事件委托：任何操作先暂停播放，避免自动换镜覆盖正在编辑的镜头。
  inspectorBody.addEventListener("pointerdown", pausePlayback);
  inspectorBody.addEventListener("focusin", pausePlayback);
  inspectorBody.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "reveal-source") {
      const node = nodeById(event.target.closest("[data-node-id]")?.dataset.nodeId);
      if (node) revealSourceForNode(node);
      return;
    }
    if (action === "auto-duration") {
      const node = nodeById(state.selectedId);
      if (!node) return;
      recordEdit((project) => { nodeByIdIn(project, node.id).duration = null; }, { coalesceKey: null });
      toast(`已恢复自动估算：${autoDuration(node).toFixed(1)} 秒。`, "info");
    }
  });
  inspectorBody.addEventListener("input", (event) => {
    const el = event.target;
    const node = nodeById(state.selectedId);
    if (el.matches('[data-cover-field]')) {
      const field = el.dataset.coverField;
      recordEdit((project) => {
        if (field === "kicker") project.cover.kicker = el.value;
        else project[field] = el.value;
      }, { light: true, coalesceKey: `cover:${field}` });
      return;
    }
    if (el.matches('[data-field="coverDuration"]')) {
      const value = Number(el.value);
      recordEdit((project) => { project.cover.duration = value; }, { light: true, coalesceKey: "cover:duration" });
      $(".duration-value").textContent = `${value.toFixed(1)} 秒`;
      return;
    }
    if (!node) return;
    if (el.matches('[data-field="text"]')) {
      recordEdit((project) => {
        const target = nodeByIdIn(project, node.id);
        target.text = el.value;
        target.edited = true;
      }, { light: true, coalesceKey: `text:${node.id}` });
      return;
    }
    if (el.matches('[data-field="duration"]')) {
      const value = Number(el.value);
      recordEdit((project) => { nodeByIdIn(project, node.id).duration = value; }, { light: true, coalesceKey: `duration:${node.id}` });
      const control = el.closest(".duration-control");
      control.querySelector(".duration-value").textContent = `${value.toFixed(1)} 秒`;
      control.querySelector(".duration-auto")?.removeAttribute("hidden");
      el.closest(".field-group").querySelector(".duration-mode").textContent = "手动设定";
    }
  });
  inspectorBody.addEventListener("change", (event) => {
    const el = event.target;
    const node = nodeById(state.selectedId);
    if (el.matches('[data-cover-field], [data-field="coverDuration"]')) {
      renderAll();
      return;
    }
    if (!node) return;
    if (el.matches('[data-field="text"], [data-field="duration"]')) {
      renderAll();
      return;
    }
    if (el.matches('[data-field="kind"]')) {
      const kind = el.value;
      pausePlayback();
      recordEdit((project) => {
        const target = nodeByIdIn(project, node.id);
        target.kind = kind;
        if (kind === "narrative") {
          target.speaker = null;
          target.speakerId = null;
          target.expression = "neutral";
        } else if (!target.speaker) {
          target.speaker = "年糕";
          target.speakerId = "niangao";
        }
      });
      toast(kind === "dialogue" ? "已改为对白：增加了说话人名牌，并启用演示立绘焦点。" : "已改为叙事：收起了说话人名牌，用画外字幕呈现。", "info");
      return;
    }
    if (el.matches('[data-field="speaker"]')) {
      const speaker = el.value;
      pausePlayback();
      recordEdit((project) => {
        const target = nodeByIdIn(project, node.id);
        target.speaker = speaker;
        target.speakerId = SPEAKERS[speaker]?.id || null;
        const knownExpression = EXPRESSIONS.some((e) => e.id === target.expression);
        if (!knownExpression) target.expression = "neutral";
      });
      return;
    }
    if (el.matches('[data-field="scene"], [data-field="expression"]')) {
      const field = el.dataset.field;
      recordEdit((project) => {
        const target = nodeByIdIn(project, node.id);
        target[field] = el.value;
        if (field === "scene") {
          const background = BACKGROUNDS.find((b) => b.id === el.value);
          if (background) target.sceneName = background.label;
        }
      });
      return;
    }
    if (el.matches('[data-field="onScreen"]')) {
      pausePlayback();
      const checked = el.checked;
      recordEdit((project) => { nodeByIdIn(project, node.id).onScreen = checked; });
      if (checked) {
        const shot = shotForNode(node.id);
        if (shot) {
          selectShot(shot);
          toast(node.kind === "aside" ? "这篇手记已放到片尾，以信纸样式上屏。" : "这一段已重新进入成片。", "success");
        }
      } else {
        toast("这一段已从成片略过；仍可在时间线的场外卡片里点回来。", "info");
      }
    }
  });
  inspectorBody.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("textarea")) {
      event.target.blur();
    }
  });

  $("#exportButton").addEventListener("click", openExportModal);
  $("#exportClose").addEventListener("click", closeExportModal);
  $("#exportCancel").addEventListener("click", closeExportModal);
  $("#exportAgain").addEventListener("click", closeExportModal);
  $("#exportRetryCancel").addEventListener("click", closeExportModal);
  $("#exportStart").addEventListener("click", startExport);
  $("#exportRetry").addEventListener("click", () => {
    state.exportBusy = false;
    startExport();
  });
  $("#exportModal").addEventListener("pointerdown", (event) => {
    if (event.target === $("#exportModal")) closeExportModal();
  });
  window.addEventListener("beforeunload", () => {
    if (!state.exportBusy) saveLocalNow();
  });
  window.addEventListener("keydown", (event) => {
    if (!$("#exportModal").hidden) {
      if (event.key === "Escape") closeExportModal();
      return;
    }
    if (!$("#linkImportDialog").hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeNgaLinkDialog();
      }
      return;
    }
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === "z") {
      if (typing) return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && event.key.toLowerCase() === "y") {
      if (typing) return;
      event.preventDefault();
      redo();
      return;
    }
    if (typing) return;
    if (event.code === "Space") {
      event.preventDefault();
      togglePlayback();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepShot(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepShot(1);
    } else if (event.key === "Home") {
      event.preventDefault();
      goToStart();
    }
  });
}

function nodeByIdIn(project, id) {
  return project.nodes.find((n) => n.id === id);
}

function init() {
  bindEvents();
  let restored = false;
  let project = loadSaved();
  if (project) {
    restored = true;
  } else {
    project = parseSource(DEMO_TEXT, { style: "novel" });
  }
  state.project = normalizeProject(project);
  state.timeline = deriveTimeline(state.project);
  state.selectedId = preferredNodeId(state.project);
  const shot = state.selectedId ? shotForNode(state.selectedId) : state.timeline.shots[0];
  state.time = shot ? revealTimeForShot(shot) : 1.3;
  state.currentShotId = shotAt(state.timeline, state.time).id;
  sourceInput.value = state.project.source?.text || DEMO_TEXT;
  updateSourceCount();
  renderAll();
  if (restored) {
    $("#saveStatus").textContent = "已恢复上次保存在这台电脑的浏览器项目";
  }
  // init 仍同步完成首屏 renderAll；IndexedDB 的 getAll 在后台完成后只追补尚无绑定的 asset。
  void initImageCache();
}

init();
