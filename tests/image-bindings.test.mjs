import test from "node:test";
import assert from "node:assert/strict";
import { imageMatchKey, matchImageNames } from "../src/core/image-bindings.js";

const URL_PIC_SRC = "https://image.gululu.world/old/url-pic-931e1ce0ec0a49808001ab0790ee8cf3.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp";
const UUID_SRC = "https://image.gululu.world/gululu-default/2022-12-09/d38d0f47-2aab-4a4a-9978-ada3b9d61f52.jpg~tplv-4e5doqvu2n-compressed:900:900:q30.webp";

test("图片 ID：url-pic 形 CDN 地址截掉 ~tplv 与扩展名并转小写", () => {
  assert.equal(imageMatchKey(URL_PIC_SRC), "url-pic-931e1ce0ec0a49808001ab0790ee8cf3");
  assert.equal(
    imageMatchKey("https://IMAGE.EXAMPLE/OLD/URL-PIC-931E1CE0EC0A49808001AB0790EE8CF3.PNG~tplv-x.webp?sign=abc#hash"),
    "url-pic-931e1ce0ec0a49808001ab0790ee8cf3"
  );
});

test("图片 ID：UUID 形真实地址只留目录最后一段的文件名主体", () => {
  assert.equal(imageMatchKey(UUID_SRC), "d38d0f47-2aab-4a4a-9978-ada3b9d61f52");
  assert.equal(
    imageMatchKey("https://image.example/gululu-default/2022-12-09/%355aa66bb-cc77-48dd-99ee-0011223344ff.png~tplv-a.webp"),
    "55aa66bb-cc77-48dd-99ee-0011223344ff"
  );
});

test("图片 ID：data/blob/空/短 key/无法解析均返回 null", () => {
  assert.equal(imageMatchKey("data:image/png;base64,iVBORw0KGgo="), null);
  assert.equal(imageMatchKey("blob:https://example.invalid/12345678-1234-1234-1234-123456789abc"), null);
  assert.equal(imageMatchKey(""), null);
  assert.equal(imageMatchKey("   "), null);
  assert.equal(imageMatchKey("https://image.example/short.png"), null);
  assert.equal(imageMatchKey("images/01.png"), null);
  assert.equal(imageMatchKey("http://[无法解析"), null);
  assert.equal(imageMatchKey(null), null);
  assert.equal(imageMatchKey(undefined), null);
});

test("文件名唯一子串命中：不区分大小写，按 asset 顺序返回绑定的原名", () => {
  const assets = [
    { id: "001", src: URL_PIC_SRC },
    { id: "002", src: UUID_SRC }
  ];
  const fileNames = [
    "另存-URL-PIC-931E1CE0EC0A49808001AB0790EE8CF3.png",
    "副本-d38d0f47-2aab-4a4a-9978-ada3b9d61f52.jpg",
    "无关图片.png"
  ];
  assert.deepEqual(matchImageNames(assets, fileNames), {
    matched: [
      { id: "001", name: "另存-URL-PIC-931E1CE0EC0A49808001AB0790EE8CF3.png" },
      { id: "002", name: "副本-d38d0f47-2aab-4a4a-9978-ada3b9d61f52.jpg" }
    ],
    ambiguous: [],
    unmatched: []
  });
});

test("多个文件命中同一 ID 时记为 ambiguous，不进入 matched，不猜", () => {
  const names = [
    "旧版-url-pic-931e1ce0ec0a49808001ab0790ee8cf3.png",
    "新版-url-pic-931e1ce0ec0a49808001ab0790ee8cf3.webp"
  ];
  const result = matchImageNames([{ id: "001", src: URL_PIC_SRC }], names);
  assert.deepEqual(result.matched, []);
  assert.deepEqual(result.ambiguous, [{ id: "001", key: "url-pic-931e1ce0ec0a49808001ab0790ee8cf3", names }]);
  assert.deepEqual(result.unmatched, []);
});

test("0 候选或无 src 时记为 unmatched，原样留下 key", () => {
  const assets = [
    { id: "001", src: URL_PIC_SRC },
    { id: "002", src: "" },
    { id: "003", src: "data:image/png;base64,iVBORw0KGgo=" }
  ];
  const result = matchImageNames(assets, ["完全无关的图片.png"]);
  assert.deepEqual(result.matched, []);
  assert.deepEqual(result.ambiguous, []);
  assert.deepEqual(result.unmatched, [
    { id: "001", key: "url-pic-931e1ce0ec0a49808001ab0790ee8cf3" },
    { id: "002", key: null },
    { id: "003", key: null }
  ]);
});
