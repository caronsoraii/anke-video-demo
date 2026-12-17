import test from "node:test";
import assert from "node:assert/strict";
import { imageMatchKey, matchImageNames } from "../src/core/image-bindings.js";
import {
  BUNDLE_FORMAT,
  BUNDLE_MAX_IMAGE_BYTES,
  BUNDLE_PROJECT_PATH,
  BUNDLE_MANIFEST_PATH,
  safeBundleKey,
  fnv1a32Hex,
  bundleImageExtension,
  bundleDownloadName,
  createBundlePlan,
  createBundleManifest
} from "../src/core/project-bundle.js";

const assertSafeKey = (value) => {
  assert.match(value, /^[a-z0-9._-]+$/);
  assert.ok(!value.includes(".."));
  assert.ok(!value.includes("/"));
  assert.ok(!value.includes("\\"));
  assert.ok(!/^[._-]|[._-]$/.test(value));
  assert.ok(value.length > 0 && value.length <= 64);
};

test("W7e safeBundleKey：普通 key 原样保留，危险/编码/非 ASCII/空 key 只安全化不穿越", () => {
  for (const key of ["url-pic-abc123def456", "55aa66bb-cc77-48dd-99ee-0011223344ff", "a.b_c-d", "a".repeat(64)]) {
    assert.equal(safeBundleKey(key), key);
  }
  const encodedKey = imageMatchKey("https://x/a/%2e%2e%2f%2e%2e%2fetc%2fpasswd.png");
  assert.equal(encodedKey, "../../etc/passwd");
  assert.equal(safeBundleKey(encodedKey), "etc_passwd");
  assert.equal(safeBundleKey("../../etc/passwd"), "etc_passwd");
  assert.equal(safeBundleKey("..\\..\\etc\\passwd"), "etc_passwd");
  assert.equal(safeBundleKey("a/b\\c:d e"), "a_b_c_d_e");
  assert.equal(safeBundleKey("https://x/a/b c:d"), "https_x_a_b_c_d");
  assert.equal(safeBundleKey("中文图片.png"), "png");
  assert.equal(safeBundleKey("图片"), "image");
  assert.equal(safeBundleKey("AbC"), "b");
  assert.equal(safeBundleKey("a..b"), "a_b");
  assert.equal(safeBundleKey("..hidden.."), "hidden");
  assert.equal(safeBundleKey("a___b"), "a_b");
  assert.equal(safeBundleKey(".hidden-"), "hidden");
  for (const empty of ["", "   ", "...", "___", "---", "._-./\\"]) {
    assert.equal(safeBundleKey(empty), "image");
    assertSafeKey(safeBundleKey(empty));
  }
  for (const key of [null, undefined]) assert.equal(safeBundleKey(key), "image");
  for (const raw of ["../../etc/passwd", "a/b\\c:d e", "中文图片.png", "....//....", "AbC.txt", "a\u0000b"]) {
    const safe = safeBundleKey(raw);
    assertSafeKey(safe);
    assert.ok(!safe.includes("/"));
    assert.ok(!safe.includes(".."));
    assert.ok(!/[A-Z\u0000-\u001f]/.test(safe));
  }
});

test("W7e safeBundleKey 超长截断+8位哈希、同 key 两 asset 路径唯一、扩展名回退、普通 key 可被 W7a matchImageNames 命中", () => {
  const longKey = "a".repeat(70);
  const longSafe = safeBundleKey(longKey);
  assert.equal(longSafe.length, 64);
  assert.equal(longSafe, `${"a".repeat(55)}-${fnv1a32Hex(longKey)}`);
  assert.match(longSafe.slice(56), /^[0-9a-f]{8}$/);
  const longSibling = `${"a".repeat(69)}b`;
  assert.equal(safeBundleKey(longSibling).slice(0, 55), longSafe.slice(0, 55));
  assert.notEqual(safeBundleKey(longSibling), longSafe);
  assert.notEqual(fnv1a32Hex(longKey), fnv1a32Hex(longSibling));
  assert.equal(fnv1a32Hex(""), "811c9dc5");
  assertSafeKey(longSafe);
  assertSafeKey(safeBundleKey(longSibling));

  const whitelist = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "avif", "ico", "tif", "tiff"];
  for (const ext of whitelist) {
    assert.equal(bundleImageExtension("", `图片.${ext}`), ext);
    assert.equal(bundleImageExtension("", `图片.${ext.toUpperCase()}`), ext);
  }
  assert.equal(bundleImageExtension("image/png", "名字.jpg"), "png");
  assert.equal(bundleImageExtension("image/jpeg", "名字.png"), "jpg");
  assert.equal(bundleImageExtension("image/svg+xml", "名字.txt"), "svg");
  assert.equal(bundleImageExtension("image/tiff", "名字"), "tif");
  assert.equal(bundleImageExtension("image/vnd.microsoft.icon", "名字.png"), "ico");
  assert.equal(bundleImageExtension("image/avif", "名字.png"), "avif");
  assert.equal(bundleImageExtension("", "名字.exe"), "bin");
  assert.equal(bundleImageExtension("image/heic", "名字.heic"), "bin");
  assert.equal(bundleImageExtension("application/octet-stream", "名字.PNG"), "png");
  assert.equal(bundleImageExtension("", "名字.pngexe"), "bin");
  assert.equal(bundleImageExtension("", "没有扩展名"), "bin");
  assert.equal(bundleImageExtension("", "archive.tar.gz"), "bin");
  assert.equal(bundleImageExtension("", "x.png.exe"), "bin");

  const dupSrc = "https://image.example/old/url-pic-dup123456.png~tplv-x.webp";
  const dupKey = imageMatchKey(dupSrc);
  assert.equal(safeBundleKey(dupKey), dupKey);
  const dupProject = {
    schema: "dice-reel.project/0.1",
    title: "同 key 两 asset",
    nodes: [
      { id: "n1", kind: "image", assetId: "001" },
      { id: "n2", kind: "image", assetId: "002" }
    ],
    assets: [
      { id: "001", src: dupSrc },
      { id: "002", src: dupSrc }
    ]
  };
  const dupBindings = new Map([
    ["001", { name: "甲.png", type: "image/png", file: { name: "甲.png", type: "image/png", size: 2 } }],
    ["002", { name: "乙.png", type: "image/png", file: { name: "乙.png", type: "image/png", size: 2 } }]
  ]);
  const dupPlan = createBundlePlan({ project: dupProject, bindings: dupBindings });
  assert.deepEqual(dupPlan.assets.map((asset) => asset.path), [
    `dice-reel-bundle/assets/001-${safeBundleKey(dupKey)}.png`,
    `dice-reel-bundle/assets/002-${safeBundleKey(dupKey)}.png`
  ]);
  assert.notEqual(dupPlan.assets[0].path, dupPlan.assets[1].path);
  assert.equal(dupPlan.assets[0].key, dupKey);
  assert.equal(dupPlan.assets[1].key, dupKey);

  // 从绑定快照回退：file.type 为空→原名扩展名；binding.type 是 IndexedDB 记录里的 type 也可用；白名单外→.bin 仍入包。
  const extSrcs = ["url-pic-ext111111", "url-pic-ext222222", "url-pic-ext333333"];
  const extProject = {
    schema: "dice-reel.project/0.1",
    title: "扩展名回退",
    nodes: ["001", "002", "003"].map((id, index) => ({ id: `e${index}`, kind: "image", assetId: id })),
    assets: ["001", "002", "003"].map((id, index) => ({ id, src: `https://image.example/old/${extSrcs[index]}.jpg~tplv-x.webp` }))
  };
  const extBindings = new Map([
    ["001", { name: "恢复图.JPG", type: "", file: { name: "恢复图.JPG", type: "", size: 3 } }],
    ["002", { name: "随便", type: "image/webp", file: { name: "随便", type: "", size: 3 } }],
    ["003", { name: "未知.xyz", type: "", file: { name: "未知.xyz", type: "", size: 3 } }]
  ]);
  const extPlan = createBundlePlan({ project: extProject, bindings: extBindings });
  assert.deepEqual(extPlan.assets.map((asset) => asset.path.split(".").pop()), ["jpg", "webp", "bin"]);
  assert.equal(extPlan.assets[2].originalName, "未知.xyz");
  assert.equal(extPlan.assets[1].type, "image/webp");
  assert.equal(extPlan.assets.length, 3);
  assert.deepEqual(extPlan.missing, []);

  const matchSrc1 = "https://image.example/old/url-pic-abc123def456.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp";
  const matchSrc2 = "https://image.example/gululu-default/2022-12-09/55aa66bb-cc77-48dd-99ee-0011223344ff.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp";
  const matchProject = {
    schema: "dice-reel.project/0.1",
    title: "普通 key 可匹配",
    nodes: [
      { id: "m1", kind: "image", assetId: "001" },
      { id: "m2", kind: "image", assetId: "002" }
    ],
    assets: [
      { id: "001", src: matchSrc1 },
      { id: "002", src: matchSrc2 }
    ]
  };
  const matchBindings = new Map([
    ["001", { name: "任意名字.png", type: "image/png", file: { name: "任意名字.png", type: "image/png", size: 5 } }],
    ["002", { name: "任意名字2.png", type: "image/png", file: { name: "任意名字2.png", type: "image/png", size: 5 } }]
  ]);
  const matchPlan = createBundlePlan({ project: matchProject, bindings: matchBindings });
  const extractedFileNames = matchPlan.assets.map((asset) => asset.path.split("/").pop());
  assert.deepEqual(extractedFileNames, [
    "001-url-pic-abc123def456.png",
    "002-55aa66bb-cc77-48dd-99ee-0011223344ff.png"
  ]);
  assert.equal(matchPlan.assets[0].key, "url-pic-abc123def456");
  assert.equal(matchPlan.assets[1].key, "55aa66bb-cc77-48dd-99ee-0011223344ff");
  const w7aMatch = matchImageNames(matchProject.assets, extractedFileNames);
  assert.deepEqual(w7aMatch.matched, [
    { id: "001", name: extractedFileNames[0] },
    { id: "002", name: extractedFileNames[1] }
  ]);
  assert.deepEqual(w7aMatch.ambiguous, []);
  assert.deepEqual(w7aMatch.unmatched, []);

  assert.equal(bundleDownloadName("图片绑定自检"), "骰幕素材包-图片绑定自检.zip");
  assert.equal(bundleDownloadName("////"), "骰幕素材包-未命名安科.zip");
  assert.ok(!/[\\/:*?"<>|]/.test(bundleDownloadName("标题/带:非法*字符")));
});

test("W7e manifest/plan：混合状态、重复 assetId 去重、原因与字段、快照不被改、无图及 400 MB 构建前拒绝", () => {
  assert.equal(BUNDLE_FORMAT, "dice-reel.bundle/1");
  assert.equal(BUNDLE_PROJECT_PATH, "dice-reel-bundle/project.json");
  assert.equal(BUNDLE_MANIFEST_PATH, "dice-reel-bundle/manifest.json");
  assert.equal(BUNDLE_MAX_IMAGE_BYTES, 400 * 1024 * 1024);

  const src = {
    "001": "https://image.example/old/url-pic-aaa111.png~tplv-x.webp",
    "002": "https://image.example/old/55aa66bb-cc77-48dd-99ee-002200220022.jpg~tplv-x.webp",
    "003": "https://image.example/old/url-pic-bbb222.png",
    "004": "https://image.example/old/url-pic-ccc333.png",
    "005": "https://image.example/old/url-pic-ddd444.png",
    "006": "",
    "007": "https://image.example/old/url-pic-zzz999.png"
  };
  const project = {
    schema: "dice-reel.project/0.1",
    title: "混合状态自检",
    nodes: [
      { id: "n1", kind: "image", assetId: "001" },
      { id: "n2", kind: "image", assetId: "002" },
      { id: "nt", kind: "text", text: "不是图片节点" },
      { id: "n3", kind: "image", assetId: "003" },
      { id: "n1-dup", kind: "image", assetId: "001" },
      { id: "n4", kind: "image", assetId: "004" },
      { id: "n5", kind: "image", assetId: "005" },
      { id: "n6", kind: "image", assetId: "006" },
      { id: "n2-dup", kind: "image", assetId: "002" }
    ],
    assets: Object.entries(src).map(([id, value]) => ({ id, src: value }))
  };
  const file001 = { name: "第一张.png", type: "image/png", size: 12 };
  const file002 = { name: "第二张.WEBP", type: "", size: 34 };
  const bindings = new Map([
    ["001", { name: "第一张.png", type: "image/png", file: file001 }],
    ["002", { name: "第二张.WEBP", type: "", file: file002 }],
    ["004", { name: "坏图.png", type: "image/png", broken: true, file: { name: "坏图.png", type: "image/png", size: 8 } }],
    ["005", { name: "没有文件.png", type: "image/png" }]
  ]);
  const projectBefore = structuredClone(project);
  const bindingsBefore = structuredClone(bindings);
  const plan = createBundlePlan({ project, bindings });
  assert.deepEqual(project, projectBefore);
  assert.deepEqual(bindings, bindingsBefore);
  assert.equal(plan.files.length, 2);
  assert.equal(plan.files[0].file, file001);
  assert.equal(plan.files[1].file, file002);
  assert.equal(plan.files[0].path, plan.assets[0].path);
  assert.equal(plan.totalBytes, 46);

  const expectedAssets = [
    {
      id: "001",
      key: "url-pic-aaa111",
      path: "dice-reel-bundle/assets/001-url-pic-aaa111.png",
      originalName: "第一张.png",
      type: "image/png",
      size: 12,
      src: src["001"]
    },
    {
      id: "002",
      key: "55aa66bb-cc77-48dd-99ee-002200220022",
      path: `dice-reel-bundle/assets/002-${imageMatchKey(src["002"])}.webp`,
      originalName: "第二张.WEBP",
      type: "",
      size: 34,
      src: src["002"]
    }
  ];
  // 第二张的 key 必须来自 imageMatchKey(src)，不是 assetId。
  assert.equal(expectedAssets[1].key, imageMatchKey(src["002"]));
  assert.deepEqual(plan.assets.map((asset) => asset.id), ["001", "002"]);
  assert.deepEqual(plan.assets, expectedAssets);

  const expectedMissing = [
    { id: "003", key: "url-pic-bbb222", reason: "未绑定" },
    { id: "004", key: "url-pic-ccc333", reason: "解码失败" },
    { id: "005", key: "url-pic-ddd444", reason: "无本地文件" },
    { id: "006", key: null, reason: "未绑定" }
  ];
  assert.deepEqual(plan.missing, expectedMissing);
  assert.deepEqual(plan.missing.map((item) => item.id), ["003", "004", "005", "006"]);
  assert.equal(new Set(plan.missing.map((item) => item.id)).size, plan.missing.length);
  assert.ok(plan.missing.every((item) => ["未绑定", "解码失败", "无本地文件"].includes(item.reason)));
  assert.ok(!plan.assets.some((asset) => asset.id === "007"));
  assert.ok(!plan.missing.some((item) => item.id === "007"));
  assert.notEqual(plan.assets[0].key, "001");

  const createdAt = "2026-12-17T12:00:00.000Z";
  const manifest = createBundleManifest(plan, createdAt);
  assert.deepEqual(manifest, {
    format: "dice-reel.bundle/1",
    createdAt,
    project: { schema: "dice-reel.project/0.1", title: "混合状态自检" },
    assets: expectedAssets,
    missing: expectedMissing
  });
  assert.ok(Number.isFinite(Date.parse(manifest.createdAt)));
  // manifest 是独立副本：改它不影响 plan 快照。
  manifest.assets[0].path = "changed";
  manifest.missing[0].reason = "changed";
  assert.equal(plan.assets[0].path, expectedAssets[0].path);
  assert.equal(plan.missing[0].reason, "未绑定");

  const hugeSize = 400 * 1024 * 1024 + 1;
  const hugeProject = {
    schema: "dice-reel.project/0.1",
    title: "超限自检",
    nodes: [
      { id: "h1", kind: "image", assetId: "001" },
      { id: "h2", kind: "image", assetId: "001" }
    ],
    assets: [{ id: "001", src: src["001"] }]
  };
  const hugeBindings = new Map([
    ["001", { name: "巨大.png", type: "image/png", file: { name: "巨大.png", type: "image/png", size: hugeSize } }]
  ]);
  let tooLarge = null;
  try {
    createBundlePlan({ project: hugeProject, bindings: hugeBindings });
  } catch (error) {
    tooLarge = error;
  }
  assert.ok(tooLarge, "超过 400 MiB 必须拒绝生成");
  assert.match(tooLarge.message, /400 MB/);
  assert.match(tooLarge.message, /未生成/);
  assert.equal(tooLarge.code, "bundle-too-large");

  const limitBindings = new Map([
    ["001", { name: "刚好400.png", type: "image/png", file: { name: "刚好400.png", type: "image/png", size: 400 * 1024 * 1024 } }]
  ]);
  const limitPlan = createBundlePlan({ project: hugeProject, bindings: limitBindings });
  assert.equal(limitPlan.totalBytes, BUNDLE_MAX_IMAGE_BYTES);
  assert.equal(limitPlan.assets.length, 1);

  const noImageProject = {
    schema: "dice-reel.project/0.1",
    title: "无图也能导",
    nodes: [{ id: "t1", kind: "text", text: "没有图片" }],
    assets: []
  };
  const emptyPlan = createBundlePlan({ project: noImageProject, bindings: new Map() });
  assert.deepEqual(emptyPlan.assets, []);
  assert.deepEqual(emptyPlan.missing, []);
  assert.deepEqual(emptyPlan.files, []);
  assert.equal(emptyPlan.totalBytes, 0);
  const emptyManifest = createBundleManifest(emptyPlan, createdAt);
  assert.deepEqual(emptyManifest.assets, []);
  assert.deepEqual(emptyManifest.missing, []);
  assert.deepEqual(emptyManifest.project, { schema: "dice-reel.project/0.1", title: "无图也能导" });
});
