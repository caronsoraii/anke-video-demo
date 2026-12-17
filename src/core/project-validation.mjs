const PROJECT_SCHEMA = "dice-reel.project/0.1";
const NODE_KINDS = new Set(["narrative", "dialogue", "choiceRoll", "checkRoll", "valueRoll", "aside", "image"]);
const ROLL_KINDS = new Set(["choiceRoll", "checkRoll", "valueRoll"]);
const KNOWN_TOP_LEVEL = new Set([
  "schema",
  "title",
  "subtitle",
  "cover",
  "source",
  "theme",
  "export",
  "nodes",
  "warnings",
  "assets",
  "meta"
]);
const COMMON_ROLL_EVIDENCE = ["rawValue", "total", "modifier", "status"];

function isPlainObject(value) {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * 只读校验项目 JSON 的硬错误与软警告；不修改入参，也不补齐任何字段。
 */
export function validateProject(project) {
  const errors = [];
  const warnings = [];
  const error = (path, message) => errors.push({ path, message });
  const warn = (path, message) => warnings.push({ path, message });

  if (!isPlainObject(project)) {
    error("project", "项目顶层必须是普通对象");
    return { ok: false, errors, warnings };
  }

  if (project.schema !== PROJECT_SCHEMA) {
    error("schema", `项目版本必须是“${PROJECT_SCHEMA}”`);
  }
  if (!Array.isArray(project.nodes)) {
    error("nodes", "nodes 必须是数组");
  }

  let sourceText = null;
  if (!isPlainObject(project.source)) {
    error("source", "缺少 source，或 source 不是普通对象");
  } else if (typeof project.source.text !== "string") {
    error("source.text", "source.text 必须是字符串");
  } else {
    sourceText = project.source.text;
  }

  if (Array.isArray(project.nodes)) {
    const seenIds = new Map();
    project.nodes.forEach((node, index) => {
      const base = `nodes[${index}]`;
      if (!isPlainObject(node)) {
        error(base, "节点必须是普通对象");
        return;
      }

      if (typeof node.id !== "string" || node.id.length === 0) {
        error(`${base}.id`, typeof node.id === "string" ? "节点 id 不能为空" : "节点缺少字符串 id");
      } else if (seenIds.has(node.id)) {
        error(`${base}.id`, `节点 id“${node.id}”重复，首次出现在 nodes[${seenIds.get(node.id)}]`);
      } else {
        seenIds.set(node.id, index);
      }

      if (typeof node.kind !== "string") {
        error(`${base}.kind`, "节点 kind 缺失或不是字符串");
      } else if (!NODE_KINDS.has(node.kind)) {
        error(`${base}.kind`, `未知的节点 kind“${node.kind}”`);
      }

      if (typeof node.text !== "string") error(`${base}.text`, "节点 text 必须是字符串");
      if (typeof node.raw !== "string") error(`${base}.raw`, "节点 raw 必须是字符串");

      const startFinite = Number.isFinite(node.sourceStart);
      const endFinite = Number.isFinite(node.sourceEnd);
      if (!startFinite) error(`${base}.sourceStart`, "sourceStart 必须是有限数字");
      if (!endFinite) error(`${base}.sourceEnd`, "sourceEnd 必须是有限数字");
      if (startFinite && node.sourceStart < 0) error(`${base}.sourceStart`, "sourceStart 不能小于 0");
      if (startFinite && endFinite && node.sourceStart > node.sourceEnd) {
        error(`${base}.sourceStart`, "sourceStart 不能晚于 sourceEnd");
      }
      if (sourceText !== null && endFinite && node.sourceEnd > sourceText.length) {
        error(`${base}.sourceEnd`, "sourceEnd 超出 source.text 的长度");
      }

      if (!has(node, "roll")) {
        error(`${base}.roll`, "缺少 roll 字段（必须是 null 或普通对象）");
      } else if (node.roll !== null && !isPlainObject(node.roll)) {
        error(`${base}.roll`, "roll 必须是 null 或普通对象");
      }

      if (isPlainObject(node.roll)) {
        const rollPath = `${base}.roll`;
        if (typeof node.roll.notation !== "string" || node.roll.notation.length === 0) {
          error(`${rollPath}.notation`, "roll.notation 必须是非空字符串");
        }
        if (!Number.isFinite(node.roll.sides)) error(`${rollPath}.sides`, "roll.sides 必须是有限数字");
        if (node.roll.check !== null && node.roll.check !== undefined && !isPlainObject(node.roll.check)) {
          error(`${rollPath}.check`, "roll.check 必须是 null、undefined 或普通对象");
        }

        if (!ROLL_KINDS.has(node.kind)) {
          warn(rollPath, "只有 choiceRoll、checkRoll、valueRoll 节点应带有骰子记录");
        } else {
          for (const field of COMMON_ROLL_EVIDENCE) {
            if (!has(node.roll, field)) warn(`${rollPath}.${field}`, `骰子记录缺少证据字段 ${field}`);
          }
          if (node.kind === "choiceRoll") {
            if (!has(node.roll, "options") || node.roll.options === null || node.roll.options === undefined) {
              warn(`${rollPath}.options`, "选项骰缺少 options 候选列表");
            } else if (!Array.isArray(node.roll.options)) {
              warn(`${rollPath}.options`, "选项骰的 options 应为数组");
            }
            if (!has(node.roll, "chosen")) warn(`${rollPath}.chosen`, "选项骰缺少 chosen 命中证据");
          } else if (node.kind === "checkRoll" && (!has(node.roll, "check") || node.roll.check === null || node.roll.check === undefined)) {
            warn(`${rollPath}.check`, "数值检定缺少 check 判定证据");
          }
        }
      } else if (node.roll === null && ROLL_KINDS.has(node.kind)) {
        warn(`${base}.roll`, `${node.kind} 节点缺少骰子记录`);
      }

      if (typeof node.raw === "string" && sourceText !== null && startFinite && endFinite &&
          node.sourceStart >= 0 && node.sourceStart <= node.sourceEnd && node.sourceEnd <= sourceText.length &&
          node.raw !== sourceText.slice(node.sourceStart, node.sourceEnd)) {
        warn(`${base}.raw`, "原文锚点对不上，可能定位不准");
      }
    });
  }

  for (const field of ["theme", "cover", "export", "meta"]) {
    if (project[field] !== undefined && !isPlainObject(project[field])) {
      error(field, `${field} 必须是普通对象`);
    }
  }
  if (project.warnings !== undefined && !Array.isArray(project.warnings)) {
    error("warnings", "warnings 必须是数组");
  }
  for (const field of ["title", "subtitle"]) {
    if (project[field] !== undefined && typeof project[field] !== "string") {
      error(field, `${field} 必须是字符串`);
    }
  }

  if (project.assets !== undefined) {
    if (!Array.isArray(project.assets)) {
      error("assets", "assets 必须是数组");
    } else {
      project.assets.forEach((asset, index) => {
        if (!isPlainObject(asset)) error(`assets[${index}]`, "素材项必须是普通对象");
      });
    }
  }

  for (const field of Object.keys(project)) {
    if (!KNOWN_TOP_LEVEL.has(field)) warn(field, `未知顶层字段 ${field}，当前版本未识别，已按前向兼容放行`);
  }

  const hasImageNode = Array.isArray(project.nodes) &&
    project.nodes.some((node) => isPlainObject(node) && node.kind === "image");
  if (hasImageNode && project.assets === undefined) {
    warn("assets", "项目含图片节点，但缺少 assets 素材列表");
  }

  return { ok: errors.length === 0, errors, warnings };
}
