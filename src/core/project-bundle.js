// W7e 带图项目包（.zip 导出）的纯规划函数：无 DOM、无文件读取、不发网络请求。
// 只根据入口同步传入的项目与绑定快照做决定；调用方随后异步分块读图/算 CRC 时不再读 state。
import { imageMatchKey } from "./image-bindings.js";

export const BUNDLE_FORMAT = "dice-reel.bundle/1";
export const BUNDLE_ROOT_DIR = "dice-reel-bundle";
export const BUNDLE_PROJECT_PATH = `${BUNDLE_ROOT_DIR}/project.json`;
export const BUNDLE_MANIFEST_PATH = `${BUNDLE_ROOT_DIR}/manifest.json`;
export const BUNDLE_ASSETS_DIR = `${BUNDLE_ROOT_DIR}/assets`;
export const BUNDLE_MAX_IMAGE_BYTES = 400 * 1024 * 1024;

export const BUNDLE_IMAGE_EXTENSIONS = Object.freeze(["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "avif", "ico", "tif", "tiff"]);
const ALLOWED_EXTENSIONS = new Set(BUNDLE_IMAGE_EXTENSIONS);

const MIME_EXTENSIONS = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/pjpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
  ["image/bmp", "bmp"],
  ["image/x-ms-bmp", "bmp"],
  ["image/svg+xml", "svg"],
  ["image/avif", "avif"],
  ["image/x-icon", "ico"],
  ["image/vnd.microsoft.icon", "ico"],
  ["image/tiff", "tif"],
  ["image/x-tiff", "tif"]
]);

/** 8 位小写十六进制 FNV-1a 32 位哈希；长 key 截断时对原 key 的 UTF-8 字节计算。 */
export function fnv1a32Hex(value) {
  const bytes = new TextEncoder().encode(String(value ?? ""));
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * 安全化 asset 条目名中的 key：只保留 ASCII [a-z0-9._-]，其它→_，连续 _→单个 _，
 * 连续 .. 消除，去首尾 ._-，空→image，超过 64 字符→前 55 + "-" + 原 key 的 FNV-1a 8 位 hex。
 * 本来就能被 W7a 匹配的普通 key（小写安全字符、无 ..、≤64）必须原样保留。
 */
export function safeBundleKey(key) {
  const original = typeof key === "string" ? key : key == null ? "" : String(key);
  let safe = original
    .replace(/[^a-z0-9._-]/g, "_")
    .replace(/\.{2,}/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[._-]+|[._-]+$/g, "");
  if (!safe) safe = "image";
  if (safe.length > 64) safe = `${safe.slice(0, 55)}-${fnv1a32Hex(original)}`;
  return safe;
}

/** 扩展名 fallback 顺序：file.type → 原文件名扩展名 → .bin；白名单外一律 .bin。最终小写 ASCII。 */
export function bundleImageExtension(type, originalName) {
  const mime = String(type ?? "").split(";")[0].trim().toLowerCase();
  const fromMime = MIME_EXTENSIONS.get(mime);
  if (fromMime && ALLOWED_EXTENSIONS.has(fromMime)) return fromMime;
  const baseName = String(originalName ?? "").split(/[\\/]/).pop() || "";
  const match = /\.([A-Za-z0-9]+)$/.exec(baseName);
  const fromName = match ? match[1].toLowerCase() : "";
  return ALLOWED_EXTENSIONS.has(fromName) ? fromName : "bin";
}

/** 外层下载文件名：标题净化口径与「保存项目」的 JSON 一致，前缀固定。 */
export function bundleDownloadName(title) {
  const safe = String(title || "未命名安科").replace(/[\\/:*?"<>|]/g, " ").trim() || "未命名安科";
  return `骰幕素材包-${safe}.zip`;
}

function bundleAssetPath(assetId, key, extension) {
  return `${BUNDLE_ASSETS_DIR}/${assetId}-${safeBundleKey(key)}.${extension}`;
}

function tooLargeError(totalBytes) {
  const megabytes = (totalBytes / (1024 * 1024)).toFixed(1);
  const error = new Error(`带图项目包内图片合计约 ${megabytes} MB，超过 400 MB 上限，未生成项目包；请减少图片绑定后重试。`);
  error.code = "bundle-too-large";
  return error;
}

/**
 * 纯函数规划：同步遍历 project.nodes 的图片节点（按首次出现、同 assetId 去重），结合绑定快照：
 * - 非 broken 且有 file 的绑定 → assets（manifest 字段）与 files（原始 File/Blob 引用）；
 * - 否则进入 missing：未绑定 / 解码失败 / 无本地文件，每个 assetId 只列一次；
 * - 入包图片 size 合计 > 400 MiB → 抛错（构建前拒绝，未生成）。
 * 不修改 project 或 bindings；除了同步读取冻结的原始值外，返回值不引用 project。
 */
export function createBundlePlan({ project, bindings }) {
  const nodes = Array.isArray(project?.nodes) ? project.nodes : [];
  const projectAssets = Array.isArray(project?.assets) ? project.assets : [];
  const assetsById = new Map(projectAssets.map((asset) => [asset?.id, asset]));
  const bindingMap = bindings instanceof Map ? bindings : new Map(Object.entries(bindings || {}));
  const seen = new Set();
  const assets = [];
  const missing = [];
  const files = [];
  const usedPaths = new Set();
  let totalBytes = 0;

  for (const node of nodes) {
    if (node?.kind !== "image" || !node.assetId || seen.has(node.assetId)) continue;
    const id = node.assetId;
    if (typeof id !== "string" || !/^[0-9]{3}$/.test(id)) {
      throw new Error(`图片节点 assetId ${JSON.stringify(id)} 不符合 000–999，未生成项目包。`);
    }
    seen.add(id);
    const asset = assetsById.get(id);
    const key = imageMatchKey(asset?.src);
    const src = typeof asset?.src === "string" ? asset.src : "";
    const binding = bindingMap.get(id);
    if (!binding) {
      missing.push({ id, key, reason: "未绑定" });
      continue;
    }
    if (binding.broken) {
      missing.push({ id, key, reason: "解码失败" });
      continue;
    }
    const file = binding.file;
    if (!file) {
      missing.push({ id, key, reason: "无本地文件" });
      continue;
    }
    const size = file.size;
    if (!Number.isFinite(size) || size < 0) throw new Error(`图片 {{${id}}} 的文件大小无效，未生成项目包。`);
    const originalName = (typeof binding.name === "string" && binding.name) || (typeof file.name === "string" && file.name) || "本地图片";
    const type = (typeof file.type === "string" && file.type) || (typeof binding.type === "string" ? binding.type : "");
    const extension = bundleImageExtension(type, originalName);
    const path = bundleAssetPath(id, key, extension);
    if (usedPaths.has(path)) throw new Error(`生成项目包失败：资源条目路径重复（${path}），未生成项目包。`);
    usedPaths.add(path);
    assets.push({ id, key, path, originalName, type, size, src });
    files.push({ id, path, file });
    totalBytes += size;
  }

  if (totalBytes > BUNDLE_MAX_IMAGE_BYTES) throw tooLargeError(totalBytes);
  return {
    project: {
      schema: typeof project?.schema === "string" ? project.schema : "",
      title: typeof project?.title === "string" ? project.title : ""
    },
    assets,
    missing,
    files,
    totalBytes
  };
}

/** 生成 manifest（新对象、新数组）；createdAt 由调用方在入口同步捕获后传入。 */
export function createBundleManifest(plan, createdAt = new Date().toISOString()) {
  return {
    format: BUNDLE_FORMAT,
    createdAt,
    project: { schema: plan.project.schema, title: plan.project.title },
    assets: plan.assets.map((asset) => ({ ...asset })),
    missing: plan.missing.map((item) => ({ ...item }))
  };
}
