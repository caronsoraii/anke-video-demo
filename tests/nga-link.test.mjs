import test from "node:test";
import assert from "node:assert/strict";
import {
  NGA_LINK_IMAGE_LIMIT_MESSAGE,
  parseNgaLink,
  validateNgaRange,
  buildNgaPageUrl,
  buildNgaLinkPlan,
  countNgaImageBlocks,
  mergeNgaExtractions,
  verifyNgaLinearization
} from "../src/core/nga-link.js";
import { linearize } from "../src/core/html-blocks.js";

// W8：纯函数合成测试，不联网、不用 DOM。extractBlocks 的 DOM 路径在 check-ui 的浏览器页验证。

test("W8 URL：合法普通/authorid+page；rand 等额外参数被忽略且不进入待抓 URL", () => {
  const normal = parseNgaLink("https://bbs.nga.cn/read.php?tid=123456&page=2&rand=987654&extra=1");
  assert.equal(normal.ok, true);
  assert.equal(normal.tid, 123456);
  assert.equal(normal.authorId, null);
  assert.equal(normal.page, 2);
  const author = parseNgaLink("http://bbs.nga.cn/read.php?tid=123456&authorid=62428443&page=3");
  assert.equal(author.ok, true);
  assert.equal(author.tid, 123456);
  assert.equal(author.authorId, 62428443);
  assert.equal(author.page, 3);
  const minimal = parseNgaLink("  https://bbs.nga.cn/read.php?tid=1  ");
  assert.equal(minimal.ok, true);
  assert.equal(minimal.authorId, null);
  assert.equal(minimal.page, null);

  const range = validateNgaRange(1, 2);
  assert.deepEqual(range, { ok: true, startPage: 1, endPage: 2, totalPages: 2 });
  const plan = buildNgaLinkPlan(author, range);
  assert.equal(plan.requests[0].kind, "confirm");
  assert.equal(plan.requests[0].url, "https://bbs.nga.cn/read.php?tid=123456&page=1");
  for (const request of plan.requests) {
    assert.match(request.url, /^https:\/\/bbs\.nga\.cn\/read\.php\?/);
    assert.equal(request.url.includes("rand"), false);
    assert.equal(request.url.includes("extra"), false);
  }
  assert.equal(plan.bodyPages[0].url, "https://bbs.nga.cn/read.php?tid=123456&authorid=62428443&page=1");
  assert.equal(plan.bodyPages[1].url, "https://bbs.nga.cn/read.php?tid=123456&authorid=62428443&page=2");
});

test("W8 URL：只接受 bbs.nga.cn/read.php 的严格形状", () => {
  const bad = [
    "",
    "不是链接",
    "ftp://bbs.nga.cn/read.php?tid=1",
    "javascript:alert(1)",
    "//bbs.nga.cn/read.php?tid=1",
    "bbs.nga.cn/read.php?tid=1",
    "https://bbs.nga.cn.evil.test/read.php?tid=1",
    "https://evilbbs.nga.cn/read.php?tid=1",
    "https://bbs.nga.cn./read.php?tid=1",
    "https://127.0.0.1/read.php?tid=1",
    "https://nga.178.com/read.php?tid=1",
    "https://www.nga.cn/read.php?tid=1",
    "https://bbs.nga.cn:8443/read.php?tid=1",
    "https://user@bbs.nga.cn/read.php?tid=1",
    "https://user:pass@bbs.nga.cn/read.php?tid=1",
    "https://bbs.nga.cn/read.php",
    "https://bbs.nga.cn/read.php?tid=",
    "https://bbs.nga.cn/read.php?tid=0",
    "https://bbs.nga.cn/read.php?tid=-1",
    "https://bbs.nga.cn/read.php?tid=1.5",
    "https://bbs.nga.cn/read.php?tid=abc",
    "https://bbs.nga.cn/read.php?tid=1&tid=2",
    "https://bbs.nga.cn/read.php?tid=99999999999999999999",
    "https://bbs.nga.cn/read.php?tid=1&authorid=abc",
    "https://bbs.nga.cn/read.php?tid=1&authorid=0",
    "https://bbs.nga.cn/read.php?tid=1&page=0",
    "https://bbs.nga.cn/read.php?tid=1&page=abc",
    "https://bbs.nga.cn/read.php?tid=1&page=1.5",
    "https://bbs.nga.cn/read.php?tid=1&page=1&page=2",
    "https://bbs.nga.cn/thread.php?tid=1",
    "https://bbs.nga.cn/read.php/x?tid=1",
    "https://bbs.nga.cn/read.php?tid=1&x=hello world"
  ];
  for (const input of bad) {
    const result = parseNgaLink(input);
    assert.equal(result.ok, false, `应拒绝：${input}`);
    assert.equal(typeof result.error, "string");
    assert.ok(result.error.length > 0);
  }
  assert.equal(parseNgaLink("https://bbs.nga.cn/read.php?tid=1").ok, true);
  assert.equal(parseNgaLink("https://bbs.nga.cn/read.php?tid=1&rand=123").ok, true);
});

test("W8 范围：显式整数、1≤start≤end、20 页允许、21 页前置拒绝", () => {
  assert.equal(validateNgaRange(1, 1).ok, true);
  assert.equal(validateNgaRange(1, 20).ok, true);
  assert.equal(validateNgaRange(1, 20).totalPages, 20);
  assert.equal(validateNgaRange(7, 26).ok, true);
  const bad = [
    [0, 1], [1, 0], [2, 1], [1, 21], [1, 22], [0, 20], [-1, 1], [1, 1.5], ["1", 1], [1, null], [NaN, 2], [1, undefined], [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]
  ];
  for (const [start, end] of bad) {
    const result = validateNgaRange(start, end);
    assert.equal(result.ok, false, `应拒绝范围：${start}..${end}`);
    assert.equal(typeof result.error, "string");
  }
  assert.equal(validateNgaRange(1, 21).error.includes("20"), true);
});

test("W8 计划：常先普通第1页确认；普通含1可复用；authorid 与范围不含1都只确认不入正文", () => {
  const normal = parseNgaLink("https://bbs.nga.cn/read.php?tid=77&page=5");
  const reuse = buildNgaLinkPlan(normal, validateNgaRange(1, 3));
  assert.equal(reuse.totalPages, 3);
  assert.equal(reuse.bodyPages[0].reuseConfirm, true);
  assert.equal(reuse.bodyPages[0].url, null);
  assert.equal(reuse.requests.length, 3);
  assert.deepEqual(reuse.requests.map((item) => [item.kind, item.page]), [["confirm", 1], ["body", 2], ["body", 3]]);
  assert.equal(reuse.requests.every((item) => !item.url.includes("authorid")), true);

  const notOne = buildNgaLinkPlan(normal, validateNgaRange(5, 6));
  assert.equal(notOne.requests[0].kind, "confirm");
  assert.equal(notOne.requests[0].url, "https://bbs.nga.cn/read.php?tid=77&page=1");
  assert.deepEqual(notOne.bodyPages.map((item) => [item.page, item.reuseConfirm, item.url]), [
    [5, false, "https://bbs.nga.cn/read.php?tid=77&page=5"],
    [6, false, "https://bbs.nga.cn/read.php?tid=77&page=6"]
  ]);
  assert.equal(notOne.requests.length, 3);

  const author = parseNgaLink("https://bbs.nga.cn/read.php?tid=77&authorid=900001");
  const authorPlan = buildNgaLinkPlan(author, validateNgaRange(2, 3));
  assert.equal(authorPlan.requests[0].url, "https://bbs.nga.cn/read.php?tid=77&page=1");
  assert.deepEqual(authorPlan.requests.slice(1).map((item) => item.url), [
    "https://bbs.nga.cn/read.php?tid=77&authorid=900001&page=2",
    "https://bbs.nga.cn/read.php?tid=77&authorid=900001&page=3"
  ]);
  const authorOne = buildNgaLinkPlan(author, validateNgaRange(1, 1));
  assert.equal(authorOne.requests.length, 2);
  assert.equal(authorOne.bodyPages[0].reuseConfirm, false);
  assert.equal(buildNgaPageUrl({ tid: 77, authorId: 900001, page: 1 }), "https://bbs.nga.cn/read.php?tid=77&authorid=900001&page=1");
});

test("W8 合并：两页合成 blocks/floors 按页序、源顺序合并后 linearize 恰好一次，占位/asset/offset 全局连续", () => {
  const page1Text = "第一页开头 {{img:001}} 行内";
  const page2Text = "第二页开头 {{img:003}} 行内";
  const page1 = {
    floors: [{ index: 0, author: "UID:900001" }, { index: 6, author: "UID:900001" }],
    blocks: [
      { type: "text", floor: 0, text: page1Text },
      { type: "image", floor: 0, src: "https://img.nga.cn/a.png", inline: true, textOffset: page1Text.indexOf("{{img:001}}") },
      { type: "image", floor: 6, src: "https://img.nga.cn/b.png", inline: false }
    ]
  };
  const page2 = {
    floors: [{ index: 20, author: "UID:900001" }, { index: 21, author: "UID:900001" }],
    blocks: [
      { type: "text", floor: 20, text: page2Text },
      { type: "image", floor: 20, src: "https://img.nga.cn/c.png", inline: true, textOffset: page2Text.indexOf("{{img:003}}") },
      { type: "image", floor: 21, src: "https://img.nga.cn/d.png", inline: false }
    ]
  };
  const merged = mergeNgaExtractions([page1, page2]);
  assert.equal(merged.error, undefined);
  assert.deepEqual(merged.floors.map((floor) => floor.index), [0, 6, 20, 21]);
  assert.equal(merged.blocks.length, 6);
  const result = linearize(merged.blocks, merged.floors, { rejectDuplicateFloors: true });
  assert.equal(result.error, undefined);
  assert.deepEqual(result.assets.map((asset) => asset.id), ["001", "002", "003", "004"]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.floor), [0, 6, 20, 21]);
  assert.equal(result.text.includes("{{img:003}}"), true);
  assert.equal(verifyNgaLinearization(result, merged.blocks), null);
  for (const asset of result.assets) {
    const placeholder = `{{img:${asset.id}}}`;
    assert.equal(result.text.slice(asset.origin.offset, asset.origin.offset + placeholder.length), placeholder);
    assert.equal(result.text.indexOf(placeholder, 0) >= 0, true);
  }

  // 如果第二页仍从 001 起编号，linearize 只重排 assets.id、不改 text 占位，校验必须硬拒而不是静默错位。
  const wrongPage2 = { ...page2, blocks: page2.blocks.map((block) => block.type === "text" ? { ...block, text: block.text.replace("{{img:003}}", "{{img:001}}") } : block) };
  const wrong = linearize([...page1.blocks, ...wrongPage2.blocks], [...page1.floors, ...wrongPage2.floors], { rejectDuplicateFloors: true });
  assert.deepEqual(wrong.assets.map((asset) => asset.id), ["001", "002", "003", "004"]);
  assert.match(verifyNgaLinearization(wrong, [...page1.blocks, ...wrongPage2.blocks]) || "", /偏移|占位/);
  assert.equal(verifyNgaLinearization({ ...result, assets: [{ ...result.assets[0], origin: { ...result.assets[0].origin, offset: result.assets[0].origin.offset + 1 } }, ...result.assets.slice(1)] }, merged.blocks) !== null, true);
});

test("W8 重复 floor.index：合并 helper 跨页硬错；linearize 严格模式硬错，旧默认语义不受影响", () => {
  const duplicated = mergeNgaExtractions([
    { floors: [{ index: 0, author: "UID:1" }, { index: 6, author: "UID:1" }], blocks: [{ type: "text", floor: 0, text: "甲" }] },
    { floors: [{ index: 6, author: "UID:1" }, { index: 20, author: "UID:1" }], blocks: [{ type: "text", floor: 6, text: "乙" }] }
  ]);
  assert.match(duplicated.error, /楼层号重复/);
  assert.deepEqual(duplicated.blocks, []);
  assert.deepEqual(duplicated.floors, []);

  const blocks = [{ type: "text", floor: 1, text: "一楼" }, { type: "text", floor: 1, text: "另一个一楼" }];
  const floors = [{ index: 1, author: null }, { index: 1, author: null }];
  const strict = linearize(blocks, floors, { rejectDuplicateFloors: true });
  assert.match(strict.error, /楼层号重复/);
  assert.equal(strict.text, "");
  assert.deepEqual(strict.assets, []);
  assert.deepEqual(strict.floors, []);
  // 旧单页文件导入默认（不传 options）的重复 floor 行为由 tests/html-blocks.test.mjs 旧断言保留。
  const legacy = linearize(blocks, floors);
  assert.equal(legacy.error, undefined);
  assert.equal(legacy.text.includes("一楼"), true);
});

test("W8 图片计数与 999 文案常量", () => {
  const blocks = [{ type: "image" }, { type: "text" }, { type: "image" }, null, { type: "image", floor: 1 }];
  assert.equal(countNgaImageBlocks(blocks), 3);
  assert.equal(countNgaImageBlocks(null), 0);
  assert.equal(NGA_LINK_IMAGE_LIMIT_MESSAGE, "图片超过 999 张，无法导入；请缩小页码范围。");
  const tooMany = linearize(Array.from({ length: 1000 }, () => ({ type: "image", floor: 1, src: "https://img.nga.cn/x.png", inline: false })), [{ index: 1, author: null }], { rejectDuplicateFloors: true });
  assert.equal(verifyNgaLinearization(tooMany, null), "图片超过 999 张，无法导入；请缩小导入范围。");
});
