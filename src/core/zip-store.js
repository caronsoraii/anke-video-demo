// 零依赖 standard ZIP store（method 0）纯模块：不压缩、不用 Zip64、不发网络请求。
// 浏览器与 Node 通用；buildStoredZipBlob 才使用 Blob，其余只用 TextEncoder/DataView。
// 条目名必须纯 ASCII（不设 UTF-8 flag bit 11）；CRC32 可按 1 MiB 分块连续 feed。

const LOCAL_HEADER_SIG = 0x04034b50;
const CENTRAL_HEADER_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;
const VERSION_NEEDED = 20;
const MAX_UINT16 = 0xffff;
const MAX_UINT32 = 0xffffffff;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
    table[i] = value >>> 0;
  }
  return table;
})();

function asBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  throw new TypeError("ZIP 字节数据只接受 Uint8Array、ArrayBuffer 或其它 ArrayBuffer 视图");
}

function isBlobLike(data) {
  return typeof Blob !== "undefined" && data instanceof Blob;
}

/** 连续 feed CRC32：previous 传上一块的结果（首块传 0），返回累计 CRC32（无符号 32 位）。 */
export function crc32Update(previous, chunk) {
  let crc = ((Number(previous) >>> 0) ^ 0xffffffff) >>> 0;
  const bytes = asBytes(chunk);
  for (let i = 0; i < bytes.length; i += 1) {
    crc = (CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** 一次算完的 CRC32（IEEE，多项式 0xEDB88320 反射形式）；空输入返回 0。 */
export function crc32(data) {
  return crc32Update(0, data);
}

/** ZIP 条目名安全校验：纯可打印 ASCII、相对路径、无反斜杠/盘符/空段/./..，并挡住 Windows 非法字符。 */
export function validateZipEntryName(name) {
  if (typeof name !== "string" || name.length === 0) throw new Error("ZIP 条目名必须是非空字符串");
  if (!/^[\x20-\x7e]+$/.test(name)) throw new Error(`ZIP 条目名只能使用可打印 ASCII：${JSON.stringify(name)}`);
  if (name.includes("\\")) throw new Error(`ZIP 条目名不能含反斜杠：${JSON.stringify(name)}`);
  if (name.startsWith("/")) throw new Error(`ZIP 条目名不能是绝对路径：${JSON.stringify(name)}`);
  if (/^[A-Za-z]:/.test(name)) throw new Error(`ZIP 条目名不能带盘符：${JSON.stringify(name)}`);
  if (/[<>:"|?*]/.test(name)) throw new Error(`ZIP 条目名含 Windows 非法字符：${JSON.stringify(name)}`);
  for (const part of name.split("/")) {
    if (!part || part === "." || part === "..") throw new Error(`ZIP 条目名不能含空段或 . / .. 路径段：${JSON.stringify(name)}`);
  }
  return name;
}

function dosDateTime(value) {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  const usable = Number.isNaN(date.getTime()) ? new Date() : date;
  const year = Math.min(2107, Math.max(1980, usable.getFullYear()));
  return {
    time: ((usable.getHours() & 0x1f) << 11) | ((usable.getMinutes() & 0x3f) << 5) | ((usable.getSeconds() >>> 1) & 0x1f),
    date: ((year - 1980) << 9) | ((usable.getMonth() + 1) << 5) | usable.getDate()
  };
}

function byteLengthOf(data) {
  if (data instanceof ArrayBuffer) return data.byteLength;
  if (ArrayBuffer.isView(data)) return data.byteLength;
  if (isBlobLike(data)) return data.size;
  return null;
}

/**
 * entries: [{ name, data, size?, crc32? }]
 * data 可为 Uint8Array/ArrayBuffer/Blob；Blob 必须由调用方先用 file.slice 分块算好 size 与 crc32
 * （本函数对 Blob 不做同步读取）。返回可直接传给 new Blob(parts) 的 parts 数组，
 * 其中每个图片条目只放原 data 引用，不复制整张图的字节到 JS 内存。
 */
export function buildStoredZipParts(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError("ZIP entries 必须是数组");
  if (entries.length > MAX_UINT16) throw new Error("ZIP 条目数超过 65535，超出无 Zip64 的支持上限");
  const { time, date } = dosDateTime(options.date);
  const names = new Set();
  const prepared = entries.map((entry) => {
    const name = validateZipEntryName(entry?.name);
    if (names.has(name)) throw new Error(`ZIP 条目名重复：${name}`);
    names.add(name);
    const data = entry?.data;
    const actualSize = byteLengthOf(data);
    if (actualSize === null) throw new TypeError(`ZIP 条目 ${name} 的 data 必须是 Uint8Array、ArrayBuffer 或 Blob`);
    const blob = isBlobLike(data);
    let size;
    if (Number.isFinite(entry.size)) size = entry.size;
    else if (!blob) size = actualSize;
    else throw new Error(`ZIP 条目 ${name} 是 Blob，必须先分块算好 size 与 crc32 再传入`);
    if (!Number.isInteger(size) || size !== actualSize) throw new Error(`ZIP 条目 ${name} 的 size 与其数据长度不一致`);
    if (size > MAX_UINT32) throw new Error(`ZIP 条目 ${name} 过大，超出无 Zip64 的 4 GiB 上限`);
    let crc;
    if (Number.isFinite(entry.crc32)) crc = Number(entry.crc32) >>> 0;
    else if (!blob) crc = crc32(data);
    else throw new Error(`ZIP 条目 ${name} 是 Blob，必须先分块算好 crc32 再传入`);
    const nameBytes = textEncoder.encode(name);
    if (nameBytes.length > MAX_UINT16) throw new Error(`ZIP 条目名过长：${name}`);
    return { name, nameBytes, data, size, crc32: crc };
  });

  const parts = [];
  const offsets = [];
  let offset = 0;
  for (const entry of prepared) {
    if (offset + 30 + entry.nameBytes.length + entry.size > MAX_UINT32) {
      throw new Error("ZIP 总大小超出无 Zip64 的 4 GiB 上限，未生成");
    }
    offsets.push(offset);
    const header = new Uint8Array(30 + entry.nameBytes.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, LOCAL_HEADER_SIG, true);
    view.setUint16(4, VERSION_NEEDED, true);
    view.setUint16(6, 0, true);
    view.setUint16(8, 0, true);
    view.setUint16(10, time, true);
    view.setUint16(12, date, true);
    view.setUint32(14, entry.crc32, true);
    view.setUint32(18, entry.size, true);
    view.setUint32(22, entry.size, true);
    view.setUint16(26, entry.nameBytes.length, true);
    view.setUint16(28, 0, true);
    header.set(entry.nameBytes, 30);
    parts.push(header, entry.data);
    offset += header.length + entry.size;
  }

  const centralStart = offset;
  const centralParts = [];
  let centralSize = 0;
  for (let i = 0; i < prepared.length; i += 1) {
    const entry = prepared[i];
    const header = new Uint8Array(46 + entry.nameBytes.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, CENTRAL_HEADER_SIG, true);
    view.setUint16(4, VERSION_NEEDED, true);
    view.setUint16(6, VERSION_NEEDED, true);
    view.setUint16(8, 0, true);
    view.setUint16(10, 0, true);
    view.setUint16(12, time, true);
    view.setUint16(14, date, true);
    view.setUint32(16, entry.crc32, true);
    view.setUint32(20, entry.size, true);
    view.setUint32(24, entry.size, true);
    view.setUint16(28, entry.nameBytes.length, true);
    view.setUint16(30, 0, true);
    view.setUint16(32, 0, true);
    view.setUint16(34, 0, true);
    view.setUint16(36, 0, true);
    view.setUint32(38, 0, true);
    view.setUint32(42, offsets[i], true);
    header.set(entry.nameBytes, 46);
    centralParts.push(header);
    centralSize += header.length;
  }
  if (centralStart + centralSize > MAX_UINT32) throw new Error("ZIP 总大小超出无 Zip64 的 4 GiB 上限，未生成");

  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, EOCD_SIG, true);
  eocdView.setUint16(4, 0, true);
  eocdView.setUint16(6, 0, true);
  eocdView.setUint16(8, prepared.length, true);
  eocdView.setUint16(10, prepared.length, true);
  eocdView.setUint32(12, centralSize, true);
  eocdView.setUint32(16, centralStart, true);
  eocdView.setUint16(20, 0, true);
  return [...parts, ...centralParts, eocd];
}

/** 用 Blob parts 拼成 application/zip；图片条目保留原 File/Blob 引用，不整体读入 JS 内存。 */
export function buildStoredZipBlob(entries, options = {}) {
  const parts = buildStoredZipParts(entries, options);
  return new Blob(parts, { type: options.type || "application/zip" });
}

/** 同步小数据构建：entries 的 data 可为 Uint8Array/ArrayBuffer/字符串；返回 Uint8Array。 */
export function buildStoredZip(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError("ZIP entries 必须是数组");
  const normalized = entries.map((entry) => {
    if (typeof entry?.data === "string") return { ...entry, data: textEncoder.encode(entry.data) };
    if (isBlobLike(entry?.data)) throw new TypeError("buildStoredZip 只同步处理字节；Blob 条目请用 buildStoredZipBlob");
    return entry;
  });
  const parts = buildStoredZipParts(normalized, options);
  let total = 0;
  for (const part of parts) {
    const length = byteLengthOf(part);
    if (length === null) throw new TypeError("buildStoredZip 只接受字节 parts");
    total += length;
  }
  const output = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    const bytes = asBytes(part);
    output.set(bytes, cursor);
    cursor += bytes.byteLength;
  }
  return output;
}

/**
 * 自写解析（校验用）：只接受 method 0 的标准 ZIP；逐条校验 local header、CRC32、大小与名字。
 * 返回 { entries: [{ name, data, size, crc32, method, flags, offset }] }；data 为独立的 Uint8Array 副本。
 */
export function parseStoredZip(input) {
  const bytes = asBytes(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 22) throw new Error("不是有效的 ZIP：文件过短");
  let eocdAt = -1;
  const minSearch = Math.max(0, bytes.byteLength - 22 - MAX_UINT16);
  for (let i = bytes.byteLength - 22; i >= minSearch; i -= 1) {
    if (view.getUint32(i, true) === EOCD_SIG && view.getUint16(i + 20, true) === bytes.byteLength - i - 22) {
      eocdAt = i;
      break;
    }
  }
  if (eocdAt < 0) throw new Error("不是有效的 ZIP：找不到中央目录结束记录");
  const disk = view.getUint16(eocdAt + 4, true);
  const cdDisk = view.getUint16(eocdAt + 6, true);
  const countOnDisk = view.getUint16(eocdAt + 8, true);
  const count = view.getUint16(eocdAt + 10, true);
  const cdSize = view.getUint32(eocdAt + 12, true);
  const cdOffset = view.getUint32(eocdAt + 16, true);
  if (disk !== 0 || cdDisk !== 0 || countOnDisk !== count) throw new Error("不支持多卷 ZIP");
  if (cdOffset + cdSize > eocdAt) throw new Error("ZIP 中央目录越界");
  const entries = [];
  const seenNames = new Set();
  let cursor = cdOffset;
  for (let i = 0; i < count; i += 1) {
    if (cursor + 46 > eocdAt || view.getUint32(cursor, true) !== CENTRAL_HEADER_SIG) {
      throw new Error(`ZIP 中央目录第 ${i + 1} 条损坏`);
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const crc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    if (flags & 0x0001) throw new Error("不支持加密 ZIP");
    if (method !== 0) throw new Error(`只支持 store（method 0）ZIP，第 ${i + 1} 条是 method ${method}`);
    if (compressedSize !== uncompressedSize) throw new Error(`store 条目的压缩/未压缩大小不一致：第 ${i + 1} 条`);
    const nameStart = cursor + 46;
    if (nameStart + nameLen + extraLen + commentLen > eocdAt) throw new Error("ZIP 中央目录条目越界");
    const nameBytes = bytes.subarray(nameStart, nameStart + nameLen);
    let name;
    try {
      name = textDecoder.decode(nameBytes);
    } catch {
      throw new Error("ZIP 条目名不是有效的 UTF-8");
    }
    // 读取侧安全校验：外部 zip 不受写侧 buildStoredZip 约束，这里逐名拦截穿越/非 ASCII/空段等。
    validateZipEntryName(name);
    if (seenNames.has(name)) throw new Error(`ZIP 条目名重复：${name}`);
    seenNames.add(name);
    if (localOffset + 30 > cdOffset || view.getUint32(localOffset, true) !== LOCAL_HEADER_SIG) {
      throw new Error(`ZIP 本地文件头损坏：${name}`);
    }
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localCrc = view.getUint32(localOffset + 14, true);
    const localCompressed = view.getUint32(localOffset + 18, true);
    const localUncompressed = view.getUint32(localOffset + 22, true);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const localNameStart = localOffset + 30;
    const dataStart = localNameStart + localNameLen + localExtraLen;
    if (localNameStart + localNameLen > cdOffset || localNameLen !== nameLen) throw new Error(`ZIP 本地文件名长度不一致：${name}`);
    const localName = bytes.subarray(localNameStart, localNameStart + localNameLen);
    if (localName.length !== nameBytes.length || localName.some((byte, index) => byte !== nameBytes[index])) {
      throw new Error(`ZIP 本地文件名与中央目录不一致：${name}`);
    }
    if (localFlags !== flags || localMethod !== method || localCrc !== crc ||
        localCompressed !== compressedSize || localUncompressed !== uncompressedSize) {
      throw new Error(`ZIP 本地文件头与中央目录不一致：${name}`);
    }
    if (dataStart + compressedSize > cdOffset) throw new Error(`ZIP 条目数据越界：${name}`);
    const data = bytes.slice(dataStart, dataStart + compressedSize);
    const actualCrc = crc32(data);
    if (actualCrc !== crc) throw new Error(`ZIP 条目 ${name} 的 CRC32 校验失败`);
    entries.push({ name, data, size: uncompressedSize, crc32: crc, method, flags, offset: localOffset });
    cursor = nameStart + nameLen + extraLen + commentLen;
  }
  if (cursor !== cdOffset + cdSize) throw new Error("ZIP 中央目录大小与条目不一致");
  return { entries };
}
