import { BACKGROUNDS, DEMO_PROJECT_INFO, SPEAKERS } from "./sample.mjs";

const pad = (n) => String(n).padStart(3, "0");

function sceneFromName(name) {
  if (!name) return null;
  if (/售票/.test(name)) return "ticketWindow";
  if (/清晨|天亮|朝阳|雨后|黎明/.test(name)) return "dawnHarbor";
  if (/旧邮局|柜台|室内|书房|房间/.test(name)) return "postOffice";
  if (/码头|雨夜|雨中|灯塔|港口|船|海/.test(name)) return "rainPier";
  return null;
}

function sceneFromText(text, kind, current) {
  if (/清晨|雨后|天亮|朝阳/.test(text)) return "dawnHarbor";
  if (/售票处/.test(text) && kind === "narrative" && /窗里|渡轮/.test(text)) return "ticketWindow";
  if (/码头|雨|渡轮|海|船|夜视|雾港的/.test(text)) return "rainPier";
  if (kind === "dialogue") return "postOffice";
  return current || "rainPier";
}

function splitLines(text) {
  const out = [];
  let at = 0;
  let lineNo = 1;
  for (const raw of text.split("\n")) {
    out.push({ text: raw, start: at, end: at + raw.length, lineNo });
    at += raw.length + 1;
    lineNo += 1;
  }
  return out;
}

function parseThreshold(hint) {
  if (!hint) return null;
  const rules = [
    { re: /(?:高于等于|大于等于|不少于|不低于|达到)\s*(\d+)/, op: "gte", phrase: "不低于" },
    { re: /(?:低于等于|不高于|至多|不超过)\s*(\d+)/, op: "lte", phrase: "不超过" },
    { re: /(?:高于|大于|超过)\s*(\d+)/, op: "gt", phrase: "高于" },
    { re: /(?:低于|小于|不足)\s*(\d+)/, op: "lt", phrase: "低于" }
  ];
  for (const rule of rules) {
    const hit = hint.match(rule.re);
    if (hit) {
      const threshold = Number(hit[1]);
      return { op: rule.op, phrase: rule.phrase, threshold, sourcePhrase: hit[0], passed: null };
    }
  }
  return null;
}

function compare(total, check) {
  if (!check || !Number.isFinite(total)) return null;
  if (check.op === "gt") return total > check.threshold;
  if (check.op === "gte") return total >= check.threshold;
  if (check.op === "lt") return total < check.threshold;
  if (check.op === "lte") return total <= check.threshold;
  return null;
}

function parseRecord(sides, count, rhs) {
  const result = {
    notation: `${count}d${sides}`,
    count,
    sides,
    rawRhs: rhs || "",
    rawValue: null,
    modifier: 0,
    modifierExpression: "",
    total: null,
    status: "locked"
  };
  if (!rhs) {
    result.status = "warning";
    return { result, issue: "这处只有骰式，没有记录骰值；不会替你补骰。" };
  }
  const compact = rhs.replace(/\s+/g, "");
  const structure = compact.match(/^([+-]?\d+)((?:[+-]\d+)*)(?:=([+-]?\d+))?$/);
  if (!structure) {
    result.status = "warning";
    return { result, issue: "这条记录含有演示尚未拆解的写法，已原样保留，等待人工核对。" };
  }
  const rawValue = Number(structure[1]);
  const terms = structure[2].match(/[+-]\d+/g) || [];
  const modifier = terms.reduce((sum, term) => sum + Number(term), 0);
  const computed = rawValue + modifier;
  const total = structure[3] === undefined ? computed : Number(structure[3]);
  Object.assign(result, {
    rawValue,
    modifier,
    modifierExpression: terms.join(""),
    total
  });
  let issue = null;
  if (rawValue < 1 || rawValue > sides) issue = `骰面记录为 ${rawValue}，超出 1–${sides} 的范围。`;
  else if (total !== computed) issue = `算式 ${rawValue}${terms.join("")} 与记录总值 ${total} 不相同。`;
  else if (count !== 1) issue = "演示版只把多骰合计作为原记录展示，尚未拆出每一颗骰子。";
  if (issue) result.status = "warning";
  return { result, issue };
}

function guessExpression(text, speakerId, kind) {
  if (kind === "checkRoll" || kind === "choiceRoll") return "focused";
  if (speakerId === "niangao") {
    if (/咦|怎么|难办|？！/.test(text)) return "surprised";
    if (/收好|亲手|交给她|那就/.test(text)) return "happy";
  }
  if (speakerId === "xiaodeng") return "happy";
  return "neutral";
}

/**
 * 演示版导入器：只读地抽取原文锚点，绝不生成故事骰值。
 * 支持范围与未识别时的降级规则见 docs/DATA-CONTRACT.md。
 */
export function parseSource(rawInput, options = {}) {
  const text = String(rawInput ?? "").replace(/\r\n?/g, "\n");
  const lines = splitLines(text);
  const nodes = [];
  const warnings = [];
  let title = "";
  let subtitle = options.subtitle || null;
  let currentScene = "rainPier";
  let currentSceneName = "未标名的场景";
  let explicitScene = false;
  let seq = 0;

  const addWarning = (node, message) => {
    warnings.push({ code: "REVIEW", nodeId: node.id, line: node.line, message });
    if (node.roll) node.roll.status = "warning";
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const raw = line.text;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const heading = trimmed.match(/^#\s+(.+)$/);
    if (heading && !title && nodes.length === 0) {
      title = heading[1].trim();
      continue;
    }

    const sceneHeading = trimmed.match(/^(?:【\s*场景\s*[：:]\s*(.+?)\s*】|##\s+(.+))$/);
    if (sceneHeading) {
      currentSceneName = (sceneHeading[1] || sceneHeading[2]).trim();
      const scene = sceneFromName(currentSceneName);
      if (scene) {
        currentScene = scene;
        explicitScene = true;
      }
      continue;
    }

    const sourceStart = line.start;
    const makeNode = (kind, data, sourceEnd = line.end, sourceLine = line.lineNo) => {
      seq += 1;
      return {
        id: `line-${pad(seq)}`,
        kind,
        line: sourceLine,
        raw: text.slice(sourceStart, sourceEnd),
        sourceStart,
        sourceEnd,
        scene: currentScene,
        sceneName: currentSceneName,
        speaker: null,
        speakerId: null,
        text: "",
        expression: "neutral",
        onScreen: kind !== "aside",
        duration: null,
        edited: false,
        roll: null,
        ...data
      };
    };

    // 只有独占一行的图片占位符才生成图片节点；行内占位符按普通正文保留。
    const imageLine = trimmed.match(/^\{\{img:(?!000)(\d{3})\}\}$/);
    if (imageLine) {
      nodes.push(makeNode("image", { assetId: imageLine[1], text: "" }));
      continue;
    }

    // 作者手记不是剧情，也不参与骰点解析。
    const aside = trimmed.match(/^(作者碎碎念|作者手记|作者的话|场外手记|PS|Ps|ps)[：:]\s*(.*)$/);
    if (aside) {
      const note = makeNode("aside", { text: aside[2], noteLabel: aside[1] });
      if (!explicitScene) note.scene = sceneFromText(note.text, "narrative", currentScene);
      nodes.push(note);
      continue;
    }

    const rollMatch = raw.match(/[【\[]\s*(\d*)\s*[dD]\s*(\d+)\s*(?:[:：=]\s*([^】\]]*?))?\s*[】\]]/);
    if (rollMatch) {
      const count = rollMatch[1] ? Number(rollMatch[1]) : 1;
      const sides = Number(rollMatch[2]);
      const rhs = rollMatch[3] ?? "";
      const before = raw.slice(0, rollMatch.index).trim();
      const after = raw.slice(rollMatch.index + rollMatch[0].length);
      const parsed = parseRecord(sides, count, rhs);
      const result = parsed.result;
      let issue = parsed.issue;

      const options = [];
      let optionEnd = line.end;
      let optionLine = line.lineNo;
      let j = i + 1;
      while (j < lines.length) {
        const candidate = lines[j].text.trim();
        if (!candidate) {
          // 选项之间通常不留空行；空行意味着候选区结束。
          break;
        }
        const opt = candidate.match(/^(\d{1,3})\s*(?:[-–—~～]\s*(\d{1,3}))?\s*[.、．:：)）]?\s+(.+)$/);
        if (!opt) break;
        const from = Number(opt[1]);
        const to = opt[2] ? Number(opt[2]) : from;
        if (to < from) break;
        options.push({ from, to, label: opt[3].trim(), raw: candidate });
        optionEnd = lines[j].end;
        optionLine = lines[j].lineNo;
        j += 1;
      }

      let kind = "valueRoll";
      let rollTitle = before;
      let speaker = null;
      let speakerId = null;
      let prompt = before;
      let displayText = before;
      let chosen = null;

      if (options.length >= 2) {
        kind = "choiceRoll";
        const prefix = before.match(/^([^：:]{1,10})[：:]\s*(.+)$/);
        if (prefix && SPEAKERS[prefix[1]]) {
          speaker = prefix[1];
          speakerId = SPEAKERS[speaker].id;
          prompt = prefix[2];
        }
        if (Number.isFinite(result.rawValue)) {
          chosen = options.find((o) => result.rawValue >= o.from && result.rawValue <= o.to) || null;
        }
        if (!chosen) issue = issue || "骰值没有落在任何候选区间，已保留原记录，等待人工核对。";
        result.options = options;
        result.chosen = chosen;
        i = j - 1;
        displayText = prompt;
      } else {
        const paren = after.match(/^\s*[（(]([^）)]*)[）)]/);
        const check = paren ? parseThreshold(paren[1]) : null;
        if (check) {
          check.passed = compare(result.total, check);
          check.hint = paren[1];
          result.check = check;
          kind = "checkRoll";
        }
        displayText = rollTitle;
        if (after && !paren && /^\s*[（(]/.test(after)) {
          issue = issue || "判定说明没有正常闭合，请人工核对阈值。";
        }
      }

      const node = makeNode(kind, {
        text: displayText,
        speaker,
        speakerId,
        rollTitle,
        roll: result,
        expression: guessExpression(displayText, speakerId, kind)
      }, optionEnd, optionLine);
      if (!explicitScene) node.scene = sceneFromText(displayText + after, kind, currentScene);
      if (issue) addWarning(node, issue);
      nodes.push(node);
      continue;
    }

    const words = trimmed.match(/^([\u3400-\u9fffA-Za-z][\u3400-\u9fffA-Za-z·•]{0,9})[：:]\s*(.+)$/);
    if (words) {
      const speaker = words[1];
      if (/^(旁白|画外音|独白)$/.test(speaker)) {
        const node = makeNode("narrative", { text: words[2] });
        if (!explicitScene) node.scene = sceneFromText(words[2], "narrative", currentScene);
        node.expression = "neutral";
        nodes.push(node);
        continue;
      }
      const speakerId = SPEAKERS[speaker]?.id || null;
      const node = makeNode("dialogue", {
        speaker,
        speakerId,
        text: words[2],
        expression: guessExpression(words[2], speakerId, "dialogue")
      });
      if (!explicitScene) node.scene = sceneFromText(words[2], "dialogue", currentScene);
      nodes.push(node);
      continue;
    }

    const narrative = makeNode("narrative", { text: trimmed });
    if (!explicitScene) narrative.scene = sceneFromText(trimmed, "narrative", currentScene);
    narrative.expression = "neutral";
    nodes.push(narrative);
  }

  const rollCount = nodes.filter((n) => n.roll).length;
  const firstRealScene = nodes.find((n) => n.sceneName !== "未标名的场景")?.sceneName || "雾港 · 雨夜";
  const themed = options.style || "novel";
  return {
    schema: DEMO_PROJECT_INFO.schema,
    title: title || options.fallbackTitle || "未命名安科",
    subtitle: subtitle || (title === DEMO_PROJECT_INFO.title ? DEMO_PROJECT_INFO.subtitle : "一段等待放映的故事"),
    cover: {
      kicker: title === DEMO_PROJECT_INFO.title ? DEMO_PROJECT_INFO.cover.kicker : "安科原文 · 动态预演",
      duration: DEMO_PROJECT_INFO.cover.duration,
      seal: DEMO_PROJECT_INFO.cover.seal
    },
    source: { text, format: "plain-text", title, characters: text.length, paragraphs: nodes.length },
    theme: { style: themed },
    export: { width: 1920, height: 1080, fps: 30 },
    nodes,
    warnings,
    meta: { rollCount, scene: firstRealScene, backgrounds: BACKGROUNDS.map((b) => b.id) }
  };
}
