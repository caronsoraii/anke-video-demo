import test from "node:test";
import assert from "node:assert/strict";
import { linearize } from "../src/core/html-blocks.js";

// W4b：origin.offset 必须指向真正生成的 {{img:NNN}}；字面占位不抢位置，text/floor 区间逐字不变。

test("① 独立图 + 同楼字面占位：按行结构指向真占位，text 逐字不变", () => {
  const firstFloorText = "正文里提到字面 {{img:001}} 与 {{img:002}}，不是图片";
  const secondFloorText = "第二楼也提到 {{img:001}}";
  const expectedText = `${firstFloorText}\n{{img:001}}\n{{img:002}}\n\n${secondFloorText}\n{{img:003}}`;
  assert.equal(firstFloorText.length, 38);
  assert.equal(expectedText.length, 94);
  const result = linearize([
    { type: "text", floor: 1, text: firstFloorText },
    { type: "image", floor: 1, src: "a.png", inline: false },
    { type: "image", floor: 1, src: "b.png", inline: false },
    { type: "text", floor: 2, text: secondFloorText },
    { type: "image", floor: 2, src: "c.png", inline: false }
  ], [{ index: 1, author: "楼主甲" }, { index: 2, author: "路人乙" }]);
  assert.equal(result.text, expectedText);
  assert.deepEqual(result.assets.map((asset) => asset.id), ["001", "002", "003"]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.offset), [39, 51, 83]);
  assert.equal(result.text.indexOf("{{img:001}}"), 8);
  assert.equal(result.text.indexOf("{{img:002}}"), 22);
  assert.notEqual(result.assets[0].origin.offset, result.text.indexOf("{{img:001}}"));
  assert.notEqual(result.assets[1].origin.offset, result.text.indexOf("{{img:002}}"));
  for (const asset of result.assets) {
    const placeholder = `{{img:${asset.id}}}`;
    assert.equal(result.text.slice(asset.origin.offset, asset.origin.offset + placeholder.length), placeholder);
  }
});

test("② 行内图 + 同块字面占位：优先 textOffset（含 0），缺失或无效才在本块行内回退", () => {
  const floors = [{ index: 1, author: null }];
  const text = "开头字面 {{img:001}} 然后真图 {{img:001}} 结尾";
  const literalOffset = text.indexOf("{{img:001}}");
  const realOffset = text.lastIndexOf("{{img:001}}");
  assert.equal(literalOffset, 5);
  assert.equal(realOffset, 22);
  const result = linearize([
    { type: "text", floor: 1, text },
    { type: "image", floor: 1, src: "real.png", inline: true, textOffset: realOffset }
  ], floors);
  assert.equal(result.text, text);
  assert.equal(result.assets[0].origin.offset, 22);
  assert.notEqual(result.assets[0].origin.offset, literalOffset);

  const atZero = linearize([
    { type: "text", floor: 1, text: "{{img:001}} 开头就是真行内图" },
    { type: "image", floor: 1, src: "zero.png", inline: true, textOffset: 0 }
  ], floors);
  assert.equal(atZero.assets[0].origin.offset, 0);

  const fallbackText = "本块文字 {{img:001}} 后文";
  const invalidOffsets = [undefined, -1, 9999, "0", Number.NaN];
  for (const textOffset of invalidOffsets) {
    const inlineBlock = { type: "image", floor: 1, src: "fallback.png", inline: true };
    if (textOffset !== undefined) inlineBlock.textOffset = textOffset;
    const fallback = linearize([{ type: "text", floor: 1, text: fallbackText }, inlineBlock], floors);
    assert.equal(fallback.assets[0].origin.offset, fallbackText.indexOf("{{img:001}}"));
  }

  // 所属文本块里找不到时也不能回退到全文（别的楼层）搜索。
  const otherFloorText = "别的楼才有 {{img:001}}";
  const missing = linearize([
    { type: "text", floor: 1, text: "本楼没有那个占位" },
    { type: "image", floor: 1, src: "missing.png", inline: true },
    { type: "text", floor: 2, text: otherFloorText }
  ], [{ index: 1, author: null }, { index: 2, author: null }]);
  assert.ok(missing.text.indexOf("{{img:001}}") > 0);
  assert.equal(missing.assets[0].origin.offset, -1);
});

test("③ 跨楼重复字面占位：001 仍指向第一楼真正生成的占位", () => {
  const firstText = "一楼先写个字面 {{img:001}}";
  const secondText = "二楼也写 {{img:001}} 但不是图";
  const result = linearize([
    { type: "text", floor: 1, text: firstText },
    { type: "image", floor: 1, src: "one.png", inline: false },
    { type: "text", floor: 2, text: secondText }
  ], [{ index: 1, author: null }, { index: 2, author: null }]);
  assert.equal(result.text, `${firstText}\n{{img:001}}\n\n${secondText}`);
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].id, "001");
  assert.equal(result.assets[0].origin.offset, firstText.length + 1);
  assert.notEqual(result.assets[0].origin.offset, result.text.indexOf("{{img:001}}"));
  assert.equal(result.text.split("{{img:001}}").length - 1, 3);
  assert.ok(result.text.indexOf("{{img:001}}", result.assets[0].origin.offset + 11) > result.assets[0].origin.offset);
});

test("④ 独立图与行内图混排：asset id 与 origin.offset 一一对应", () => {
  const text = "混排：字面 {{img:001}} 与 {{img:002}}，真图在尾部 {{img:002}}。";
  const inlineOffset = text.lastIndexOf("{{img:002}}");
  assert.equal(text.length, 50);
  assert.equal(inlineOffset, 38);
  const result = linearize([
    { type: "text", floor: 1, text },
    { type: "image", floor: 1, src: "standalone.png", inline: false },
    { type: "image", floor: 1, src: "inline.png", inline: true, textOffset: inlineOffset }
  ], [{ index: 1, author: null }]);
  assert.equal(result.text, `${text}\n{{img:001}}`);
  assert.deepEqual(result.assets.map((asset) => asset.id), ["001", "002"]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.offset), [51, 38]);
  assert.equal(result.assets[0].origin.offset, text.length + 1);
  for (const asset of result.assets) {
    const placeholder = `{{img:${asset.id}}}`;
    assert.equal(result.text.slice(asset.origin.offset, asset.origin.offset + placeholder.length), placeholder);
  }
});

test("⑤ 空楼层零宽与楼间 \\n\\n 归前楼：具体区间与 offset 不串楼", () => {
  const firstText = "一楼字面 {{img:001}} 正文";
  const thirdText = "三楼正文";
  const firstContent = `${firstText}\n{{img:001}}`;
  const thirdContent = `${thirdText}\n{{img:002}}`;
  const expectedText = `${firstContent}\n\n${thirdContent}`;
  assert.equal(expectedText.length, 49);
  const result = linearize([
    { type: "text", floor: 1, text: firstText },
    { type: "image", floor: 1, src: "one.png", inline: false },
    { type: "text", floor: 3, text: thirdText },
    { type: "image", floor: 3, src: "two.png", inline: false }
  ], [
    { index: 1, author: "甲" },
    { index: 2, author: "乙" },
    { index: 3, author: "丙" },
    { index: 4, author: "丁" }
  ]);
  assert.equal(result.text, expectedText);
  assert.deepEqual(result.floors.map(({ start, end }) => [start, end]), [[0, 33], [33, 33], [33, 49], [49, 49]]);
  assert.deepEqual(result.floors.map((floor) => [floor.index, floor.author]), [[1, "甲"], [2, "乙"], [3, "丙"], [4, "丁"]]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.offset), [20, 38]);
  assert.equal(result.text.slice(20, 31), "{{img:001}}");
  assert.equal(result.text.slice(38, 49), "{{img:002}}");
});

test("⑥ 重复 floor index：块和偏移进第一个 slot，第二个同名 meta 零宽（1/2/1/3）", () => {
  const firstText = "第一楼提到字面 {{img:001}}，后面放一张独立图A";
  const thirdInlineText = "三楼：{{img:002}}";
  const expectedText = `${firstText}\n{{img:001}}\n\n${thirdInlineText}`;
  assert.equal(firstText.length, 29);
  assert.equal(expectedText.length, 57);
  const result = linearize([
    { type: "text", floor: 1, text: firstText },
    { type: "image", floor: 1, src: "one.png", inline: false },
    { type: "text", floor: 3, text: thirdInlineText },
    { type: "image", floor: 3, src: "two.png", inline: true, textOffset: 3 }
  ], [
    { index: 1, author: "甲" },
    { index: 2, author: "乙" },
    { index: 1, author: "丙" },
    { index: 3, author: "丁" }
  ]);
  assert.equal(result.text, expectedText);
  assert.deepEqual(result.floors.map((floor) => floor.index), [1, 2, 1, 3]);
  assert.deepEqual(result.floors.map((floor) => [floor.start, floor.end]), [[0, 43], [43, 43], [43, 43], [43, 57]]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.offset), [30, 46]);
  assert.equal(result.text.slice(30, 41), "{{img:001}}");
  assert.equal(result.text.slice(46, 57), "{{img:002}}");
});

test("⑦ 孤儿图片块 floor 不在元信息：offset 恒为 -1（不搜同 id 字面），记录仍在", () => {
  const firstText = "一楼正文提到字面 {{img:001}}，不是图片";
  const secondText = "二楼正文";
  const result = linearize([
    { type: "text", floor: 1, text: firstText },
    { type: "image", floor: 9, src: "orphan.png", inline: false },
    { type: "text", floor: 2, text: secondText }
  ], [{ index: 1, author: "甲" }, { index: 2, author: "乙" }]);
  assert.equal(result.text, `${firstText}\n\n${secondText}`);
  assert.equal(result.floors.length, 2);
  assert.deepEqual(result.floors.map((floor) => [floor.index, floor.author]), [[1, "甲"], [2, "乙"]]);
  assert.ok(result.text.indexOf("{{img:001}}") >= 0);
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].id, "001");
  assert.equal(result.assets[0].origin.floor, 9);
  assert.equal(result.assets[0].origin.offset, -1);

  const inlineOrphan = linearize([
    { type: "text", floor: 9, text: "孤儿楼行内文字 {{img:001}}" },
    { type: "image", floor: 9, src: "orphan-inline.png", inline: true, textOffset: 6 }
  ], [{ index: 1, author: "甲" }]);
  assert.equal(inlineOrphan.text, "");
  assert.equal(inlineOrphan.floors[0].start, 0);
  assert.equal(inlineOrphan.floors[0].end, 0);
  assert.equal(inlineOrphan.assets.length, 1);
  assert.equal(inlineOrphan.assets[0].origin.floor, 9);
  assert.equal(inlineOrphan.assets[0].origin.offset, -1);
});

test("⑧ 无字面占位回归：普通独立图、行内图、多图 offset 与全文 indexOf 一致", () => {
  const firstText = "开场白 {{img:001}} 结束";
  const secondText = "后半段 {{img:004}} 收尾";
  const result = linearize([
    { type: "text", floor: 1, text: firstText },
    { type: "image", floor: 1, src: "a.png", inline: true, textOffset: firstText.indexOf("{{img:001}}") },
    { type: "image", floor: 1, src: "b.png", inline: false },
    { type: "image", floor: 1, src: "c.png", inline: false },
    { type: "text", floor: 1, text: secondText },
    { type: "image", floor: 1, src: "d.png", inline: true, textOffset: secondText.indexOf("{{img:004}}") }
  ], [{ index: 1, author: null }]);
  assert.equal(result.text, `${firstText}\n{{img:002}}\n{{img:003}}\n${secondText}`);
  assert.deepEqual(result.assets.map((asset) => asset.id), ["001", "002", "003", "004"]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.offset), [4, 19, 31, 47]);
  for (const asset of result.assets) {
    const placeholder = `{{img:${asset.id}}}`;
    assert.equal(asset.origin.offset, result.text.indexOf(placeholder));
    assert.equal(result.text.slice(asset.origin.offset, asset.origin.offset + placeholder.length), placeholder);
  }
});

test("⑨ index=0 楼层合法：保留楼层并指向正确的行内与独立图占位", () => {
  const text = "开头{{img:001}}结尾";
  const inlineOffset = text.indexOf("{{img:001}}");
  const result = linearize([
    { type: "text", floor: 0, text },
    { type: "image", floor: 0, src: "zero-inline.png", inline: true, textOffset: inlineOffset },
    { type: "image", floor: 0, src: "zero-standalone.png", inline: false }
  ], [{ index: 0, author: "UID:00000000" }]);
  assert.equal(result.error, undefined);
  assert.equal(result.floors.length, 1);
  assert.equal(result.floors[0].index, 0);
  assert.equal(result.floors[0].author, "UID:00000000");
  assert.equal(result.floors[0].start, 0);
  assert.equal(result.floors[0].end, result.text.length);
  assert.equal(result.text, `${text}\n{{img:002}}`);
  assert.deepEqual(result.assets.map((asset) => asset.id), ["001", "002"]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.floor), [0, 0]);
  assert.deepEqual(result.assets.map((asset) => asset.origin.offset), [inlineOffset, text.length + 1]);
  for (const asset of result.assets) {
    const placeholder = `{{img:${asset.id}}}`;
    assert.equal(result.text.slice(asset.origin.offset, asset.origin.offset + placeholder.length), placeholder);
  }
});

test("⑩ 999 张图可线性化；1000 张图硬拒且不生成四位占位", () => {
  const makeBlocks = (count) => Array.from({ length: count }, (_, index) => ({
    type: "image",
    floor: 1,
    src: `batch-${index}.png`,
    inline: false
  }));
  const floors = [{ index: 1, author: "UID:00000001" }];

  const atLimit = linearize(makeBlocks(999), floors);
  assert.equal(atLimit.error, undefined);
  assert.equal(atLimit.assets.length, 999);
  assert.equal(atLimit.assets[998].id, "999");
  assert.equal(atLimit.assets[998].origin.offset, atLimit.text.indexOf("{{img:999}}"));
  assert.equal(atLimit.text.split("\n").length, 999);
  assert.equal(atLimit.text.includes("{{img:1000}}"), false);

  const overLimit = linearize(makeBlocks(1000), floors);
  assert.equal(overLimit.error, "图片超过 999 张，无法导入；请缩小导入范围。");
  assert.equal(overLimit.text, "");
  assert.deepEqual(overLimit.assets, []);
  assert.deepEqual(overLimit.floors, []);
});
