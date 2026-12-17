import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { parseSource } from "../src/core/parser.mjs";
import { imageMatchKey } from "../src/core/image-bindings.js";
import {
  BUNDLE_ASSETS_DIR,
  BUNDLE_MANIFEST_PATH,
  BUNDLE_MAX_ARCHIVE_BYTES,
  BUNDLE_MAX_ARCHIVE_ENTRIES,
  BUNDLE_MAX_MANIFEST_JSON_BYTES,
  BUNDLE_MAX_PROJECT_JSON_BYTES,
  BUNDLE_PROJECT_PATH,
  assertBundleArchiveSize,
  createBundleManifest,
  createBundlePlan,
  safeBundleKey,
  validateBundle,
  validateBundleArchive
} from "../src/core/project-bundle.js";
import { buildStoredZip, crc32, parseStoredZip, validateZipEntryName } from "../src/core/zip-store.js";

const enc = new TextEncoder();
const NOW = "2026-12-17T12:00:00.000Z";
const SRC1 = "https://image.example/old/url-pic-abc123def456.png~tplv-x.webp";
const SRC2 = "https://image.example/old/55aa66bb-cc77-48dd-99ee-0011223344ff.jpg~tplv-x.webp";
const IMG_A = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4, 5]);
const IMG_B = new Uint8Array([137, 80, 78, 71, 9, 8, 7, 6, 5, 4, 3, 2, 1]);

const padId = (value) => String(value).padStart(3, "0");
const jsonBytes = (value) => enc.encode(JSON.stringify(value, null, 2));

function makeProject(count = 2, { srcs = [SRC1, SRC2], title = "W7f 往返自检" } = {}) {
  const lines = [`# ${title}`, "雾港的雨落了下来，街上没有人。"];
  for (let i = 0; i < count; i += 1) {
    lines.push(`{{img:${padId(i + 1)}}}`, `第 ${i + 1} 张图后面的正文段落。`);
  }
  const project = parseSource(lines.join("\n"));
  project.title = title;
  project.assets = Array.from({ length: count }, (_, i) => ({
    id: padId(i + 1),
    src: srcs[i],
    alt: "",
    width: null,
    height: null
  }));
  return project;
}

/** 走 W7e 的真实导出规划函数产包：project.json/manifest.json/图片条目字节与导出侧一致。 */
function makeBundle(project, specs) {
  const specById = new Map(specs.map((spec) => [spec.id, spec]));
  const bindings = new Map(specs.map((spec) => [spec.id, {
    name: spec.name,
    type: spec.type ?? "image/png",
    file: { name: spec.name, type: spec.type ?? "image/png", size: spec.bytes.byteLength }
  }]));
  const plan = createBundlePlan({ project, bindings });
  const manifest = createBundleManifest(plan, NOW);
  const entries = [
    { name: BUNDLE_PROJECT_PATH, data: jsonBytes(project) },
    { name: BUNDLE_MANIFEST_PATH, data: jsonBytes(manifest) },
    ...plan.assets.map((asset) => ({ name: asset.path, data: specById.get(asset.id).bytes }))
  ];
  return { plan, manifest, entries, zip: buildStoredZip(entries) };
}

/** 测试本地 raw ZIP builder：允许写侧 buildStoredZip 会拒的坏条目名/加密 flag/deflate，不动生产写侧。 */
function rawZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBytes = typeof entry.name === "string" ? Buffer.from(entry.name, "utf8") : Buffer.from(entry.name);
    const data = Buffer.from(entry.data);
    const crc = entry.crc ?? crc32(data);
    const flags = entry.flags ?? 0;
    const method = entry.method ?? 0;
    const compressedSize = entry.compressedSize ?? data.length;
    const uncompressedSize = entry.uncompressedSize ?? data.length;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc >>> 0, 14);
    local.writeUInt32LE(compressedSize, 18);
    local.writeUInt32LE(uncompressedSize, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc >>> 0, 16);
    central.writeUInt32LE(compressedSize, 20);
    central.writeUInt32LE(uncompressedSize, 24);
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
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(centralOffset, 16);
  eocd.writeUInt16LE(0, 20);
  return new Uint8Array(Buffer.concat([...locals, ...centrals, eocd]));
}

function withJsonEntry(entries, name, value) {
  const data = value instanceof Uint8Array ? value : typeof value === "string" ? enc.encode(value) : jsonBytes(value);
  return entries.map((entry) => (entry.name === name ? { ...entry, data } : entry));
}

const baseProject = makeProject();
const baseBundle = makeBundle(baseProject, [
  { id: "001", name: "甲.png", type: "image/png", bytes: IMG_A },
  { id: "002", name: "乙.png", type: "image/png", bytes: IMG_B }
]);
const baseEntries = () => baseBundle.entries.map((entry) => ({ name: entry.name, data: entry.data }));

test("W7f 恶意条目名：读取侧逐名拒路径穿越/非 ASCII/绝对路径/盘符/反斜杠/空段/./..（raw zip 绕过写侧）", () => {
  const badNames = [
    "../escape.txt",
    "dice-reel-bundle/../../escape.txt",
    "dice-reel-bundle/中文.png",
    "/etc/passwd",
    "C:/evil.png",
    "dice-reel-bundle/assets\\evil.png",
    "dice-reel-bundle//evil.png",
    "dice-reel-bundle/./evil.png",
    "dice-reel-bundle/assets/../evil.png",
    "dice-reel-bundle/a<b>.png"
  ];
  for (const badName of badNames) {
    const zip = rawZip([...baseEntries(), { name: badName, data: enc.encode("x") }]);
    assert.throws(() => parseStoredZip(zip), /ZIP 条目名/, `parseStoredZip 应拒 ${JSON.stringify(badName)}`);
    assert.throws(() => validateBundleArchive(zip), /条目名/, `validateBundleArchive 应拒 ${JSON.stringify(badName)}`);
    assert.throws(() => validateZipEntryName(badName));
  }
  // 同一 raw helper 配合法名字能通过，证明上面的拒绝不是 helper 写坏 ZIP 导致。
  const ok = validateBundleArchive(rawZip(baseEntries()));
  assert.equal(ok.counts.assets, 2);
  assert.equal(ok.imports.length, 2);
});

test("W7f 重名条目：parseStoredZip 直接拒，validateBundle 对直传 entries 也逐名/重名校验", () => {
  const duplicated = rawZip([...baseEntries(), { name: BUNDLE_PROJECT_PATH, data: enc.encode("{}") }]);
  assert.throws(() => parseStoredZip(duplicated), /重复/);
  assert.throws(() => validateBundleArchive(duplicated), /重复/);
  assert.equal(parseStoredZip(rawZip(baseEntries())).entries.length, 4);
  assert.equal(validateBundle(baseEntries()).imports.length, 2);
  const direct = baseEntries();
  assert.throws(() => validateBundle([...direct, { ...direct[2] }]), /重复/);
  assert.throws(() => validateBundle([...direct, { name: "../evil.txt", data: Uint8Array.of(1) }]), /条目名/);
  assert.throws(() => validateBundle([...direct, { name: "dice-reel-bundle/evil.txt", data: "不是字节" }]), /字节数据/);
});

test("W7f ZIP 结构：deflate/加密 flag/CRC 损坏/截断/local-central 不一致全部拒绝", () => {
  const entries = baseEntries();
  const deflated = rawZip(entries.map((entry, index) => (index === 2
    ? {
        ...entry,
        data: deflateRawSync(Buffer.from(entry.data)),
        method: 8,
        crc: crc32(entry.data),
        uncompressedSize: entry.data.length
      }
    : entry)));
  assert.throws(() => parseStoredZip(deflated), /method 8|只支持 store/);
  assert.throws(() => validateBundleArchive(deflated), /store|method/);

  assert.throws(() => parseStoredZip(rawZip(entries.map((entry) => ({ ...entry, flags: 1 })))), /加密/);
  assert.throws(() => validateBundleArchive(rawZip(entries.map((entry) => ({ ...entry, flags: 1 })))), /加密/);

  const crcBad = rawZip(entries.map((entry, index) => (index === 2 ? { ...entry, crc: crc32(entry.data) ^ 0xffffffff } : entry)));
  assert.throws(() => parseStoredZip(crcBad), /CRC32/);
  assert.throws(() => validateBundleArchive(crcBad), /CRC32/);

  const good = buildStoredZip(entries);
  assert.throws(() => parseStoredZip(good.slice(0, 20)), /过短/);
  assert.throws(() => parseStoredZip(good.slice(0, good.length - 9)), /ZIP/);
  assert.throws(() => validateBundleArchive(good.slice(0, good.length - 9)), /ZIP/);

  const localCrcBad = Uint8Array.from(good);
  localCrcBad[14] ^= 0xff;
  assert.throws(() => parseStoredZip(localCrcBad), /本地文件头与中央目录不一致/);
  assert.throws(() => validateBundleArchive(localCrcBad), /本地文件头/);
});

test("W7f 上限：zip 字节 >512 MiB、条目 >2000、project.json >64 MiB、manifest.json >4 MiB 直接拒", () => {
  assert.equal(BUNDLE_MAX_ARCHIVE_BYTES, 512 * 1024 * 1024);
  assert.equal(BUNDLE_MAX_ARCHIVE_ENTRIES, 2000);
  assert.equal(BUNDLE_MAX_PROJECT_JSON_BYTES, 64 * 1024 * 1024);
  assert.equal(BUNDLE_MAX_MANIFEST_JSON_BYTES, 4 * 1024 * 1024);
  assert.doesNotThrow(() => assertBundleArchiveSize(BUNDLE_MAX_ARCHIVE_BYTES));
  assert.throws(() => assertBundleArchiveSize(BUNDLE_MAX_ARCHIVE_BYTES + 1), /512 MB/);
  assert.throws(() => assertBundleArchiveSize(Number.NaN), /大小未知/);

  const tooMany = Array.from({ length: 2001 }, (_, index) => ({
    name: `dice-reel-bundle/extra-${index}.txt`,
    data: new Uint8Array(0)
  }));
  assert.throws(() => validateBundle(tooMany), /条目过多|2000/);

  const projectTooBig = [
    { name: BUNDLE_PROJECT_PATH, data: new Uint8Array(BUNDLE_MAX_PROJECT_JSON_BYTES + 1) },
    { name: BUNDLE_MANIFEST_PATH, data: enc.encode("{}") }
  ];
  assert.throws(() => validateBundle(projectTooBig), /project\.json.*64 MiB/);

  const manifestTooBig = [
    { name: BUNDLE_PROJECT_PATH, data: jsonBytes(baseProject) },
    { name: BUNDLE_MANIFEST_PATH, data: new Uint8Array(BUNDLE_MAX_MANIFEST_JSON_BYTES + 1) }
  ];
  assert.throws(() => validateBundle(manifestTooBig), /manifest\.json.*4 MiB/);
});

test("W7f manifest 结构硬错：缺 project/manifest、坏 JSON、非对象、format、assets/missing 类型与必填字段", () => {
  const entries = baseEntries();
  assert.throws(() => validateBundle(entries.filter((entry) => entry.name !== BUNDLE_PROJECT_PATH)), /缺少.*project\.json/);
  assert.throws(() => validateBundle(entries.filter((entry) => entry.name !== BUNDLE_MANIFEST_PATH)), /缺少.*manifest\.json/);
  assert.throws(() => validateBundleArchive(rawZip(entries.filter((entry) => entry.name !== BUNDLE_MANIFEST_PATH))), /缺少.*manifest\.json/);

  const zipWithManifest = (mutator) => {
    const manifest = structuredClone(baseBundle.manifest);
    mutator(manifest);
    return validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_MANIFEST_PATH, manifest)));
  };
  assert.throws(() => validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_MANIFEST_PATH, "{not json"))), /合法的 JSON/);
  assert.throws(() => validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_MANIFEST_PATH, "[]"))), /顶层必须是对象/);
  assert.throws(() => validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_MANIFEST_PATH, "null"))), /顶层必须是对象/);
  assert.throws(() => validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_PROJECT_PATH, "null"))), /顶层必须是对象/);
  assert.throws(() => validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_PROJECT_PATH, "{"))), /合法的 JSON/);
  assert.throws(() => validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_PROJECT_PATH, Uint8Array.from([0x7b, 0xff, 0x7d])))), /UTF-8|合法的 JSON/);

  assert.throws(() => zipWithManifest((m) => { m.format = "dice-reel.bundle/2"; }), /format/);
  assert.throws(() => zipWithManifest((m) => { delete m.format; }), /format/);
  assert.throws(() => zipWithManifest((m) => { m.assets = {}; }), /assets 必须是数组/);
  assert.throws(() => zipWithManifest((m) => { m.missing = "x"; }), /missing 必须是数组/);
  assert.throws(() => zipWithManifest((m) => { m.project = null; }), /project/);
  assert.throws(() => zipWithManifest((m) => { delete m.project.title; }), /project/);
  assert.throws(() => zipWithManifest((m) => { delete m.createdAt; }), /createdAt/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0] = null; }), /manifest\.assets\[0\] 必须是对象/);
  assert.throws(() => zipWithManifest((m) => { delete m.assets[0].path; }), /path/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].originalName = 5; }), /originalName/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].type = 5; }), /type/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].src = 5; }), /src/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].size = "9"; }), /size/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].key = 5; }), /key/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].id = 1; }), /000–999/);
  assert.throws(() => zipWithManifest((m) => { m.missing = [null]; }), /manifest\.missing\[0\] 必须是对象/);
  assert.throws(() => zipWithManifest((m) => { m.missing = [{ id: "1", key: null, reason: "未绑定" }]; }), /000–999/);
  assert.throws(() => zipWithManifest((m) => { m.missing = [{ id: "002", key: 5, reason: "未绑定" }]; }), /key/);
  assert.throws(() => zipWithManifest((m) => { m.missing = [{ id: "002", key: null, reason: 5 }]; }), /reason/);
});

test("W7f 映射硬错：path/id/size/key/schema/validateProject，key 以 project.json 的 src 为准", () => {
  const entries = baseEntries();
  const zipWithManifest = (mutator) => {
    const manifest = structuredClone(baseBundle.manifest);
    mutator(manifest);
    return validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_MANIFEST_PATH, manifest)));
  };
  const zipWithProject = (mutator) => {
    const project = structuredClone(baseProject);
    mutator(project);
    return validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_PROJECT_PATH, project)));
  };

  assert.throws(() => zipWithManifest((m) => { m.assets[0].path = `${BUNDLE_ASSETS_DIR}/001-not-there.png`; }), /不存在/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].path = BUNDLE_PROJECT_PATH; }), /assets\//);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].path = `${BUNDLE_ASSETS_DIR}/../001-url-pic-abc123def456.png`; }), /安全|条目名/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].path = `${BUNDLE_ASSETS_DIR}/sub/001-url-pic-abc123def456.png`; }), /不存在/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].path = `${BUNDLE_ASSETS_DIR}/002-55aa66bb-cc77-48dd-99ee-0011223344ff.png`; }), /size|key/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].id = "01"; }), /000–999/);
  assert.throws(() => zipWithManifest((m) => { m.assets[1].id = "001"; }), /重复/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].size += 1; }), /size.*不一致/);
  assert.throws(() => zipWithManifest((m) => { m.assets[0].key = "wrong-key"; }), /key/);
  assert.throws(() => zipWithManifest((m) => {
    m.assets[0].src = "https://else.where/other-key.png";
    m.assets[0].key = "other-key";
  }), /key/);
  assert.throws(() => zipWithManifest((m) => { m.project.schema = "dice-reel.project/9.9"; }), /schema/);

  assert.throws(() => zipWithProject((project) => { project.title = 7; }), /校验失败/);
  assert.throws(() => zipWithProject((project) => { project.nodes[0].kind = "bogus"; }), /校验失败/);
  assert.throws(() => zipWithProject((project) => { project.schema = "x"; }), /校验失败/);
  assert.throws(() => zipWithProject((project) => { project.nodes[0].text = 42; }), /校验失败/);

  // manifest.src 不是可信来源：与 project.json 不一致只是警告，key 仍按 project.json 的 src 校验。
  const manifest = structuredClone(baseBundle.manifest);
  manifest.assets[0].src = "https://else.where/whatever.png";
  const result = validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_MANIFEST_PATH, manifest)));
  assert.equal(result.imports[0].src, baseProject.assets[0].src);
  assert.ok(result.warnings.some((warning) => warning.includes("src")));
  assert.equal(result.imports.length, 2);
});

test("W7f 递归拒绝键名 imageData（顶层/嵌套/数组深层），但不因 data:image/ 字符串误拒", () => {
  const entries = baseEntries();
  const zipWithProject = (mutator) => {
    const project = structuredClone(baseProject);
    mutator(project);
    return validateBundleArchive(buildStoredZip(withJsonEntry(entries, BUNDLE_PROJECT_PATH, project)));
  };
  assert.throws(() => zipWithProject((project) => { project.imageData = "data:image/png;base64,AAAA"; }), /project\.imageData/);
  assert.throws(() => zipWithProject((project) => { project.imageData = null; }), /project\.imageData/);
  assert.throws(() => zipWithProject((project) => { project.meta = { imageData: { data: "x" } }; }), /project\.meta\.imageData/);
  assert.throws(() => zipWithProject((project) => { project.nodes[0].extra = [{ nested: { imageData: "x" } }]; }), /imageData/);
  assert.throws(() => zipWithProject((project) => { project.theme = { imageData: [] }; }), /project\.theme\.imageData/);

  // data:image/ 只作为字符串值时完全合法（assets[].src 见下一条 data URL 正向测试）。
  const stringProject = structuredClone(baseProject);
  stringProject.source.text += "\n原文里写着 data:image/png;base64,AAAA 与 blob:https://x/y";
  const stringBundle = makeBundle(stringProject, [
    { id: "001", name: "甲.png", type: "image/png", bytes: IMG_A },
    { id: "002", name: "乙.png", type: "image/png", bytes: IMG_B }
  ]);
  const result = validateBundleArchive(stringBundle.zip);
  assert.equal(result.project.source.text.includes("data:image/"), true);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.imports.length, 2);
});

test("W7f data URL src 正向：W7e 导出 key=null、safeBundleKey(null)=image、path 用 assetId 区分，W7f 校验通过", () => {
  assert.equal(safeBundleKey(null), "image");
  const project = makeProject(2, {
    title: "data URL 自检",
    srcs: ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==", "data:image/png;base64,AAAA"]
  });
  const bundle = makeBundle(project, [
    { id: "001", name: "甲.png", type: "image/png", bytes: IMG_A },
    { id: "002", name: "乙.png", type: "image/png", bytes: IMG_B }
  ]);
  assert.equal(bundle.manifest.assets[0].key, null);
  assert.equal(bundle.manifest.assets[1].key, null);
  assert.equal(bundle.manifest.assets[0].path, "dice-reel-bundle/assets/001-image.png");
  assert.equal(bundle.manifest.assets[1].path, "dice-reel-bundle/assets/002-image.png");
  assert.notEqual(bundle.manifest.assets[0].path, bundle.manifest.assets[1].path);
  assert.ok(bundle.plan.assets.every((asset) => asset.key === null));

  const result = validateBundleArchive(bundle.zip);
  assert.equal(result.project.assets[0].src, project.assets[0].src);
  assert.equal(result.imports.length, 2);
  assert.deepEqual(result.imports.map((item) => [item.id, item.key, item.path, item.bindable]), [
    ["001", null, "dice-reel-bundle/assets/001-image.png", true],
    ["002", null, "dice-reel-bundle/assets/002-image.png", true]
  ]);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.imports[0].size, IMG_A.byteLength);
  assert.equal(result.imports[1].size, IMG_B.byteLength);
});

test("W7f 合法往返：W7e helper 产出包通过校验，映射字节/File 字段正确；缺图包通过并保留 missing", async () => {
  const result = validateBundleArchive(baseBundle.zip);
  assert.deepEqual(result.manifest, baseBundle.manifest);
  assert.deepEqual(result.project, baseProject);
  assert.deepEqual(result.imports.map((item) => item.id), ["001", "002"]);
  assert.ok(Buffer.from(result.imports[0].bytes).equals(Buffer.from(IMG_A)));
  assert.ok(Buffer.from(result.imports[1].bytes).equals(Buffer.from(IMG_B)));
  assert.ok(result.imports.every((item) => item.bindable));
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(result.extras, []);
  for (const [index, item] of result.imports.entries()) {
    const asset = baseBundle.manifest.assets[index];
    assert.equal(item.id, asset.id);
    assert.equal(item.key, asset.key);
    assert.equal(item.path, asset.path);
    assert.equal(item.originalName, asset.originalName);
    assert.equal(item.type, asset.type);
    assert.equal(item.size, asset.size);
    const file = new File([item.bytes], item.originalName, { type: item.type || "" });
    assert.equal(file.name, asset.originalName);
    assert.equal(file.type, asset.type);
    assert.equal(file.size, asset.size);
    const expected = index === 0 ? IMG_A : IMG_B;
    assert.ok(Buffer.from(await file.arrayBuffer()).equals(Buffer.from(expected)));
  }

  const partial = makeBundle(baseProject, [{ id: "001", name: "甲.png", type: "image/png", bytes: IMG_A }]);
  assert.equal(partial.manifest.assets.length, 1);
  assert.deepEqual(partial.manifest.missing.map((item) => item.id), ["002"]);
  const partialResult = validateBundleArchive(partial.zip);
  assert.equal(partialResult.manifest.assets.length, 1);
  assert.equal(partialResult.manifest.missing.length, 1);
  assert.equal(partialResult.imports.length, 1);
  assert.equal(partialResult.imports[0].id, "001");
  assert.deepEqual(partialResult.warnings, []);

  const plainProject = makeProject(0, { srcs: [] });
  const plainBundle = makeBundle(plainProject, []);
  const plainResult = validateBundleArchive(plainBundle.zip);
  assert.equal(plainResult.manifest.assets.length, 0);
  assert.equal(plainResult.manifest.missing.length, 0);
  assert.equal(plainResult.imports.length, 0);
  assert.deepEqual(plainResult.warnings, []);
});

test("W7f 警告不拦：多余条目、missing 矛盾、id 无 image 节点、title 不一致、R2a 软警告透出", () => {
  const extraSrc = "https://image.example/old/url-pic-extra444.png";
  const project = makeProject(3, { title: "警告自检", srcs: [SRC1, SRC2, "https://image.example/old/url-pic-extra333.png"] });
  project.assets.push({ id: "004", src: extraSrc, alt: "", width: null, height: null });
  project.futureField = { hello: 1 };
  const bundle = makeBundle(project, [{ id: "001", name: "甲.png", type: "image/png", bytes: IMG_A }]);
  assert.deepEqual(bundle.manifest.missing.map((item) => item.id), ["002", "003"]);

  const manifest = structuredClone(bundle.manifest);
  const bytes004 = new Uint8Array([1, 2, 3, 4]);
  manifest.assets.push({
    id: "004",
    key: imageMatchKey(extraSrc),
    path: `${BUNDLE_ASSETS_DIR}/004-${safeBundleKey(imageMatchKey(extraSrc))}.png`,
    originalName: "无节点.png",
    type: "image/png",
    size: bytes004.byteLength,
    src: extraSrc
  });
  manifest.project.title = "清单自称的标题";
  manifest.missing = [
    { id: "001", key: imageMatchKey(SRC1), reason: "未绑定" },
    { id: "002", key: "wrong-key", reason: "未绑定" },
    { id: "009", key: null, reason: "未绑定" },
    { id: "009", key: null, reason: "未绑定" }
  ];
  const extraEntry = { name: "dice-reel-bundle/notes/readme.txt", data: enc.encode("human notes") };
  const entries = [
    ...bundle.entries.map((entry) => (entry.name === BUNDLE_MANIFEST_PATH ? { ...entry, data: jsonBytes(manifest) } : entry)),
    { name: manifest.assets[1].path, data: bytes004 },
    extraEntry
  ];
  const result = validateBundleArchive(buildStoredZip(entries));
  const text = result.warnings.join("\n");

  assert.equal(result.project.title, "警告自检");
  assert.equal(result.imports.length, 2);
  assert.deepEqual(result.imports.map((item) => item.id), ["001", "004"]);
  assert.equal(result.imports.find((item) => item.id === "004").bindable, false);
  assert.deepEqual(result.imports.filter((item) => item.bindable).map((item) => item.id), ["001"]);
  assert.deepEqual(result.extras, [extraEntry.name]);
  assert.ok(!result.imports.some((item) => item.path === extraEntry.name));
  assert.match(text, /多余条目/);
  assert.match(text, /没有对应 image 节点/);
  assert.match(text, /title.*不一致/);
  assert.match(text, /未出现在 manifest\.assets 或 manifest\.missing/);
  assert.match(text, /同时出现在 manifest\.assets/);
  assert.match(text, /manifest\.missing 的 id 009 重复/);
  assert.match(text, /缺失的|manifest\.missing 的 002 的 key 与 project\.json 的 src 不一致/);
  assert.match(text, /未知顶层字段/);
  assert.equal(result.counts.assets, 2);
  assert.equal(result.counts.missing, 4);
  assert.equal(result.counts.extras, 1);
  assert.equal(result.counts.warnings, result.warnings.length);
});
