// W7e 带图项目包（.zip 导出）与 W7f 读取侧校验的纯函数：无 DOM、无文件读取、不发网络请求。
// 导出只根据入口同步传入的项目与绑定快照做决定；导入只校验内存里的 ZIP 条目与 JSON，不落磁盘。
import { imageMatchKey } from "./image-bindings.js";
import { validateProject } from "./project-validation.mjs";
import { parseStoredZip, validateZipEntryName } from "./zip-store.js";

export const BUNDLE_FORMAT = "dice-reel.bundle/1";
export const BUNDLE_ROOT_DIR = "dice-reel-bundle";
export const BUNDLE_PROJECT_PATH = `${BUNDLE_ROOT_DIR}/project.json`;
export const BUNDLE_MANIFEST_PATH = `${BUNDLE_ROOT_DIR}/manifest.json`;
export const BUNDLE_ASSETS_DIR = `${BUNDLE_ROOT_DIR}/assets`;
export const BUNDLE_MAX_IMAGE_BYTES = 400 * 1024 * 1024;
export const BUNDLE_MAX_ARCHIVE_BYTES = 512 * 1024 * 1024;
export const BUNDLE_MAX_ARCHIVE_ENTRIES = 2000;
export const BUNDLE_MAX_PROJECT_JSON_BYTES = 64 * 1024 * 1024;
export const BUNDLE_MAX_MANIFEST_JSON_BYTES = 4 * 1024 * 1024;
export const BUNDLE_LARGE_ARCHIVE_BYTES = 200 * 1024 * 1024;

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

/* ===================== W7f 导入带图项目包：读取侧全量校验（纯函数） ===================== */

function isPlainRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function bundleBytesOf(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw new TypeError("带图项目包字节数据只接受 Uint8Array、ArrayBuffer 或其它 ArrayBuffer 视图");
}

/** file.size 在 arrayBuffer() 之前先拦：> 512 MiB 直接拒（纯函数，便于单测边界）。 */
export function assertBundleArchiveSize(byteLength) {
  if (typeof byteLength !== "number" || !Number.isFinite(byteLength) || byteLength < 0) {
    throw new Error("带图项目包文件大小未知，无法导入");
  }
  if (byteLength > BUNDLE_MAX_ARCHIVE_BYTES) {
    throw new Error("带图项目包超过 512 MB 上限，无法导入");
  }
}

/** 递归扫描任意层级的对象键名；只认键名严格等于 imageData 的属性（字符串值一律不算）。 */
function findImageDataPath(root) {
  const stack = [{ value: root, path: "project" }];
  while (stack.length > 0) {
    const { value, path } = stack.pop();
    if (Array.isArray(value)) {
      for (let i = value.length - 1; i >= 0; i -= 1) stack.push({ value: value[i], path: `${path}[${i}]` });
    } else if (isPlainRecord(value)) {
      for (const key of Object.keys(value)) {
        if (key === "imageData") return `${path}.${key}`;
        stack.push({ value: value[key], path: `${path}.${key}` });
      }
    }
  }
  return null;
}

function parseBundleJson(data, label) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    throw new Error(`${label} 不是有效的 UTF-8 文本`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} 不是合法的 JSON`);
  }
}

function issueSummary(issues, limit = 2) {
  return issues.slice(0, limit).map((item) => `${item.path}：${item.message}`).join("；");
}

/**
 * 校验并映射已解析的 ZIP 条目（parseStoredZip 的 entries）。
 * 任何硬错直接 throw（不修改入参）；通过时返回 { project, manifest, imports, warnings, extras, counts }。
 * 第 1–4 步（大小/条目名/重复/JSON/映射）全部发生在调用方触碰 state 之前。
 */
export function validateBundle(entries) {
  if (!Array.isArray(entries)) throw new Error("带图项目包条目列表无效");
  if (entries.length > BUNDLE_MAX_ARCHIVE_ENTRIES) {
    throw new Error(`带图项目包条目过多（${entries.length} 条，上限 ${BUNDLE_MAX_ARCHIVE_ENTRIES} 条）`);
  }
  const warnings = [];
  const byName = new Map();
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const name = entry?.name;
    try {
      validateZipEntryName(name);
    } catch (error) {
      throw new Error(`第 ${index + 1} 个条目名无效：${error.message}`);
    }
    if (byName.has(name)) throw new Error(`带图项目包条目名重复：${name}`);
    if (!(entry?.data instanceof Uint8Array)) throw new Error(`条目 ${name} 的字节数据无效`);
    byName.set(name, { name, data: entry.data });
  }

  const projectEntry = byName.get(BUNDLE_PROJECT_PATH);
  if (!projectEntry) throw new Error(`带图项目包缺少 ${BUNDLE_PROJECT_PATH}`);
  const manifestEntry = byName.get(BUNDLE_MANIFEST_PATH);
  if (!manifestEntry) throw new Error(`带图项目包缺少 ${BUNDLE_MANIFEST_PATH}`);
  if (projectEntry.data.byteLength > BUNDLE_MAX_PROJECT_JSON_BYTES) {
    throw new Error(`project.json 解压后超过 64 MiB 上限（${projectEntry.data.byteLength} 字节）`);
  }
  if (manifestEntry.data.byteLength > BUNDLE_MAX_MANIFEST_JSON_BYTES) {
    throw new Error(`manifest.json 解压后超过 4 MiB 上限（${manifestEntry.data.byteLength} 字节）`);
  }

  const project = parseBundleJson(projectEntry.data, BUNDLE_PROJECT_PATH);
  const manifest = parseBundleJson(manifestEntry.data, BUNDLE_MANIFEST_PATH);
  if (!isPlainRecord(project)) throw new Error("project.json 顶层必须是对象");
  if (!isPlainRecord(manifest)) throw new Error("manifest.json 顶层必须是对象");

  const manifestLabel = "manifest.json";
  if (manifest.format !== BUNDLE_FORMAT) throw new Error(`${manifestLabel} 的 format 必须是 “${BUNDLE_FORMAT}”`);
  if (typeof manifest.createdAt !== "string" || manifest.createdAt.length === 0) {
    throw new Error(`${manifestLabel} 缺少字符串 createdAt`);
  }
  if (!isPlainRecord(manifest.project) || typeof manifest.project.schema !== "string" ||
      typeof manifest.project.title !== "string") {
    throw new Error(`${manifestLabel} 的 project 必须是含字符串 schema/title 的对象`);
  }
  if (!Array.isArray(manifest.assets)) throw new Error(`${manifestLabel} 的 assets 必须是数组`);
  if (!Array.isArray(manifest.missing)) throw new Error(`${manifestLabel} 的 missing 必须是数组`);

  const forbiddenPath = findImageDataPath(project);
  if (forbiddenPath) throw new Error(`project.json 在 ${forbiddenPath} 含禁止的 imageData 字段`);

  const validation = validateProject(project);
  if (!validation.ok) {
    throw new Error(`project.json 校验失败：${issueSummary(validation.errors)}（共 ${validation.errors.length} 条）`);
  }
  for (const item of validation.warnings) warnings.push(`project.json 提示：${item.path}：${item.message}`);
  if (manifest.project.schema !== project.schema) {
    throw new Error(`${manifestLabel} 的 project.schema 与 project.json 的 schema 不一致`);
  }

  const projectTitle = typeof project.title === "string" ? project.title : "";
  if (manifest.project.title !== projectTitle) {
    warnings.push(`manifest.project.title 与 project.json 不一致（以 project.json 的《${projectTitle}》为准）`);
  }

  const projectAssetsById = new Map();
  for (const asset of Array.isArray(project.assets) ? project.assets : []) {
    if (isPlainRecord(asset) && typeof asset.id === "string") projectAssetsById.set(asset.id, asset);
  }
  const imageNodeIds = new Set();
  for (const node of project.nodes) {
    if (isPlainRecord(node) && node.kind === "image") imageNodeIds.add(node.assetId);
  }

  const imports = [];
  const manifestAssetIds = new Set();
  const manifestPaths = new Set();
  manifest.assets.forEach((item, index) => {
    const label = `manifest.assets[${index}]`;
    if (!isPlainRecord(item)) throw new Error(`${label} 必须是对象`);
    if (typeof item.id !== "string" || !/^[0-9]{3}$/.test(item.id)) {
      throw new Error(`${label}.id 必须是 000–999 的三位字符串`);
    }
    if (manifestAssetIds.has(item.id)) throw new Error(`${label}.id 重复：${item.id}`);
    manifestAssetIds.add(item.id);
    if (item.key !== null && typeof item.key !== "string") throw new Error(`${label}.key 必须是字符串或 null`);
    if (typeof item.path !== "string" || item.path.length === 0) throw new Error(`${label}.path 必须是非空字符串`);
    try {
      validateZipEntryName(item.path);
    } catch (error) {
      throw new Error(`${label}.path 不是安全的 ZIP 条目名：${error.message}`);
    }
    if (!item.path.startsWith(`${BUNDLE_ASSETS_DIR}/`)) {
      throw new Error(`${label}.path 必须在 ${BUNDLE_ASSETS_DIR}/ 下`);
    }
    const entry = byName.get(item.path);
    if (!entry) throw new Error(`${label}.path 在包内不存在：${item.path}`);
    manifestPaths.add(item.path);
    if (typeof item.originalName !== "string" || item.originalName.length === 0) {
      throw new Error(`${label}.originalName 必须是非空字符串`);
    }
    if (typeof item.type !== "string") throw new Error(`${label}.type 必须是字符串`);
    if (typeof item.src !== "string") throw new Error(`${label}.src 必须是字符串`);
    if (!Number.isInteger(item.size) || item.size < 0) throw new Error(`${label}.size 必须是非负整数`);
    if (item.size !== entry.data.byteLength) {
      throw new Error(`${label}.size 与条目字节数不一致（${item.size} ≠ ${entry.data.byteLength}）`);
    }
    const projectAsset = projectAssetsById.get(item.id);
    if (!projectAsset) warnings.push(`manifest.assets 的 ${item.id} 在 project.json 的 assets 中没有对应条目`);
    const projectSrc = typeof projectAsset?.src === "string" ? projectAsset.src : null;
    const expectedKey = imageMatchKey(projectSrc);
    if (item.key !== expectedKey) {
      throw new Error(`${label}.key 与 project.json 对应 asset 的 src 不一致`);
    }
    if (projectSrc !== null && item.src !== projectSrc) {
      warnings.push(`manifest.assets 的 ${item.id} 的 src 与 project.json 不一致（已忽略 manifest.src）`);
    }
    const bindable = imageNodeIds.has(item.id);
    if (!bindable) warnings.push(`manifest.assets 的 ${item.id} 在 project.json 中没有对应 image 节点，已忽略该图片`);
    imports.push({
      id: item.id,
      key: item.key,
      path: item.path,
      originalName: item.originalName,
      type: item.type,
      size: item.size,
      src: projectSrc ?? "",
      bytes: entry.data,
      bindable
    });
  });

  const knownPaths = new Set([BUNDLE_PROJECT_PATH, BUNDLE_MANIFEST_PATH, ...manifestPaths]);
  const extras = [...byName.keys()].filter((name) => !knownPaths.has(name));
  if (extras.length > 0) {
    const shown = extras.slice(0, 3).join("、");
    warnings.push(`包内有 ${extras.length} 个多余条目（未参与导入、不绑定、不写缓存）：${shown}${extras.length > 3 ? "……" : ""}`);
  }

  const missingIds = new Set();
  manifest.missing.forEach((item, index) => {
    const label = `manifest.missing[${index}]`;
    if (!isPlainRecord(item)) throw new Error(`${label} 必须是对象`);
    if (typeof item.id !== "string" || !/^[0-9]{3}$/.test(item.id)) {
      throw new Error(`${label}.id 必须是 000–999 的三位字符串`);
    }
    if (item.key !== null && typeof item.key !== "string") throw new Error(`${label}.key 必须是字符串或 null`);
    if (typeof item.reason !== "string" || item.reason.length === 0) throw new Error(`${label}.reason 必须是非空字符串`);
    if (missingIds.has(item.id)) warnings.push(`manifest.missing 的 id ${item.id} 重复`);
    missingIds.add(item.id);
    if (manifestAssetIds.has(item.id)) {
      warnings.push(`manifest.missing 的 ${item.id} 同时出现在 manifest.assets 中（以随包图片为准）`);
    }
    if (!imageNodeIds.has(item.id)) {
      warnings.push(`manifest.missing 的 ${item.id} 在 project.json 中没有对应 image 节点`);
    }
    const expectedKey = imageMatchKey(projectAssetsById.get(item.id)?.src);
    if (item.key !== expectedKey) {
      warnings.push(`manifest.missing 的 ${item.id} 的 key 与 project.json 的 src 不一致（以 project.json 为准）`);
    }
  });
  for (const id of imageNodeIds) {
    if (!manifestAssetIds.has(id) && !missingIds.has(id)) {
      warnings.push(`project.json 的图片 {{${id}}} 未出现在 manifest.assets 或 manifest.missing 中`);
    }
  }

  return {
    project,
    manifest,
    imports,
    warnings,
    extras,
    counts: {
      assets: manifest.assets.length,
      missing: manifest.missing.length,
      extras: extras.length,
      warnings: warnings.length
    }
  };
}

/** 完整读取入口：512 MiB 上限 → parseStoredZip（含逐名安全校验/重名/CRC）→ validateBundle。 */
export function validateBundleArchive(input) {
  const bytes = bundleBytesOf(input);
  assertBundleArchiveSize(bytes.byteLength);
  const parsed = parseStoredZip(bytes);
  return validateBundle(parsed.entries);
}
