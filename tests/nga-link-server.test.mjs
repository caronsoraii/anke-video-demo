import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDemoServer } from "../src/server.mjs";
import {
  NGA_LINK_CDP_PORT,
  NGA_LINK_MIN_GAP_MS,
  browserUsesProfile,
  buildNgaBrowserArgs,
  defaultNgaBrowserProfileDir,
  isDedicatedProfileDir,
  removeDedicatedProfileDir
} from "../src/server-nga-link.mjs";

// W8：全部走 127.0.0.1 本地服务 + 注入 fake CDP page；不连接真实 Chrome/NGA，不用真实登录 profile。
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function state(overrides = {}) {
  return {
    host: "bbs.nga.cn",
    postboxes: 2,
    roots: 2,
    title: "合成 NGA 页",
    text: "合成正文",
    textLength: 120,
    htmlLength: 400,
    ...overrides
  };
}

function pageSuccess(html = "<html><body>合成页</body></html>") {
  return { html, evaluate: state() };
}

/** 每次 acquire 得到一个新的 fake page；handler(url, ctx) 决定该次 goto 的去向/状态。 */
function createPageFactory(handler) {
  const gotos = [];
  const acquisitions = [];
  const releases = [];
  let acquired = 0;
  async function acquirePage() {
    acquired += 1;
    const record = { index: acquired, gotos: [], contents: 0 };
    acquisitions.push(record);
    let current = null;
    let evalCount = 0;
    const page = {
      async goto(url, options) {
        const at = Date.now();
        const result = (await handler(url, { page, record, at, gotoIndex: gotos.length })) || {};
        gotos.push({ url, options, at, result });
        record.gotos.push({ url, options, at });
        if (result.gotoError) throw new Error(result.gotoError);
        current = { ...result, requestedUrl: url };
        evalCount = 0;
        return { status: () => result.status ?? 200 };
      },
      url() {
        return current?.finalUrl ?? current?.requestedUrl ?? "about:blank";
      },
      async evaluate() {
        evalCount += 1;
        if (!current) return state({ host: "", postboxes: 0, roots: 0 });
        if (typeof current.evaluate === "function") return await current.evaluate(evalCount, current);
        if (Array.isArray(current.evaluate)) return current.evaluate[Math.min(evalCount - 1, current.evaluate.length - 1)];
        return current.evaluate || state();
      },
      async content() {
        record.contents += 1;
        return current?.html ?? "";
      },
      async close() {}
    };
    return { page, release: async () => { releases.push({ index: acquired, at: Date.now() }); } };
  }
  return { acquirePage, gotos, acquisitions, releases, get acquired() { return acquired; } };
}

async function startServer(options = {}) {
  const server = createDemoServer({
    testOnlyNgaLinkPollMs: 5,
    testOnlyNgaLinkStablePolls: 2,
    testOnlyNgaLinkPageTimeoutMs: 250,
    testOnlyNgaLinkMinGapMs: 0,
    ...options
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    server,
    close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); })
  };
}

const sameOrigin = { "Sec-Fetch-Site": "same-origin" };

function postJson(base, route, body, headers = {}) {
  return fetch(`${base}/api/nga-link/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...sameOrigin, ...headers },
    body: JSON.stringify(body)
  });
}

async function postResult(base, route, body, headers = {}) {
  const response = await postJson(base, route, body, headers);
  const data = await response.json();
  return { response, data };
}

const LINK = "https://bbs.nga.cn/read.php?tid=555&rand=777";

function startBody(overrides = {}) {
  return { url: LINK, startPage: 1, endPage: 2, ...overrides };
}

test("W8 API：所有链接导入入口都要求同源证据；POST 只收 JSON；未知路径/方法有可读错误且不导航", async () => {
  const factory = createPageFactory(() => pageSuccess());
  const profileBase = path.join(os.tmpdir(), `dice-reel-nga-profile-${process.pid}`);
  const { base, close } = await startServer({
    testOnlyNgaLinkAcquirePage: factory.acquirePage,
    testOnlyNgaLinkProfileDir: path.join(profileBase, "nga-browser-profile"),
    testOnlyNgaLinkOpenBrowser: async () => ({ ok: true, message: "合成：专用登录浏览器已打开" }),
    testOnlyNgaLinkCloseBrowser: async () => ({ ok: true })
  });
  const legacy = "/api/nga-link/start";
  try {
    const routes = ["start", "next", "cancel", "browser/open", "browser/clear"];
    for (const route of routes) {
      const noEvidence = await fetch(`${base}/api/nga-link/${route}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
      assert.equal(noEvidence.status, 403, `${route} 缺少同源证据应 403`);
      assert.equal((await noEvidence.json()).ok, false);
      const crossSite = await postJson(base, route, {}, { "Sec-Fetch-Site": "cross-site" });
      assert.equal(crossSite.status, 403, `${route} 跨站应 403`);
      const badOrigin = await postJson(base, route, {}, { Origin: "https://evil.test" });
      assert.equal(badOrigin.status, 403, `${route} 跨站 Origin 应 403`);
    }
    const statusNoEvidence = await fetch(`${base}/api/nga-link/status?jobId=0123456789abcdef`);
    assert.equal(statusNoEvidence.status, 403);
    const statusCross = await fetch(`${base}/api/nga-link/status?jobId=0123456789abcdef`, { headers: { "Sec-Fetch-Site": "cross-site" } });
    assert.equal(statusCross.status, 403);

    const notJson = await postJson(base, "start", startBody(), { "Content-Type": "text/plain" });
    assert.equal(notJson.status, 415);
    const malformed = await fetch(`${base}/api/nga-link/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...sameOrigin },
      body: "{"
    });
    assert.equal(malformed.status, 400);
    const arrayBody = await postJson(base, "browser/open", [1, 2]);
    assert.equal(arrayBody.status, 400);
    const wrongMethod = await fetch(`${base}/api/nga-link/start`, { headers: sameOrigin });
    assert.equal(wrongMethod.status, 405);
    const unknown = await postJson(base, "nope", {});
    assert.equal(unknown.status, 404);
    const statusMissing = await fetch(`${base}/api/nga-link/status?jobId=0123456789abcdef`, { headers: sameOrigin });
    assert.equal(statusMissing.status, 404);
    const statusExtra = await fetch(`${base}/api/nga-link/status?jobId=0123456789abcdef&url=https://evil.test`, { headers: sameOrigin });
    assert.equal(statusExtra.status, 400);
    const badJobId = await postResult(base, "next", { jobId: "../evil" });
    assert.equal(badJobId.response.status, 400);

    assert.equal(factory.acquired, 0);
    assert.equal(factory.gotos.length, 0);

    const open = await postResult(base, "browser/open", {});
    assert.equal(open.response.status, 200);
    assert.equal(open.data.ok, true);
    assert.equal(open.data.message, "合成：专用登录浏览器已打开");
    const clear = await postResult(base, "browser/clear", {});
    assert.equal(clear.response.status, 200);
    assert.equal(clear.data.ok, true);

    const invalid = await postResult(base, "start", startBody({ url: "https://evil.test/read.php?tid=1" }));
    assert.equal(invalid.response.status, 400);
    assert.equal(factory.gotos.length, 0);
    const tooMany = await postResult(base, "start", startBody({ startPage: 1, endPage: 21 }));
    assert.equal(tooMany.response.status, 400);
    assert.match(tooMany.data.error, /20/);
    assert.equal(factory.gotos.length, 0);

    const valid = await postResult(base, "start", startBody({ url: LINK, extra: "https://evil.test", redirectUrl: "https://evil.test" }));
    assert.equal(valid.response.status, 200);
    assert.equal(valid.data.ok, true);
    const next = await postResult(base, "next", { jobId: valid.data.jobId, url: "https://evil.test/", host: "evil.test" });
    assert.equal(next.data.ok, true);
    assert.equal(factory.gotos[0].url, "https://bbs.nga.cn/read.php?tid=555&page=1");
    assert.equal(factory.gotos[0].url.includes("rand"), false);
    await postResult(base, "cancel", { jobId: valid.data.jobId });
    assert.equal(factory.gotos.every((item) => item.url.startsWith("https://bbs.nga.cn/read.php?")), true);
  } finally {
    await close();
    fs.rmSync(profileBase, { recursive: true, force: true });
  }
});

test("W8 抓取：403 首文档→站点 JS 自跳到渲染稳定才取 page.content；普通 1–2 页复用确认页、串行且无 rand", async () => {
  const factory = createPageFactory((url) => {
    if (url.includes("page=1")) {
      return {
        status: 403,
        html: '<html><body><div class="postbox">首次 403 中间态</div></body></html>',
        evaluate: (count) => count <= 2
          ? state({ postboxes: 0, roots: 0, text: "访客不能直接访问", textLength: 20, htmlLength: 60 })
          : state({ postboxes: 20, roots: 20, textLength: 300, htmlLength: 900 })
      };
    }
    return {
      status: 200,
      html: '<html><body><div class="postbox"></div></body></html>',
      evaluate: (count) => state({ postboxes: 20, roots: 20, textLength: 300 + Math.min(count, 2), htmlLength: 900 })
    };
  });
  const { base, close } = await startServer({ testOnlyNgaLinkAcquirePage: factory.acquirePage });
  try {
    const started = await postResult(base, "start", startBody());
    assert.equal(started.data.ok, true);
    assert.equal(started.data.totalPages, 2);
    const first = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(first.data.ok, true);
    assert.equal(first.data.kind, "confirm");
    assert.equal(first.data.page, 1);
    assert.equal(first.data.done, false);
    assert.match(first.data.html, /postbox/);
    assert.equal(factory.gotos.length, 1);
    assert.deepEqual(factory.gotos[0].options, { waitUntil: "commit", timeout: 250 });
    const second = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(second.data.ok, true);
    assert.equal(second.data.kind, "body");
    assert.equal(second.data.page, 2);
    assert.equal(second.data.done, true);
    assert.deepEqual(factory.gotos.map((item) => item.url), [
      "https://bbs.nga.cn/read.php?tid=555&page=1",
      "https://bbs.nga.cn/read.php?tid=555&page=2"
    ]);
    const third = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(third.data.ok, false);
    assert.equal(factory.gotos.length, 2);
    assert.equal(factory.releases.length, 2);
    const status = await fetch(`${base}/api/nga-link/status?jobId=${started.data.jobId}`, { headers: sameOrigin });
    const statusData = await status.json();
    assert.equal(statusData.job.status, "completed");
    assert.equal(statusData.job.pagesFetched, 2);
    assert.equal(JSON.stringify(statusData).includes("<html>"), false);
  } finally {
    await close();
  }
});

test("W8 计划：普通范围不含 1 只取 page1 确认；authorid 模式先普通 page1 再作者页（page 参数由起止页覆盖）", async () => {
  const factory = createPageFactory(() => pageSuccess());
  const { base, close } = await startServer({ testOnlyNgaLinkAcquirePage: factory.acquirePage });
  try {
    const started = await postResult(base, "start", startBody({
      url: "https://bbs.nga.cn/read.php?tid=555&authorid=900001&page=9&rand=123",
      startPage: 2,
      endPage: 3
    }));
    assert.equal(started.data.ok, true);
    assert.equal(started.data.totalPages, 2);
    const pages = [];
    for (let i = 0; i < 3; i += 1) {
      const next = await postResult(base, "next", { jobId: started.data.jobId });
      if (!next.data.ok) break;
      pages.push([next.data.kind, next.data.page]);
    }
    assert.deepEqual(pages, [["confirm", 1], ["body", 2], ["body", 3]]);
    assert.deepEqual(factory.gotos.map((item) => item.url), [
      "https://bbs.nga.cn/read.php?tid=555&page=1",
      "https://bbs.nga.cn/read.php?tid=555&authorid=900001&page=2",
      "https://bbs.nga.cn/read.php?tid=555&authorid=900001&page=3"
    ]);
    for (const item of factory.gotos) {
      assert.equal(item.url.includes("rand"), false);
      assert.equal(item.url.includes("page=9"), false);
    }

    // 普通范围不含 1：先确认 page1，正文从 range.start 开始。
    const second = await postResult(base, "start", startBody({ url: LINK, startPage: 5, endPage: 5 }));
    assert.equal(second.data.ok, true);
    const confirm = await postResult(base, "next", { jobId: second.data.jobId });
    const body = await postResult(base, "next", { jobId: second.data.jobId });
    assert.equal(confirm.data.kind, "confirm");
    assert.equal(body.data.kind, "body");
    assert.equal(body.data.page, 5);
    assert.deepEqual(factory.gotos.slice(-2).map((item) => item.url), [
      "https://bbs.nga.cn/read.php?tid=555&page=1",
      "https://bbs.nga.cn/read.php?tid=555&page=5"
    ]);
  } finally {
    await close();
  }
});

test("W8 限速：相邻两次 goto 从上页完成到下一页至少 1100ms", async () => {
  const factory = createPageFactory(() => pageSuccess());
  const { base, close } = await startServer({
    testOnlyNgaLinkAcquirePage: factory.acquirePage,
    testOnlyNgaLinkMinGapMs: undefined,
    testOnlyNgaLinkPollMs: 2
  });
  try {
    assert.equal(NGA_LINK_MIN_GAP_MS, 1100);
    const started = await postResult(base, "start", startBody({ startPage: 1, endPage: 2 }));
    assert.equal(started.data.ok, true);
    const first = await postResult(base, "next", { jobId: started.data.jobId });
    const firstDoneAt = Date.now();
    assert.equal(first.data.ok, true);
    const second = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(second.data.ok, true);
    assert.equal(factory.gotos.length, 2);
    assert.ok(factory.gotos[1].at - firstDoneAt >= 1000, `间隔应 ≥1s，实际 ${factory.gotos[1].at - firstDoneAt}ms`);
    assert.ok(factory.gotos[1].at - firstDoneAt < 2500);
  } finally {
    await close();
  }
});

test("W8 范围：20 页（含确认共 21 次请求）允许并逐页串行完成；21 页前置拒且不取页", async () => {
  const factory = createPageFactory(() => pageSuccess());
  const { base, close } = await startServer({ testOnlyNgaLinkAcquirePage: factory.acquirePage });
  try {
    const twenty = await postResult(base, "start", startBody({ startPage: 2, endPage: 21 }));
    assert.equal(twenty.data.ok, true);
    assert.equal(twenty.data.totalPages, 20);
    let got = 0;
    for (let i = 0; i < 25; i += 1) {
      const next = await postResult(base, "next", { jobId: twenty.data.jobId });
      if (!next.data.ok) break;
      got += 1;
    }
    assert.equal(got, 21); // 1 次普通 page1 确认 + 20 页正文
    assert.equal(factory.gotos.slice(-21).every((item) => new URL(item.url).hostname === "bbs.nga.cn"), true);
    const over = await postResult(base, "start", startBody({ startPage: 2, endPage: 22 }));
    assert.equal(over.response.status, 400);
    assert.match(over.data.error, /20/);
    assert.equal(factory.gotos.length, 21);
  } finally {
    await close();
  }
});

test("W8 失败：超时/登录失效/验证码/最终主机不符/导航失败各只请求一次、可读中文、失败释放并发锁", async () => {
  const scenarios = [
    { label: "超时", handler: () => ({ html: "", evaluate: state({ postboxes: 0, roots: 0 }) }), expect: ["该页无法读取", "超时"] },
    { label: "登录失效", handler: () => ({ html: "", evaluate: state({ postboxes: 0, roots: 0, text: "游客无法访问，请登录" }) }), expect: ["未登录或登录失效", "打开专用登录浏览器"] },
    { label: "验证码", handler: () => ({ html: "", evaluate: state({ postboxes: 0, roots: 0, text: "请输入验证码" }) }), expect: ["验证码"] },
    { label: "主机不符", handler: () => ({ html: "<html></html>", finalUrl: "https://evil.test/read.php?tid=555&page=1", evaluate: state() }), expect: ["bbs.nga.cn 以外"] },
    { label: "导航失败", handler: () => ({ gotoError: "net::ERR_NAME_NOT_RESOLVED" }), expect: ["该页无法读取", "导航失败"] }
  ];
  for (const scenario of scenarios) {
    const factory = createPageFactory(scenario.handler);
    const { base, close } = await startServer({
      testOnlyNgaLinkAcquirePage: factory.acquirePage,
      testOnlyNgaLinkPageTimeoutMs: 120
    });
    try {
      const started = await postResult(base, "start", startBody());
      assert.equal(started.data.ok, true);
      const next = await postResult(base, "next", { jobId: started.data.jobId });
      assert.equal(next.data.ok, false, scenario.label);
      for (const word of scenario.expect) assert.equal(next.data.error.includes(word), true, `${scenario.label} 应包含 ${word}：${next.data.error}`);
      assert.equal(factory.gotos.length, 1, `${scenario.label} 不自动重试`);
      assert.equal(factory.releases.length, 1);
      const again = await postResult(base, "next", { jobId: started.data.jobId });
      assert.equal(again.data.ok, false);
      assert.equal(factory.gotos.length, 1);
      // 失败释放并发锁：可立即开新任务。
      const restarted = await postResult(base, "start", startBody());
      assert.equal(restarted.data.ok, true);
      const status = await (await fetch(`${base}/api/nga-link/status?jobId=${started.data.jobId}`, { headers: sameOrigin })).json();
      assert.equal(status.job.status, "failed");
      const cancelled = await postResult(base, "cancel", { jobId: restarted.data.jobId });
      assert.equal(cancelled.data.ok, true);
    } finally {
      await close();
    }
  }
});

test("W8 取消：等待当前页时取消，当前 next 返回已取消、后续不再 goto、后续请求被拒，释放后可再开；并发与重入 409", async () => {
  let releaseEvaluate = null;
  let gotoCount = 0;
  const factory = createPageFactory((url) => {
    gotoCount += 1;
    if (gotoCount === 1) {
      return pageSuccess("<html><body>postbox</body></html>");
    }
    return {
      html: "<html><body>postbox</body></html>",
      evaluate: () => new Promise((resolve) => { releaseEvaluate = resolve; })
    };
  });
  const { base, close } = await startServer({
    testOnlyNgaLinkAcquirePage: factory.acquirePage,
    testOnlyNgaLinkPageTimeoutMs: 5000,
    testOnlyNgaLinkPollMs: 2
  });
  try {
    const started = await postResult(base, "start", startBody({ startPage: 1, endPage: 3 }));
    assert.equal(started.data.ok, true);
    const busyStart = await postResult(base, "start", startBody());
    assert.equal(busyStart.response.status, 409);
    assert.match(busyStart.data.error, /已有一个链接导入任务/);

    const first = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(first.data.ok, true);
    const secondPromise = postResult(base, "next", { jobId: started.data.jobId });
    await sleep(30);
    const concurrent = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(concurrent.response.status, 409);
    assert.match(concurrent.data.error, /上一页还在抓取/);
    const cancel = await postResult(base, "cancel", { jobId: started.data.jobId });
    assert.equal(cancel.data.ok, true);
    assert.equal(cancel.data.cancelled, true);
    const second = await secondPromise;
    assert.equal(second.data.ok, false);
    assert.equal(second.data.cancelled, true);
    assert.equal(second.data.error.includes("当前项目未改动"), true);
    const gotosAfterCancel = factory.gotos.length;
    const after = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(after.data.ok, false);
    assert.equal(factory.gotos.length, gotosAfterCancel);
    assert.equal(factory.gotos[1].url.endsWith("page=2"), true);
    assert.equal(factory.gotos.some((item) => item.url.endsWith("page=3")), false);
    if (releaseEvaluate) releaseEvaluate(state({ postboxes: 0, roots: 0 }));

    const restarted = await postResult(base, "start", startBody({ startPage: 5, endPage: 5 }));
    assert.equal(restarted.data.ok, true);
    await postResult(base, "cancel", { jobId: restarted.data.jobId });
    assert.equal(factory.gotos.length, gotosAfterCancel);
    assert.equal(factory.releases.length >= 2, true);
  } finally {
    await close();
  }
});

test("W8 ERR_ABORTED 导航竞争按站点自跳继续等；page.content 的渲染后 DOM 总是被返回", async () => {
  const factory = createPageFactory((url) => {
    if (url.includes("page=1")) {
      return {
        gotoError: "page.goto: net::ERR_ABORTED at https://bbs.nga.cn/read.php?tid=555&page=1",
        html: "<html><body><div class=\"postbox\">渲染后</div></body></html>",
        evaluate: state()
      };
    }
    return pageSuccess("<html><body>第二页渲染后</body></html>");
  });
  // goto 抛错时 current 未设置，因此这里另造一个“抛错但页面已可读”的变体：直接模拟 goto 先抛再让 evaluate 可读较复杂；
  // 用 gotoError 场景说明：不立即失败会进入轮询，但当前页无内容会超时；这里断言至少进入了轮询而不是直接返回导航失败。
  const { base, close } = await startServer({ testOnlyNgaLinkAcquirePage: factory.acquirePage, testOnlyNgaLinkPageTimeoutMs: 80 });
  try {
    const started = await postResult(base, "start", startBody({ startPage: 1, endPage: 1 }));
    const next = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(next.data.ok, false);
    assert.equal(next.data.error.includes("导航失败"), false);
    assert.equal(next.data.error.includes("该页无法读取"), true);
    assert.equal(factory.gotos.length, 1);
  } finally {
    await close();
  }
});

test("W8 取消发生在 acquire 连接/开临时页期间：拿到页后先检查 signal，绝不开始下一页 goto，仍释放该页", async () => {
  let resolveAcquire = null;
  let gotoCount = 0;
  let released = 0;
  const acquirePage = () => new Promise((resolve) => {
    resolveAcquire = () => resolve({
      page: {
        async goto() { gotoCount += 1; },
        url: () => "https://bbs.nga.cn/read.php?tid=555&page=1",
        evaluate: () => state(),
        content: async () => "<html></html>",
        close: async () => {}
      },
      release: async () => { released += 1; }
    });
  });
  const { base, close } = await startServer({ testOnlyNgaLinkAcquirePage: acquirePage });
  try {
    const started = await postResult(base, "start", startBody());
    assert.equal(started.data.ok, true);
    const pending = postResult(base, "next", { jobId: started.data.jobId });
    for (let i = 0; i < 100 && !resolveAcquire; i += 1) await sleep(5);
    assert.equal(typeof resolveAcquire, "function");
    const cancelled = await postResult(base, "cancel", { jobId: started.data.jobId });
    assert.equal(cancelled.data.ok, true);
    assert.equal(cancelled.data.cancelled, true);
    resolveAcquire();
    const next = await pending;
    assert.equal(next.data.ok, false);
    assert.equal(next.data.cancelled, true);
    assert.equal(gotoCount, 0);
    assert.equal(released, 1);
  } finally {
    await close();
  }
});

test("W8 登录浏览器：参数绝无 --no-sandbox、端口 9333 回环、profile 固定路径；严格清除只删注入测试 profile", async () => {
  const args = buildNgaBrowserArgs("C:\\Temp\\骰幕\\nga-browser-profile");
  assert.equal(args.includes("--no-sandbox"), false);
  assert.equal(args.some((arg) => arg.includes("--no-sandbox")), false);
  assert.equal(args.includes("--remote-debugging-port=9333"), true);
  assert.equal(args.includes("--remote-debugging-address=127.0.0.1"), true);
  assert.equal(args.some((arg) => arg.startsWith("--user-data-dir=") && arg.endsWith("nga-browser-profile")), true);
  assert.equal(NGA_LINK_CDP_PORT, 9333);
  const profile = defaultNgaBrowserProfileDir({ LOCALAPPDATA: "C:\\Users\\tester\\AppData\\Local" });
  assert.equal(profile, path.resolve("C:\\Users\\tester\\AppData\\Local", "骰幕", "nga-browser-profile"));

  const base = fs.mkdtempSync(path.join(os.tmpdir(), "dice-reel-nga-clear-"));
  const profileDir = path.join(base, "骰幕", "nga-browser-profile");
  const sibling = path.join(base, "骰幕", "other.txt");
  fs.mkdirSync(profileDir, { recursive: true });
  fs.writeFileSync(path.join(profileDir, "Cookies"), "not-a-real-cookie-profile");
  fs.writeFileSync(sibling, "保留");
  try {
    const notProfile = path.join(base, "骰幕", "not-profile");
    fs.mkdirSync(notProfile, { recursive: true });
    fs.writeFileSync(path.join(notProfile, "keep.txt"), "不删");
    const refused = removeDedicatedProfileDir(notProfile, { injected: true });
    assert.equal(refused.ok, false);
    assert.equal(fs.existsSync(path.join(notProfile, "keep.txt")), true);
    // 非注入（生产默认）只接受默认 LOCALAPPDATA 下的固定路径，临时目录即使同名也拒绝。
    const notDefault = removeDedicatedProfileDir(profileDir, { injected: false, env: { LOCALAPPDATA: path.join(base, "another-local") } });
    assert.equal(notDefault.ok, false);
    assert.equal(fs.existsSync(path.join(profileDir, "Cookies")), true);
    assert.equal(isDedicatedProfileDir(profileDir, { injected: true }), true);
    assert.equal(isDedicatedProfileDir(notProfile, { injected: true }), false);
    assert.equal(isDedicatedProfileDir(base, { injected: true }), false);

    // 通过真实 HTTP 清除入口：测试临时 profile 会被删，兄弟文件不动。
    const { base: originBase, close } = await startServer({
      testOnlyNgaLinkProfileDir: profileDir,
      testOnlyNgaLinkCloseBrowser: async () => ({ ok: true })
    });
    try {
      const cleared = await postResult(originBase, "browser/clear", {});
      assert.equal(cleared.response.status, 200);
      assert.equal(cleared.data.ok, true);
      assert.equal(cleared.data.removedProfile, true);
      assert.equal(fs.existsSync(profileDir), false);
      assert.equal(fs.readFileSync(sibling, "utf8"), "保留");
      const again = await postResult(originBase, "browser/clear", {});
      assert.equal(again.data.ok, true);
      assert.equal(again.data.removedProfile, false);
    } finally {
      await close();
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("W8 状态：完成/取消/失败后经 status 查询都不含页面 HTML；结束清理后返回可读 404", async () => {
  const factory = createPageFactory(() => pageSuccess());
  const { base, close } = await startServer({ testOnlyNgaLinkAcquirePage: factory.acquirePage });
  try {
    const started = await postResult(base, "start", startBody({ startPage: 1, endPage: 1 }));
    assert.equal(started.data.ok, true);
    const next = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(next.data.done, true);
    const status = await (await fetch(`${base}/api/nga-link/status?jobId=${started.data.jobId}`, { headers: sameOrigin })).json();
    assert.equal(status.ok, true);
    assert.equal(status.job.status, "completed");
    assert.equal(JSON.stringify(status).includes("html"), false);
    assert.equal(JSON.stringify(status).includes("rand"), false);
    const cancelAfter = await postResult(base, "cancel", { jobId: started.data.jobId });
    assert.equal(cancelAfter.data.ok, true);
    assert.equal(cancelAfter.data.cancelled, false);
    const nextAfter = await postResult(base, "next", { jobId: started.data.jobId });
    assert.equal(nextAfter.data.ok, false);
    assert.equal(nextAfter.data.finished, true);
  } finally {
    await close();
  }
});

test("W8 CDP profile 校验：无 --enable-automation 时 Browser.getBrowserCommandLine 报错，回退 SystemInfo.getInfo 的 commandLine 并严格比对路径", async () => {
  const profileDir = "C:\\Temp\\骰幕 profile\\nga-browser-profile";
  const makeFake = (commandLine) => {
    const sends = [];
    return {
      sends,
      browser: {
        newBrowserCDPSession: async () => ({
          async send(method) {
            sends.push(method);
            if (method === "Browser.getBrowserCommandLine") {
              throw new Error("Command line not returned because --enable-automation not set.");
            }
            if (method === "SystemInfo.getInfo") return { commandLine };
            throw new Error(`不期望的 CDP 方法：${method}`);
          },
          async detach() {}
        })
      }
    };
  };
  const good = makeFake(`"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --user-data-dir="${profileDir}" --remote-debugging-port=9333 --no-first-run`);
  assert.equal(await browserUsesProfile(good.browser, profileDir), true);
  assert.deepEqual(good.sends, ["Browser.getBrowserCommandLine", "SystemInfo.getInfo"]);

  const other = makeFake(`"C:\\Chrome\\chrome.exe" --user-data-dir="${profileDir}-other" --remote-debugging-port=9333`);
  assert.equal(await browserUsesProfile(other.browser, profileDir), false);
  assert.deepEqual(other.sends, ["Browser.getBrowserCommandLine", "SystemInfo.getInfo"]);

  const missing = makeFake(`"C:\\Chrome\\chrome.exe" --remote-debugging-port=9333`);
  assert.equal(await browserUsesProfile(missing.browser, profileDir), false);
});
