import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_TEXT } from "../src/core/sample.mjs";
import { parseSource } from "../src/core/parser.mjs";
import { deriveTimeline, autoDuration, shotAt } from "../src/core/timeline.mjs";

const roll = (body, extra = "") => parseSource(`# 测验\n${extra}${body}`).nodes.find((n) => n.roll);

test("原创示例：标题、段落类型、原文锚点与两条骰点", () => {
  const project = parseSource(DEMO_TEXT);
  assert.equal(project.title, "雾港夜班邮局");
  assert.equal(project.subtitle, "一封写给明天的信");
  assert.equal(project.nodes.length, 13);
  assert.deepEqual(project.warnings, []);
  assert.equal(project.nodes.filter((n) => n.kind === "narrative").length, 5);
  assert.equal(project.nodes.filter((n) => n.kind === "dialogue").length, 5);
  assert.equal(project.nodes.filter((n) => n.kind === "choiceRoll").length, 1);
  assert.equal(project.nodes.filter((n) => n.kind === "checkRoll").length, 1);
  assert.equal(project.nodes.filter((n) => n.kind === "aside").length, 1);
  for (const node of project.nodes) {
    assert.equal(project.source.text.slice(node.sourceStart, node.sourceEnd), node.raw);
    assert.ok(node.sourceEnd > node.sourceStart);
  }
  const last = project.nodes.at(-1);
  assert.equal(last.kind, "aside");
  assert.equal(last.onScreen, false);
  assert.equal(last.noteLabel, "作者碎碎念");
});

test("选项骰：十项候选按记录值命中，不按愿望重选", () => {
  const node = parseSource(DEMO_TEXT).nodes.find((n) => n.kind === "choiceRoll");
  assert.equal(node.speaker, "年糕");
  assert.equal(node.text, "那我该往哪边去找呢？");
  assert.equal(node.roll.notation, "1d10");
  assert.equal(node.roll.rawValue, 2);
  assert.equal(node.roll.total, 2);
  assert.equal(node.roll.options.length, 10);
  assert.deepEqual(node.roll.options[1], { from: 2, to: 2, label: "去还亮着灯的售票处", raw: "2 去还亮着灯的售票处" });
  assert.equal(node.roll.chosen, node.roll.options[1]);
  assert.equal(node.roll.status, "locked");
  assert.ok(node.raw.endsWith("10 大成功／大失败"));
  assert.ok(!node.text.includes("1d10"));
});

test("分组选项整组命中，重复文案也不改由结果选择", () => {
  const grouped = roll("年糕：往哪里走？[D10=6]\n1-3 同一句话\n4-6 同一句话\n7-10 别处", "【场景：旧邮局 · 柜台】\n小灯：先听我说。\n");
  assert.equal(grouped.kind, "choiceRoll");
  assert.equal(grouped.roll.rawValue, 6);
  assert.equal(grouped.roll.chosen.from, 4);
  assert.equal(grouped.roll.chosen.to, 6);
  assert.equal(grouped.roll.options.length, 3);
  assert.equal(grouped.roll.status, "locked");
});

test("数值检定：57+15=72，高于 60 为成功，提示保留", () => {
  const node = parseSource(DEMO_TEXT).nodes.find((n) => n.kind === "checkRoll");
  assert.equal(node.text, "年糕的夜视");
  assert.equal(node.roll.rawValue, 57);
  assert.equal(node.roll.modifier, 15);
  assert.equal(node.roll.total, 72);
  assert.equal(node.roll.check.op, "gt");
  assert.equal(node.roll.check.threshold, 60);
  assert.equal(node.roll.check.passed, true);
  assert.equal(node.roll.check.hint, "高于60就能看清售票处里的动静");
  assert.equal(node.roll.status, "locked");
});

test("全半角冒号/等号、减值与无加值均可读", () => {
  const a = roll("年糕的观察【1d100：76】");
  assert.equal(a.kind, "valueRoll");
  assert.equal(a.roll.rawValue, 76);
  assert.equal(a.roll.total, 76);
  assert.equal(a.roll.modifier, 0);
  const b = roll("年糕的观察【d100=70-5=65】（低于70就能听见）");
  assert.equal(b.roll.rawValue, 70);
  assert.equal(b.roll.modifier, -5);
  assert.equal(b.roll.total, 65);
  assert.equal(b.roll.check.op, "lt");
  assert.equal(b.roll.check.passed, true);
  const c = roll("年糕的观察[D20=18+80=98]");
  assert.equal(c.roll.total, 98);
  assert.equal(c.roll.status, "locked");
});

test("等值门槛使用严格大于，不会悄悄放宽", () => {
  const equal = roll("年糕的稳手【1d100：60】（高于60才算成功）");
  assert.equal(equal.roll.check.passed, false);
  const atLeast = roll("年糕的稳手【1d100：60】（达到60就算成功）");
  assert.equal(atLeast.roll.check.op, "gte");
  assert.equal(atLeast.roll.check.passed, true);
  const capped = roll("年糕的稳手【1d100：61】（不高于60才算成功）");
  assert.equal(capped.roll.check.op, "lte");
  assert.equal(capped.roll.check.passed, false);
});

test("缺骰值不补骰：保留问号并进入待核对", () => {
  const project = parseSource("# 缺值\n年糕：先别急着掷。\n年糕的运气【1d100】（等下一楼揭晓）");
  const node = project.nodes.find((n) => n.roll);
  assert.equal(node.roll.rawValue, null);
  assert.equal(node.roll.total, null);
  assert.equal(node.roll.status, "warning");
  assert.equal(project.warnings.length, 1);
  assert.match(project.warnings[0].message, /没有记录骰值/);
});

test("越界骰面与错误算术原样保留并标待核对", () => {
  const out = parseSource("# 越界\n年糕的运气【1d6：9】（高于2）");
  assert.equal(out.nodes[0].roll.rawValue, 9);
  assert.equal(out.nodes[0].roll.status, "warning");
  assert.match(out.warnings[0].message, /超出 1–6/);
  const badMath = parseSource("# 错式\n年糕的运气【1d100：40+20=61】");
  assert.equal(badMath.nodes[0].roll.rawValue, 40);
  assert.equal(badMath.nodes[0].roll.modifier, 20);
  assert.equal(badMath.nodes[0].roll.total, 61);
  assert.equal(badMath.nodes[0].roll.status, "warning");
  assert.match(badMath.warnings[0].message, /与记录总值 61 不相同/);
});

test("骰值没落在候选区间时不改选其它选项", () => {
  const project = parseSource("# 空缺\n年糕：往哪里？【1d10：7】\n1-3 向左\n4-6 向右");
  const node = project.nodes.find((n) => n.roll);
  assert.equal(node.roll.rawValue, 7);
  assert.equal(node.roll.chosen, null);
  assert.equal(node.roll.status, "warning");
  assert.match(project.warnings[0].message, /没有落在任何候选区间/);
});

test("作者手记、规则性叙述与真正骰点分开", () => {
  const text = [
    "# 类型分辨",
    "【场景：旧邮局 · 柜台】",
    "作者碎碎念：本来想写一个战斗回，后来忘了。",
    "旁白：规则书上说，连续三次大成功会触发奇迹。",
    "小灯：她今天一次也没有掷过骰子。",
    "年糕：那就按已经写下的来。"
  ].join("\n");
  const project = parseSource(text);
  assert.equal(project.warnings.length, 0);
  assert.equal(project.nodes.some((n) => n.roll), false);
  assert.equal(project.nodes[0].kind, "aside");
  assert.equal(project.nodes[0].onScreen, false);
  assert.equal(project.nodes[1].kind, "narrative");
  assert.equal(project.nodes[1].text, "规则书上说，连续三次大成功会触发奇迹。");
  assert.equal(project.nodes[2].kind, "dialogue");
});

test("Windows 换行归一化后原文位置仍可逐字切片查回", () => {
  const project = parseSource(DEMO_TEXT.replace(/\n/g, "\r\n"));
  assert.ok(!project.source.text.includes("\r"));
  for (const node of project.nodes) {
    assert.equal(project.source.text.slice(node.sourceStart, node.sourceEnd), node.raw);
  }
  assert.equal(project.nodes.find((n) => n.kind === "checkRoll").roll.total, 72);
});

test("时间线只收上屏段落，片头在前；关闭手记开关只增减它的时长", () => {
  const project = parseSource(DEMO_TEXT);
  const initial = deriveTimeline(project);
  assert.equal(initial.shots[0].kind, "titleCard");
  assert.equal(initial.shots[1].nodeId, "line-001");
  assert.equal(initial.shots.some((s) => s.nodeId === "line-013"), false);
  assert.equal(initial.shots.length, 13);
  assert.ok(Math.abs(initial.total - 62.1) < 0.001);
  const aside = project.nodes.find((n) => n.id === "line-013");
  aside.onScreen = true;
  const withAside = deriveTimeline(project);
  assert.equal(withAside.shots.at(-1).nodeId, "line-013");
  assert.ok(Math.abs(withAside.total - initial.total - autoDuration(aside)) < 0.001);
  assert.equal(shotAt(initial, 0).kind, "titleCard");
  assert.equal(shotAt(initial, initial.total - 0.0001).nodeId, "line-012");
});

test("修改展示时长可覆盖自动估算，但不改原文或骰值", () => {
  const project = parseSource(DEMO_TEXT);
  const before = deriveTimeline(project).total;
  const node = project.nodes.find((n) => n.id === "line-003");
  node.duration = 6.5;
  const after = deriveTimeline(project).total;
  assert.ok(Math.abs(after - before - (6.5 - autoDuration(node))) < 0.001);
  assert.equal(node.text, "今日收信一封……咦，收件地址怎么是空的？");
  assert.equal(project.nodes.find((n) => n.id === "line-008").roll.total, 72);
});

test("整行图片占位符生成图片节点并保留原文", () => {
  const project = parseSource("{{img:001}}");
  assert.equal(project.nodes.length, 1);
  const node = project.nodes[0];
  assert.equal(node.kind, "image");
  assert.equal(node.assetId, "001");
  assert.equal(node.raw, "{{img:001}}");
});

test("行内图片占位符不拆分节点，原样保留在段落文字中", () => {
  const project = parseSource("雨下了整晚。{{img:002}}");
  assert.equal(project.nodes.some((n) => n.kind === "image"), false);
  assert.equal(project.nodes.length, 1);
  assert.equal(project.nodes[0].kind, "narrative");
  assert.equal(project.nodes[0].text, "雨下了整晚。{{img:002}}");
});

test("含图片占位符的原文中每个节点都锚定到对应的 raw", () => {
  const text = "雨停之前。\n{{img:001}}\n她把信折好。\n{{img:002}}";
  const project = parseSource(text);
  assert.ok(project.nodes.some((n) => n.kind === "image"));
  for (const node of project.nodes) {
    assert.equal(project.source.text.slice(node.sourceStart, node.sourceEnd), node.raw);
  }
});

test("编号 000 的整行图片占位符按普通文本保留，不生成图片节点", () => {
  const project = parseSource("{{img:000}}");
  assert.equal(project.nodes.some((n) => n.kind === "image"), false);
  assert.equal(project.nodes.length, 1);
  const node = project.nodes[0];
  assert.equal(node.kind, "narrative");
  assert.equal(node.text, "{{img:000}}");
  assert.equal(node.raw, "{{img:000}}");
  assert.equal(project.source.text.slice(node.sourceStart, node.sourceEnd), node.raw);
  assert.deepEqual(project.warnings, []);
});
