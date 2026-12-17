import test from "node:test";
import assert from "node:assert/strict";
import { crc32 as nativeCrc32 } from "node:zlib";
import {
  crc32,
  crc32Update,
  buildStoredZip,
  buildStoredZipParts,
  buildStoredZipBlob,
  parseStoredZip,
  validateZipEntryName
} from "../src/core/zip-store.js";

const encoder = new TextEncoder();
const sameBytes = (actual, expected) => {
  assert.equal(actual.byteLength, expected.byteLength);
  for (let i = 0; i < expected.byteLength; i += 1) assert.equal(actual[i], expected[i], `第 ${i} 字节不一致`);
};

test("W7e ZIP CRC32：已知向量、空输入、按 1 MiB 分块连续 feed 与一次算一致", () => {
  const known = encoder.encode("123456789");
  assert.equal(crc32(known), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
  assert.equal(crc32Update(0, known), 0xcbf43926);

  let perByte = 0;
  for (const byte of known) perByte = crc32Update(perByte, Uint8Array.of(byte));
  assert.equal(perByte, 0xcbf43926);

  const big = new Uint8Array(1024 * 1024 + 77);
  for (let i = 0; i < big.length; i += 1) big[i] = (i * 131 + 17) & 0xff;
  let chunked = 0;
  let chunks = 0;
  for (let offset = 0; offset < big.length; offset += 1024 * 1024) {
    chunked = crc32Update(chunked, big.subarray(offset, Math.min(offset + 1024 * 1024, big.length)));
    chunks += 1;
  }
  assert.equal(chunks, 2);
  assert.equal(chunked, crc32(big));
  // 用 Node 内置 zlib.crc32 独立对一次大块结果交叉核对。
  assert.equal(chunked, nativeCrc32(big) >>> 0);
  assert.equal(crc32Update(chunked, new Uint8Array(0)), chunked);
});

test("W7e ZIP store：ASCII 条目/二进制/空文件往返正确，拒绝坏条目名与重名，损坏 CRC 可检出", async () => {
  const date = new Date(2026, 11, 17, 20, 30, 44);
  const payload = new Uint8Array([0, 1, 2, 3, 254, 255, 0x50, 0x4b, 0x03, 0x04, 200, 100, 50]);
  const entries = [
    { name: "dice-reel-bundle/project.json", data: encoder.encode('{"title":"测试"}') },
    { name: "dice-reel-bundle/assets/001-demo.png", data: payload },
    { name: "dice-reel-bundle/empty.bin", data: new Uint8Array(0) }
  ];
  const zip = buildStoredZip(entries, { date });
  assert.ok(zip instanceof Uint8Array);
  const parsed = parseStoredZip(zip);
  assert.deepEqual(parsed.entries.map((entry) => entry.name), entries.map((entry) => entry.name));
  parsed.entries.forEach((entry, index) => {
    sameBytes(entry.data, entries[index].data);
    assert.equal(entry.size, entries[index].data.byteLength);
    assert.equal(entry.crc32, crc32(entries[index].data));
    assert.equal(entry.method, 0);
    assert.equal(entry.flags, 0);
    assert.equal((entry.flags & 0x0800) === 0, true);
  });
  assert.equal(parsed.entries[0].size, encoder.encode('{"title":"测试"}').byteLength);
  assert.equal(parsed.entries[2].size, 0);
  assert.equal(parsed.entries[2].crc32, 0);

  // Blob parts 路径：data 必须仍是原 Blob 引用（不把整图拷进 JS），且用自己解析器往返一致。
  const blob = new Blob([payload]);
  const blobParts = buildStoredZipParts([{ name: "dice-reel-bundle/assets/001-demo.png", data: blob, size: blob.size, crc32: crc32(payload) }], { date });
  assert.equal(blobParts[1], blob);
  const blobZip = buildStoredZipBlob([{ name: "dice-reel-bundle/assets/001-demo.png", data: blob, size: blob.size, crc32: crc32(payload) }], { date });
  assert.equal(blobZip.type, "application/zip");
  const blobParsed = parseStoredZip(new Uint8Array(await blobZip.arrayBuffer()));
  sameBytes(blobParsed.entries[0].data, payload);
  assert.equal(blobParsed.entries[0].name, "dice-reel-bundle/assets/001-demo.png");
  assert.throws(() => buildStoredZipParts([{ name: "dice-reel-bundle/blob.bin", data: blob }]), /分块/);

  assert.equal(validateZipEntryName("dice-reel-bundle/assets/001-demo.png"), "dice-reel-bundle/assets/001-demo.png");
  for (const badName of ["assets/中文.png", "/etc/passwd", "assets/../evil.png", "../evil.png", "assets\\evil.png", "C:/evil.png", "assets/\u0001evil.png", "assets//evil.png", "assets/./evil.png"]) {
    assert.throws(() => buildStoredZip([{ name: badName, data: Uint8Array.of(1) }]), Error, `应拒绝坏条目名 ${JSON.stringify(badName)}`);
  }
  assert.throws(() => buildStoredZip([
    { name: "dice-reel-bundle/dup.txt", data: Uint8Array.of(1) },
    { name: "dice-reel-bundle/dup.txt", data: Uint8Array.of(2) }
  ]), /重复/);

  // 损坏一个数据字节后 CRC32 必须被发现。
  const at = Buffer.from(zip.buffer, zip.byteOffset, zip.byteLength).indexOf(Buffer.from(payload));
  assert.ok(at > 0);
  const corrupted = Uint8Array.from(zip);
  corrupted[at + 3] ^= 0xff;
  assert.throws(() => parseStoredZip(corrupted), /CRC32/);
});
