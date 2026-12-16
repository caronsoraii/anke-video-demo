import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDemoServer } from "../src/server.mjs";

async function listening(server) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function closing(server) {
  await new Promise((resolve) => {
    server.closeAllConnections?.();
    server.close(resolve);
  });
}

test("本地服务健康检查只绑定回环地址并声明演示版本", async () => {
  const server = createDemoServer();
  const origin = await listening(server);
  try {
    assert.equal(server.address().address, "127.0.0.1");
    const response = await fetch(`${origin}/api/health`);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.ok, true);
    assert.equal(data.demo, "M0");
    const home = await fetch(`${origin}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /骰幕 · 安科视频工坊/);
    const missing = await fetch(`${origin}/api/export/不存在`);
    assert.equal(missing.status, 404);
  } finally {
    await closing(server);
  }
});

test("中文文件名成片可完整下载、分段拖动回放，并拒绝路径穿越", async () => {
  const mainServer = createDemoServer();
  const origin = await listening(mainServer);
  let tempRoot = null;
  let server = null;
  try {
    // 用真实项目根检查静态界面，再用独立临时根放一个中文名的伪成片验证范围传输。
    const health = await fetch(`${origin}/api/health`);
    assert.equal(health.status, 200);
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "骰幕-范围测试-"));
    fs.mkdirSync(path.join(tempRoot, "exports"));
    const bytes = Buffer.from(Array.from({ length: 4096 }, (_, i) => i % 251));
    fs.writeFileSync(path.join(tempRoot, "exports", "雾港·小样-测试.mp4"), bytes);
    server = createDemoServer({ root: tempRoot });
    const base = await listening(server);
    const encoded = `/exports/${encodeURIComponent("雾港·小样-测试.mp4")}`;
    const full = await fetch(base + encoded);
    assert.equal(full.status, 200);
    assert.match(full.headers.get("content-type"), /video\/mp4/);
    assert.equal((await full.arrayBuffer()).byteLength, bytes.length);
    const range = await fetch(base + encoded, { headers: { Range: "bytes=1000-1999" } });
    assert.equal(range.status, 206);
    assert.equal(range.headers.get("content-range"), "bytes 1000-1999/4096");
    assert.deepEqual(Buffer.from(await range.arrayBuffer()), bytes.subarray(1000, 2000));
    const outside = await fetch(`${base}/exports/..%2Fserver.mjs`);
    assert.equal(outside.status, 400);
  } finally {
    if (server) await closing(server);
    await closing(mainServer);
    if (tempRoot) fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
