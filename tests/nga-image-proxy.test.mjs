import test from "node:test";
import assert from "node:assert/strict";
import {
  createDemoServer,
  NGA_IMAGE_DEFAULT_TIMEOUT_MS,
  NGA_IMAGE_MAX_BYTES,
  NGA_IMAGE_MAX_CONCURRENT,
  NGA_IMAGE_USER_AGENT
} from "../src/server.mjs";

// W7h：全部走 127.0.0.1 的本地服务 + 注入的 fake fetch；不访问真实 NGA，不写临时文件。
const NGA_HOST = "https://img.nga.cn";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

async function startProxy(fakeFetch, options = {}) {
  const server = createDemoServer({ testOnlyNgaImageFetch: fakeFetch, ...options });
  const base = await listening(server);
  return { server, base, close: () => closing(server) };
}

function proxyUrl(base, target) {
  return `${base}/api/nga-image?url=${encodeURIComponent(target)}`;
}

function requestImage(base, target, headers = {}) {
  return fetch(proxyUrl(base, target), { headers: { "Sec-Fetch-Site": "same-origin", ...headers } });
}

function sampleBytes(length, seed = 0) {
  const out = Buffer.allocUnsafe(length);
  for (let i = 0; i < length; i += 1) out[i] = (i * 37 + seed) & 0xff;
  return out;
}

async function expectJsonError(response, status) {
  assert.equal(response.status, status, `期望 HTTP ${status}，实际 ${response.status}`);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match(response.headers.get("content-type") || "", /^application\/json/i);
  assert.equal(response.headers.get("content-disposition"), null);
  const data = await response.json();
  assert.equal(data.ok, false);
  assert.equal(typeof data.error, "string");
  assert.ok(data.error.length > 0);
  return data;
}

async function waitFor(predicate, message, timeout = 2000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await sleep(5);
  }
  throw new Error(`等待超时：${message}`);
}

// 按需生产字节的 Web ReadableStream；可模拟中途读取异常、提前结束或取消。
function makeByteStream(totalBytes, { chunkSize = 64 * 1024, errorAt = null } = {}) {
  const state = { pulled: 0, cancelled: false };
  let sent = 0;
  let errorSent = false;
  const stream = new ReadableStream({
    pull(controller) {
      if (errorAt !== null && sent >= errorAt) {
        if (!errorSent) {
          errorSent = true;
          controller.error(new Error("合成的上游读取异常"));
        }
        return;
      }
      if (sent >= totalBytes) {
        controller.close();
        return;
      }
      const usableEnd = errorAt !== null ? Math.min(totalBytes, errorAt) : totalBytes;
      const size = Math.min(chunkSize, usableEnd - sent);
      if (size <= 0) return;
      const chunk = Buffer.alloc(size, (sent / Math.max(1, chunkSize)) & 0x7f);
      sent += size;
      state.pulled = sent;
      controller.enqueue(chunk);
    },
    cancel() {
      state.cancelled = true;
    }
  });
  return { stream, state };
}

async function fetchOutcome(url, headers = { "Sec-Fetch-Site": "same-origin" }) {
  let response = null;
  let body = null;
  let error = null;
  try {
    response = await fetch(url, { headers });
    try {
      body = Buffer.from(await response.arrayBuffer());
    } catch (readError) {
      error = readError;
    }
  } catch (requestError) {
    error = requestError;
  }
  return { response, body, error, status: response?.status ?? null };
}

test("W7h 代理：合法图片字节/类型/长度/no-store 原样转发，出站只带浏览器 UA 与 Accept", async () => {
  const bytes = sampleBytes(4097, 11);
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(bytes, {
      status: 200,
      headers: { "Content-Type": "image/png; charset=binary", "Content-Length": String(bytes.length) }
    });
  };
  const { server, base, close } = await startProxy(fakeFetch);
  try {
    const target = `${NGA_HOST}/attachments/w7h/sample.png?token=not-logged&x=1`;
    const response = await fetch(proxyUrl(base, target), {
      headers: {
        "Sec-Fetch-Site": "same-origin",
        "Cookie": "session=SECRET_COOKIE",
        "Authorization": "Bearer SECRET_AUTH",
        "X-Custom-Inbound": "SECRET_CUSTOM",
        "User-Agent": "INBOUND_UA_SHOULD_NOT_LEAK",
        "Referer": `${base}/`
      }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png; charset=binary");
    assert.equal(response.headers.get("content-length"), String(bytes.length));
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("content-disposition"), null);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, target);
    assert.equal(calls[0].init.method, "GET");
    assert.equal(calls[0].init.redirect, "manual");
    assert.ok(calls[0].init.signal instanceof AbortSignal);
    const outbound = Object.fromEntries(new Headers(calls[0].init.headers).entries());
    assert.deepEqual(Object.keys(outbound).sort(), ["accept", "user-agent"]);
    assert.equal(outbound.accept, "image/*");
    assert.equal(outbound["user-agent"], NGA_IMAGE_USER_AGENT);
    assert.match(outbound["user-agent"], /Mozilla\/5\.0.*Chrome\/\d+/);
    const serializedHeaders = JSON.stringify(outbound).toLowerCase();
    for (const forbidden of ["cookie", "authorization", "secret_cookie", "secret_auth", "secret_custom", "inbound_ua", "referer"]) {
      assert.ok(!serializedHeaders.includes(forbidden), `出站头不得包含 ${forbidden}`);
    }
    assert.equal(server.address().address, "127.0.0.1");
  } finally {
    await close();
  }
});

test("W7h 代理：固定路由只支持 GET（其他方法 405），未知路径仍 404", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return new Response(sampleBytes(16), { status: 200, headers: { "Content-Type": "image/png", "Content-Length": "16" } });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const url = proxyUrl(base, `${NGA_HOST}/ok.png`);
    for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
      const response = await fetch(url, { method, headers: { "Sec-Fetch-Site": "same-origin" } });
      const data = await expectJsonError(response, 405);
      assert.match(data.error, /GET/);
    }
    const head = await fetch(url, { method: "HEAD", headers: { "Sec-Fetch-Site": "same-origin" } });
    assert.equal(head.status, 405);
    assert.equal(head.headers.get("cache-control"), "no-store");
    const unknown = await fetch(`${base}/api/nga-image/extra?url=${encodeURIComponent(`${NGA_HOST}/ok.png`)}`, {
      headers: { "Sec-Fetch-Site": "same-origin" }
    });
    assert.equal(unknown.status, 404);
    assert.equal((await unknown.json()).ok, false);
    assert.equal(calls, 0);
  } finally {
    await close();
  }
});

test("W7h 代理：缺失/重复/超长/畸形 URL、非 http(s)、userinfo/异常端口/他站/IP/伪后缀一律拒绝且不 fetch", async () => {
  let calls = 0;
  const fakeFetch = async (url) => {
    calls += 1;
    assert.equal(url, `${NGA_HOST}/ok.png`);
    return new Response(sampleBytes(16), { status: 200, headers: { "Content-Type": "image/png", "Content-Length": "16" } });
  };
  // 额外传入伪选项，证明 host 白名单/上限不由 options 覆盖。
  const { base, close } = await startProxy(fakeFetch, {
    testOnlyNgaImageHost: "evil.example",
    allowedImageHost: "evil.example",
    imageHost: "evil.example",
    ngaImageMaxBytes: 1
  });
  try {
    const cases = [
      { label: "缺失 url", path: "/api/nga-image", allowed: [400] },
      { label: "空 url", path: "/api/nga-image?url=", allowed: [400] },
      {
        label: "重复 url",
        path: `/api/nga-image?url=${encodeURIComponent(`${NGA_HOST}/a.png`)}&url=${encodeURIComponent(`${NGA_HOST}/b.png`)}`,
        allowed: [400]
      },
      {
        label: "超过 2048 字符",
        target: `${NGA_HOST}/${"a".repeat(2100)}`,
        allowed: [400]
      },
      { label: "换行控制字符", target: `${NGA_HOST}/a.png\n`, allowed: [400] },
      { label: "畸形绝对地址", target: "http://[::1", allowed: [400] },
      { label: "相对地址", target: "/a.png", allowed: [400] },
      { label: "协议相对地址", target: "//img.nga.cn/a.png", allowed: [400] },
      { label: "data URL", target: "data:image/png;base64,AAAA", allowed: [400, 403] },
      { label: "file URL", target: "file:///C:/secret.png", allowed: [400, 403] },
      { label: "javascript URL", target: "javascript:alert(1)", allowed: [400, 403] },
      { label: "ftp URL", target: "ftp://img.nga.cn/a.png", allowed: [400, 403] },
      { label: "其他 host", target: "https://evil.example/a.png", allowed: [403] },
      { label: "img.nga.cn.evil.com", target: "https://img.nga.cn.evil.example/a.png", allowed: [403] },
      { label: "evil.cn 路径含白名单", target: "https://evil.example/img.nga.cn/a.png", allowed: [403] },
      { label: "userinfo 伪装 host", target: "https://user:pass@img.nga.cn/a.png", allowed: [403] },
      { label: "@ 把 host 指向他站", target: "https://img.nga.cn@evil.example/a.png", allowed: [403] },
      { label: "IPv4 字面量", target: "http://127.0.0.1/a.png", allowed: [403] },
      { label: "IPv6 字面量", target: "http://[::1]/a.png", allowed: [403] },
      { label: "非默认端口", target: "https://img.nga.cn:8443/a.png", allowed: [403] },
      { label: "host 尾随点", target: "https://img.nga.cn./a.png", allowed: [403] }
    ];
    for (const item of cases) {
      const path = item.path ?? `/api/nga-image?url=${encodeURIComponent(item.target)}`;
      const response = await fetch(base + path, { headers: { "Sec-Fetch-Site": "same-origin" } });
      assert.ok(item.allowed.includes(response.status), `${item.label}: 期望 ${item.allowed.join("/")}，实际 ${response.status}`);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const data = await response.json();
      assert.equal(data.ok, false, item.label);
      assert.equal(typeof data.error, "string");
      assert.ok(data.error.length > 0);
      for (const secret of ["user:pass", "evil.example", "secret.png"]) assert.ok(!JSON.stringify(data).includes(secret), `${item.label} 不应回显输入地址`);
    }
    assert.equal(calls, 0, "非法地址不得触发任何上游 fetch");

    // 合法地址 + 额外 query/伪选项：仍只把原 img.nga.cn URL 交给上游，白名单/上限/超时未被覆盖。
    const ok = await fetch(`${proxyUrl(base, `${NGA_HOST}/ok.png`)}&host=evil.example&redirect=evil.example`, {
      headers: { "Sec-Fetch-Site": "same-origin" }
    });
    assert.equal(ok.status, 200);
    assert.equal((await ok.arrayBuffer()).byteLength, 16);
    assert.equal(calls, 1);
    assert.equal(NGA_IMAGE_DEFAULT_TIMEOUT_MS, 15000);
    assert.equal(NGA_IMAGE_MAX_BYTES, 20 * 1024 * 1024);
    assert.equal(NGA_IMAGE_MAX_CONCURRENT, 2);
  } finally {
    await close();
  }
});

test("W7h 代理：同源证据缺失/异源/cross-site/same-site/none 全拒，Origin 或 Sec-Fetch-Site 合格才放行", async () => {
  const bytes = sampleBytes(256, 3);
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return new Response(bytes, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": String(bytes.length) } });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const port = new URL(base).port;
    const cases = [
      { label: "两者都缺失", headers: {}, allowed: [403] },
      { label: "仅同源 Referer 不能作为唯一证据", headers: { Referer: `${base}/` }, allowed: [403] },
      { label: "Origin 为 null", headers: { Origin: "null" }, allowed: [403] },
      { label: "Origin 是 https 版本", headers: { Origin: base.replace("http://", "https://") }, allowed: [403] },
      { label: "Origin localhost 异 host", headers: { Origin: `http://localhost:${port}` }, allowed: [403] },
      { label: "Origin 其他站点", headers: { Origin: "https://evil.example" }, allowed: [403] },
      { label: "Sec-Fetch-Site cross-site", headers: { "Sec-Fetch-Site": "cross-site" }, allowed: [403] },
      { label: "Sec-Fetch-Site same-site", headers: { "Sec-Fetch-Site": "same-site" }, allowed: [403] },
      { label: "Sec-Fetch-Site none", headers: { "Sec-Fetch-Site": "none" }, allowed: [403] },
      { label: "Origin 合格但 Sec-Fetch-Site cross-site", headers: { Origin: base, "Sec-Fetch-Site": "cross-site" }, allowed: [403] },
      { label: "Origin 错误但 Sec-Fetch-Site same-origin", headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "same-origin" }, allowed: [403] },
      { label: "仅 Origin 等于 Host 推出的本服务 origin", headers: { Origin: base }, allowed: [200] },
      { label: "仅 Sec-Fetch-Site same-origin", headers: { "Sec-Fetch-Site": "same-origin" }, allowed: [200] },
      { label: "Origin + Sec-Fetch-Site 均同源", headers: { Origin: base, "Sec-Fetch-Site": "same-origin" }, allowed: [200] }
    ];
    let successes = 0;
    for (const item of cases) {
      const response = await fetch(proxyUrl(base, `${NGA_HOST}/same-origin.png`), { headers: item.headers });
      if (item.allowed[0] === 200) {
        assert.equal(response.status, 200, item.label);
        assert.equal((await response.arrayBuffer()).byteLength, bytes.length);
        successes += 1;
      } else {
        const data = await expectJsonError(response, 403);
        assert.match(data.error, /同源|Chrome\/Edge/);
        assert.match(data.error, /新版 Chrome\/Edge/);
      }
    }
    assert.equal(calls, successes);
  } finally {
    await close();
  }
});

test("W7h 代理：上游 403/404/429/567 均为含状态的可读 JSON，不回传上游正文", async () => {
  const statuses = [403, 404, 429, 567];
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    const status = Number(new URL(url).pathname.split("/").pop().replace(".png", ""));
    return new Response(`<html><body>UPSTREAM_BODY_SECRET_${status}</body></html>`, {
      status,
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    for (const status of statuses) {
      const response = await requestImage(base, `${NGA_HOST}/w7h/${status}.png`);
      const data = await expectJsonError(response, status);
      assert.ok(data.error.includes(String(status)), `错误文案需含状态 ${status}`);
      assert.equal(data.upstreamStatus, status);
      const serialized = JSON.stringify(data);
      assert.ok(!serialized.includes("UPSTREAM_BODY_SECRET"));
      assert.ok(!serialized.includes("<html"));
      assert.match(response.headers.get("content-type"), /application\/json/);
      assert.equal(response.headers.get("content-disposition"), null);
    }
    assert.equal(calls.length, statuses.length);
  } finally {
    await close();
  }
});

test("W7h 代理：200 text/html 或无类型拒为 415；2xx 但非 200（204/206）不当完整图片", async () => {
  const fakeFetch = async (url) => {
    const pathname = new URL(url).pathname;
    if (pathname.endsWith("/html.png")) {
      return new Response("<html><body>合成验证码挑战页，不应被当图</body></html>", {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }
    if (pathname.endsWith("/no-type.png")) {
      const { stream } = makeByteStream(64);
      return new Response(stream, { status: 200 });
    }
    if (pathname.endsWith("/204.png")) return new Response(null, { status: 204, headers: { "Content-Type": "image/png" } });
    if (pathname.endsWith("/206.png")) {
      return new Response(sampleBytes(64), { status: 206, headers: { "Content-Type": "image/png", "Content-Length": "64" } });
    }
    throw new Error("测试不应请求其他地址");
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    for (const name of ["html.png", "no-type.png"]) {
      const response = await requestImage(base, `${NGA_HOST}/w7h/${name}`);
      const data = await expectJsonError(response, 415);
      assert.match(data.error, /image\/\*|不是图片|缺少类型/);
      assert.ok(!data.error.includes("合成验证码"));
    }
    for (const [name, status] of [["204.png", 204], ["206.png", 206]]) {
      const response = await requestImage(base, `${NGA_HOST}/w7h/${name}`);
      const data = await expectJsonError(response, 502);
      assert.ok(data.error.includes(String(status)));
      assert.equal(data.upstreamStatus, status);
    }
  } finally {
    await close();
  }
});

test("W7h 代理：上游连接异常为可读 502，超时为可读 504（fake 不响应 signal 也释放槽位）", async () => {
  const good = sampleBytes(120, 4);
  const fakeFetch = async (url) => {
    if (url.endsWith("/hang.png")) return await new Promise(() => {});
    if (url.endsWith("/fail.png")) throw new Error("ECONNRESET_INTERNAL_SECRET");
    return new Response(good, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": String(good.length) } });
  };
  const { base, close } = await startProxy(fakeFetch, { testOnlyNgaImageTimeoutMs: 120 });
  try {
    const startedAt = Date.now();
    const timeoutResponse = await requestImage(base, `${NGA_HOST}/w7h/hang.png`);
    const elapsed = Date.now() - startedAt;
    const timeoutData = await expectJsonError(timeoutResponse, 504);
    assert.match(timeoutData.error, /超时/);
    assert.ok(!JSON.stringify(timeoutData).includes("ECONNRESET_INTERNAL_SECRET"));
    assert.ok(elapsed < 3000, `短超时应快速返回，实际 ${elapsed}ms`);

    const connectResponse = await requestImage(base, `${NGA_HOST}/w7h/fail.png`);
    const connectData = await expectJsonError(connectResponse, 502);
    assert.match(connectData.error, /无法连接图片站/);
    assert.ok(!JSON.stringify(connectData).includes("ECONNRESET_INTERNAL_SECRET"));
    assert.ok(!JSON.stringify(connectData).includes("<"));

    const ok = await requestImage(base, `${NGA_HOST}/w7h/after-timeout.png`);
    assert.equal(ok.status, 200);
    assert.deepEqual(Buffer.from(await ok.arrayBuffer()), good);
  } finally {
    await close();
  }
});

test("W7h 代理：Content-Length 超 20MB 在发 200 前拒 413，错误 no-store", async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    const { stream } = makeByteStream(64);
    return new Response(stream, {
      status: 200,
      headers: { "Content-Type": "image/png", "Content-Length": String(NGA_IMAGE_MAX_BYTES + 1) }
    });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const response = await requestImage(base, `${NGA_HOST}/w7h/too-large-declared.png`);
    const data = await expectJsonError(response, 413);
    assert.match(data.error, /20 MB/);
    assert.equal(response.headers.get("content-disposition"), null);
    assert.equal(calls, 1);
  } finally {
    await close();
  }
});

test("W7h 代理：无 Content-Length 的流超过 20MB 时在 200 后立即断开客户端，绝不返回截断体当成功", async () => {
  let sendBig = true;
  let states = [];
  const small = sampleBytes(77, 9);
  const fakeFetch = async () => {
    if (sendBig) {
      const made = makeByteStream(NGA_IMAGE_MAX_BYTES + 4 * 1024 * 1024, { chunkSize: 1024 * 1024 });
      states.push(made.state);
      return new Response(made.stream, { status: 200, headers: { "Content-Type": "image/png" } });
    }
    return new Response(small, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": String(small.length) } });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const outcome = await fetchOutcome(proxyUrl(base, `${NGA_HOST}/w7h/stream-over-limit.png`));
    // 未声明长度的合法 image/* 响应会先收到 200 头；随后越界必须 destroy，客户端读取必须失败且拿不到完整 body。
    assert.equal(outcome.status, 200);
    assert.ok(outcome.error, "超过 20MB 的流必须让客户端读取失败");
    assert.equal(outcome.body, null);
    assert.equal(outcome.response.headers.get("content-disposition"), null);
    assert.equal(outcome.response.headers.get("cache-control"), "no-store");
    await waitFor(() => states.length === 1 && states[0].pulled > NGA_IMAGE_MAX_BYTES, "上游应读到超过上限");
    await waitFor(() => states[0].cancelled, "服务端越界后应取消上游读取");

    sendBig = false;
    let followUp = null;
    for (let i = 0; i < 50; i += 1) {
      followUp = await requestImage(base, `${NGA_HOST}/w7h/after-over-limit.png`);
      if (followUp.status !== 429) break;
      await followUp.arrayBuffer();
      await sleep(10);
    }
    assert.equal(followUp.status, 200, "断开后并发槽必须释放");
    assert.deepEqual(Buffer.from(await followUp.arrayBuffer()), small);
  } finally {
    await close();
  }
});

test("W7h 代理：Content-Length 提前结束/超出声明/上游流中途报错，都让客户端读取失败而不是完整成功", async () => {
  const fakeFetch = async (url) => {
    const name = new URL(url).pathname.split("/").pop();
    if (name === "short.png") {
      const made = makeByteStream(60, { chunkSize: 64 });
      return new Response(made.stream, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": "160" } });
    }
    if (name === "extra.png") {
      const made = makeByteStream(200, { chunkSize: 64 });
      return new Response(made.stream, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": "100" } });
    }
    if (name === "error.png") {
      const made = makeByteStream(200, { chunkSize: 64, errorAt: 60 });
      return new Response(made.stream, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": "200" } });
    }
    throw new Error("测试不应请求其他地址");
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    for (const name of ["short.png", "extra.png", "error.png"]) {
      const outcome = await fetchOutcome(proxyUrl(base, `${NGA_HOST}/w7h/${name}`));
      assert.ok(outcome.error, `${name}：必须让客户端读取失败（而不是以截断体正常结束）`);
      assert.equal(outcome.body, null, `${name}：不得得到被视为成功的完整 body`);
      if (outcome.status !== null) {
        assert.equal(outcome.status, 200, `${name}：要么读取中断前未形成响应，要么只能是 200 头后失败`);
        assert.equal(outcome.response.headers.get("cache-control"), "no-store");
        assert.equal(outcome.response.headers.get("content-disposition"), null);
      }
    }
  } finally {
    await close();
  }
});

test("W7h 代理：发出 200 头后读取挂起也会被短超时 destroy，随后可继续请求", async () => {
  let stall = true;
  let stalledState = null;
  const small = sampleBytes(88, 5);
  const fakeFetch = async () => {
    if (!stall) return new Response(small, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": String(small.length) } });
    let pulled = 0;
    let completed = false;
    const state = { cancelled: false };
    stalledState = state;
    const stream = new ReadableStream({
      async pull(controller) {
        if (pulled < 2) {
          pulled += 1;
          controller.enqueue(Buffer.from(pulled === 1 ? "PARTIAL_BYTES" : "MORE_PARTIAL"));
          return;
        }
        await new Promise(() => {});
      },
      cancel() {
        if (!completed) {
          completed = true;
          state.cancelled = true;
        }
      }
    });
    return new Response(stream, { status: 200, headers: { "Content-Type": "image/png" } });
  };
  const { base, close } = await startProxy(fakeFetch, { testOnlyNgaImageTimeoutMs: 160 });
  try {
    const startedAt = Date.now();
    const outcome = await fetchOutcome(proxyUrl(base, `${NGA_HOST}/w7h/stalled-stream.png`));
    assert.equal(outcome.status, 200);
    assert.ok(outcome.error, "已发 200 头后的读取挂起必须 destroy，客户端读取应失败");
    assert.equal(outcome.body, null);
    assert.ok(Date.now() - startedAt < 3000);
    await waitFor(() => stalledState?.cancelled === true, "超时后应取消上游读取");

    stall = false;
    const followUp = await requestImage(base, `${NGA_HOST}/w7h/after-stalled-stream.png`);
    assert.equal(followUp.status, 200);
    assert.deepEqual(Buffer.from(await followUp.arrayBuffer()), small);
  } finally {
    await close();
  }
});

test("W7h 代理：白名单内绝对→相对 Location 可跟随（≤3 跳），最终字节/类型/no-store 正确", async () => {
  const bytes = sampleBytes(512, 8);
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    if (url === `${NGA_HOST}/w7h/start.png?token=abc`) {
      return new Response(null, { status: 302, headers: { Location: `${NGA_HOST}/w7h/next/hop1.png` } });
    }
    if (url === `${NGA_HOST}/w7h/next/hop1.png`) {
      return new Response(null, { status: 307, headers: { Location: "../final.png?x=1" } });
    }
    if (url === `${NGA_HOST}/w7h/final.png?x=1`) {
      return new Response(bytes, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": String(bytes.length) } });
    }
    throw new Error("不应请求未预期的地址");
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const response = await requestImage(base, `${NGA_HOST}/w7h/start.png?token=abc`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("content-disposition"), null);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    assert.deepEqual(calls, [
      `${NGA_HOST}/w7h/start.png?token=abc`,
      `${NGA_HOST}/w7h/next/hop1.png`,
      `${NGA_HOST}/w7h/final.png?x=1`
    ]);
  } finally {
    await close();
  }
});

test("W7h 代理：重定向到非白名单 host/协议相对他站/userinfo/异常端口/他 IP 时立即 403，绝不发下一跳", async () => {
  const calls = [];
  const locations = [
    "https://evil.example/x.png",
    "https://img.nga.cn.evil.example/x.png",
    "//evil.example/x.png",
    "https://user:pass@img.nga.cn/x.png",
    "https://img.nga.cn:8443/x.png",
    "http://127.0.0.1/x.png",
    "ftp://img.nga.cn/x.png"
  ];
  const fakeFetch = async (url) => {
    calls.push(url);
    const to = new URL(url).searchParams.get("to");
    assert.ok(to, "唯一一次 fetch 应是带 to 的白名单内起点");
    return new Response(null, { status: 302, headers: { Location: to } });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    for (const location of locations) {
      const target = `${NGA_HOST}/w7h/redirect.png?to=${encodeURIComponent(location)}`;
      const response = await requestImage(base, target);
      const data = await expectJsonError(response, 403);
      assert.match(data.error, /跳转到了不允许的地址/);
      assert.ok(!JSON.stringify(data).includes("evil.example"));
    }
    assert.equal(calls.length, locations.length, "每个非法重定向只能发起点那一跳，不能发出下一跳");
    assert.ok(calls.every((url) => new URL(url).hostname === "img.nga.cn"));
  } finally {
    await close();
  }
});

test("W7h 代理：超过 3 次重定向停止，无 Location 的 3xx 也可读失败", async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    const pathname = new URL(url).pathname;
    if (pathname.endsWith("/loop.png")) return new Response(null, { status: 302, headers: { Location: "/w7h/loop.png" } });
    if (pathname.endsWith("/no-location.png")) return new Response(null, { status: 302 });
    throw new Error("测试不应请求其他地址");
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const loop = await requestImage(base, `${NGA_HOST}/w7h/loop.png`);
    const loopData = await expectJsonError(loop, 502);
    assert.match(loopData.error, /跳转次数超过 3 次/);
    assert.equal(calls.length, 4, "起点 + 最多 3 跳；第 4 个 3xx 只报错不再跟随");
    const noLocation = await requestImage(base, `${NGA_HOST}/w7h/no-location.png`);
    const noLocationData = await expectJsonError(noLocation, 502);
    assert.match(noLocationData.error, /没有目标地址/);
    assert.equal(calls.length, 5);
  } finally {
    await close();
  }
});

test("W7h 代理：全服务并发上限 2，第 3 个为可读 429，真实上游并发≤2，完成后可稍后重试", async () => {
  const bytes = sampleBytes(256, 12);
  let releaseGate;
  const gate = new Promise((resolve) => { releaseGate = resolve; });
  let active = 0;
  let maxActive = 0;
  let started = 0;
  const fakeFetch = async () => {
    started += 1;
    active += 1;
    maxActive = Math.max(maxActive, active);
    let ended = false;
    let sent = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      active -= 1;
    };
    const stream = new ReadableStream({
      async pull(controller) {
        await gate;
        if (!sent) {
          sent = true;
          controller.enqueue(bytes);
        }
        controller.close();
        finish();
      },
      cancel() {
        finish();
      }
    });
    return new Response(stream, { status: 200, headers: { "Content-Type": "image/png", "Content-Length": String(bytes.length) } });
  };
  const { base, close } = await startProxy(fakeFetch);
  try {
    const first = requestImage(base, `${NGA_HOST}/w7h/concurrent-a.png`);
    const second = requestImage(base, `${NGA_HOST}/w7h/concurrent-b.png`);
    await waitFor(() => started === 2 && active === 2, "前两个上游请求应已并发占满槽位");
    const third = await requestImage(base, `${NGA_HOST}/w7h/concurrent-c.png`);
    const thirdData = await expectJsonError(third, 429);
    assert.match(thirdData.error, /2 张上限/);
    assert.equal(started, 2, "第 3 个请求应在调用上游前被 429 拒绝");
    assert.equal(maxActive, 2);

    releaseGate();
    const [one, two] = await Promise.all([first, second]);
    assert.equal(one.status, 200);
    assert.equal(two.status, 200);
    assert.deepEqual(Buffer.from(await one.arrayBuffer()), bytes);
    assert.deepEqual(Buffer.from(await two.arrayBuffer()), bytes);
    assert.equal(maxActive, 2);
    assert.equal(active, 0);

    let later = null;
    for (let i = 0; i < 50; i += 1) {
      later = await requestImage(base, `${NGA_HOST}/w7h/concurrent-later.png`);
      if (later.status !== 429) break;
      await later.arrayBuffer();
      await sleep(10);
    }
    assert.equal(later.status, 200, "已完成请求后并发槽必须释放，稍后可重试");
    assert.deepEqual(Buffer.from(await later.arrayBuffer()), bytes);
    assert.equal(maxActive, 2, "整个测试期间上游实际并发从未超过 2");
  } finally {
    releaseGate();
    await close();
  }
});
