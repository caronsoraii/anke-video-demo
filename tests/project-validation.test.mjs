import test from "node:test";
import assert from "node:assert/strict";
import { parseSource } from "../src/core/parser.mjs";
import { DEMO_TEXT } from "../src/core/sample.mjs";
import { validateProject } from "../src/core/project-validation.mjs";

const cloneDemo = () => structuredClone(parseSource(DEMO_TEXT));
const pathsOf = (result) => result.errors.map((item) => item.path);
const warningPathsOf = (result) => result.warnings.map((item) => item.path);

test("合法 parseSource 项目通过校验（选项骰与数值检定）", () => {
  const result = validateProject(parseSource(DEMO_TEXT));
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.ok, result.errors.length === 0);
});

test("valueRoll 与 image 等合法 kind 均能通过校验", () => {
  const project = parseSource("# 混合测验\n雾港的雨落下来。\n测试【1d100：50】\n{{img:001}}");
  assert.ok(project.nodes.some((node) => node.kind === "valueRoll"));
  assert.ok(project.nodes.some((node) => node.kind === "image"));
  project.assets = [{ id: "001", src: "https://image.example/正文.png", alt: "", width: 1, height: 1 }];
  const result = validateProject(project);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test("旧项目缺少 assets 可通过，纯文本项目不会因此告警", () => {
  const project = cloneDemo();
  assert.equal("assets" in project, false);
  const result = validateProject(project);
  assert.equal(result.ok, true);
  assert.deepEqual(result.warnings, []);
});

test("顶层非普通对象、schema 或 nodes 非法一律硬拦", () => {
  for (const value of [null, [], "项目", 42]) {
    const result = validateProject(value);
    assert.equal(result.ok, false);
    assert.deepEqual(pathsOf(result), ["project"]);
  }
  for (const schema of ["dice-reel.project/9.9", undefined, 1]) {
    const project = cloneDemo();
    project.schema = schema;
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((item) => item.path === "schema" && item.message));
  }
  for (const nodes of [null, {}, "节点", undefined]) {
    const project = cloneDemo();
    project.nodes = nodes;
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((item) => item.path === "nodes"));
  }
});

test("node 非普通对象、id 缺失空串重复与未知 kind 都给出路径", () => {
  let project = cloneDemo();
  project.nodes[0] = null;
  let result = validateProject(project);
  assert.equal(result.ok, false);
  assert.ok(pathsOf(result).includes("nodes[0]"));

  project = cloneDemo();
  delete project.nodes[0].id;
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].id"));
  project = cloneDemo();
  project.nodes[0].id = "";
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].id"));
  project = cloneDemo();
  project.nodes[0].id = 7;
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].id"));
  project = cloneDemo();
  project.nodes[1].id = project.nodes[0].id;
  assert.deepEqual(pathsOf(validateProject(project)), ["nodes[1].id"]);

  project = cloneDemo();
  project.nodes[0].kind = "坏类型";
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].kind"));
  project = cloneDemo();
  delete project.nodes[0].kind;
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].kind"));
});

test("source、节点 text 与 raw 的类型错误为硬错误", () => {
  let project = cloneDemo();
  delete project.source;
  assert.ok(pathsOf(validateProject(project)).includes("source"));
  project = cloneDemo();
  project.source = null;
  assert.ok(pathsOf(validateProject(project)).includes("source"));
  project = cloneDemo();
  project.source.text = 42;
  assert.ok(pathsOf(validateProject(project)).includes("source.text"));
  project = cloneDemo();
  project.nodes[0].text = null;
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].text"));
  project = cloneDemo();
  project.nodes[0].raw = [];
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].raw"));
});

test("锚点非有限、为负、起点晚于终点或越界均硬拦", () => {
  const cases = [
    [(project) => { project.nodes[0].sourceStart = Number.NaN; }, "nodes[0].sourceStart"],
    [(project) => { project.nodes[0].sourceEnd = Number.POSITIVE_INFINITY; }, "nodes[0].sourceEnd"],
    [(project) => { project.nodes[0].sourceStart = "0"; }, "nodes[0].sourceStart"],
    [(project) => { project.nodes[0].sourceStart = -1; }, "nodes[0].sourceStart"],
    [(project) => { project.nodes[0].sourceStart = project.nodes[0].sourceEnd + 1; }, "nodes[0].sourceStart"],
    [(project) => { project.nodes[0].sourceEnd = project.source.text.length + 1; }, "nodes[0].sourceEnd"]
  ];
  for (const [mutate, path] of cases) {
    const project = cloneDemo();
    mutate(project);
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(pathsOf(result).includes(path), `应报出 ${path}`);
  }
});

test("roll 缺失或类型非法，以及 notation、sides、check 类型错误均硬拦", () => {
  let project = cloneDemo();
  delete project.nodes[0].roll;
  assert.ok(pathsOf(validateProject(project)).includes("nodes[0].roll"));
  for (const roll of ["1d10", [], 3, undefined]) {
    project = cloneDemo();
    project.nodes[0].roll = roll;
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(pathsOf(result).includes("nodes[0].roll"));
  }

  const choiceIndex = cloneDemo().nodes.findIndex((node) => node.kind === "choiceRoll");
  for (const notation of ["", 10, null]) {
    project = cloneDemo();
    project.nodes[choiceIndex].roll.notation = notation;
    assert.ok(pathsOf(validateProject(project)).includes(`nodes[${choiceIndex}].roll.notation`));
  }
  for (const sides of [Number.NaN, Number.POSITIVE_INFINITY, "10"]) {
    project = cloneDemo();
    project.nodes[choiceIndex].roll.sides = sides;
    assert.ok(pathsOf(validateProject(project)).includes(`nodes[${choiceIndex}].roll.sides`));
  }
  const checkIndex = cloneDemo().nodes.findIndex((node) => node.kind === "checkRoll");
  for (const check of ["高于60", [], 60]) {
    project = cloneDemo();
    project.nodes[checkIndex].roll.check = check;
    assert.ok(pathsOf(validateProject(project)).includes(`nodes[${checkIndex}].roll.check`));
  }
});

test("assets 为非数组或元素不是普通对象时硬拦", () => {
  for (const assets of [null, {}, "素材", 1]) {
    const project = cloneDemo();
    project.assets = assets;
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(pathsOf(result).includes("assets"));
  }
  for (const asset of [null, "图片", [], 1]) {
    const project = cloneDemo();
    project.assets = [asset];
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(pathsOf(result).includes("assets[0]"));
  }
});

test("顶层 theme、cover、export、warnings、title、subtitle、meta 类型错误硬拦", () => {
  const cases = [
    ["theme", null],
    ["theme", []],
    ["cover", "封面"],
    ["export", null],
    ["warnings", {}],
    ["title", 7],
    ["subtitle", []],
    ["meta", null],
    ["meta", []]
  ];
  for (const [field, value] of cases) {
    const project = cloneDemo();
    project[field] = value;
    const result = validateProject(project);
    assert.equal(result.ok, false);
    assert.ok(pathsOf(result).includes(field), `应报出 ${field}`);
  }
});

test("软警告不阻断：原文锚点、未知字段、缺 assets、kind-roll 与证据缺失", () => {
  let project = cloneDemo();
  project.nodes[0].raw += "（人工改过）";
  let result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(result.warnings.some((item) => item.path === "nodes[0].raw" && item.message.includes("原文锚点对不上，可能定位不准")));

  project = cloneDemo();
  project.futureField = { note: "前向兼容" };
  result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(warningPathsOf(result).includes("futureField"));

  project = parseSource("# 图片\n{{img:001}}");
  result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(result.warnings.some((item) => item.path === "assets" && item.message.includes("缺少 assets")));

  const choiceIndex = cloneDemo().nodes.findIndex((node) => node.kind === "choiceRoll");
  project = cloneDemo();
  project.nodes[choiceIndex].roll = null;
  result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(warningPathsOf(result).includes(`nodes[${choiceIndex}].roll`));

  const narrativeIndex = cloneDemo().nodes.findIndex((node) => node.roll === null);
  project = cloneDemo();
  project.nodes[narrativeIndex].roll = structuredClone(project.nodes[choiceIndex].roll);
  result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(warningPathsOf(result).includes(`nodes[${narrativeIndex}].roll`));

  project = cloneDemo();
  delete project.nodes[choiceIndex].roll.options;
  delete project.nodes[choiceIndex].roll.rawValue;
  result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(warningPathsOf(result).includes(`nodes[${choiceIndex}].roll.options`));
  assert.ok(warningPathsOf(result).includes(`nodes[${choiceIndex}].roll.rawValue`));

  const checkIndex = cloneDemo().nodes.findIndex((node) => node.kind === "checkRoll");
  project = cloneDemo();
  delete project.nodes[checkIndex].roll.check;
  result = validateProject(project);
  assert.equal(result.ok, true);
  assert.ok(warningPathsOf(result).includes(`nodes[${checkIndex}].roll.check`));
  assert.ok(result.warnings.every((item) => item.path && item.message));
});

test("validateProject 不修改入参，深冻结的合法与非法项目都不抛错", () => {
  const deepFreeze = (value) => {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const key of Object.keys(value)) deepFreeze(value[key]);
    }
    return value;
  };

  const valid = cloneDemo();
  valid.futureField = { note: "前向兼容" };
  const validBefore = structuredClone(valid);
  deepFreeze(valid);
  let result;
  assert.doesNotThrow(() => { result = validateProject(valid); });
  assert.equal(result.ok, true);
  assert.deepEqual(valid, validBefore);
  assert.ok(result.warnings.length > 0);

  const invalid = cloneDemo();
  invalid.futureField = { note: "前向兼容" };
  invalid.nodes[0].kind = "坏类型";
  const invalidBefore = structuredClone(invalid);
  deepFreeze(invalid);
  assert.doesNotThrow(() => { result = validateProject(invalid); });
  assert.equal(result.ok, false);
  assert.deepEqual(invalid, invalidBefore);
  assert.ok(result.errors.length > 0);
});
