import { deriveTimeline, shotAt } from "../core/timeline.mjs";
import { BACKGROUNDS, KIND_LABELS, SPEAKERS } from "../core/sample.mjs";
import {
  DISPLAY,
  NUM,
  SANS,
  VIEW_H,
  VIEW_W,
  clamp,
  easeBack,
  easeInOut,
  easeOut,
  font,
  glow,
  grain,
  label,
  lerp,
  linear,
  mapRange,
  radial,
  roundRect,
  seeded,
  wrapLines,
  wrapped
} from "./art/primitives.js";
import { drawNiangao, drawXiaodeng } from "./art/characters.js";
import { drawScene } from "./art/scenes.js";

/**
 * 骰幕的统一确定性画面函数。
 * 预览与导出使用同一入口；故事值只来自 project.nodes[].roll，本文件不掷骰。
 */
export function drawFrame(canvas, project, time, images = null) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.save();
  ctx.setTransform(width / VIEW_W, 0, 0, height / VIEW_H, 0, 0);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const timeline = deriveTimeline(project);
  const shot = shotAt(timeline, time);
  const local = clamp(time - shot.start, 0, shot.duration);
  const style = project.theme?.style === "collage" ? "collage" : "novel";
  const node = shot.nodeId ? project.nodes.find((n) => n.id === shot.nodeId) : null;

  if (shot.kind === "titleCard") drawTitle(ctx, project, local, shot.duration, style);
  else if (node) drawNode(ctx, project, node, local, shot, style, images);
  else drawEmpty(ctx);

  // 纸面颗粒使用固定种子，不是随机粒子，不影响骰值。
  grain(ctx, style === "collage" ? 0.052 : 0.032, 7);
  if (style === "collage") {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = "rgba(242,216,167,.085)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }

  let edge = 0;
  if (shot.start > 0) edge = Math.max(edge, 1 - local / 0.24);
  if (shot.end < timeline.total - 0.001) edge = Math.max(edge, 1 - (shot.duration - local) / 0.2);
  if (edge > 0) {
    ctx.fillStyle = `rgba(4,12,19,${clamp(edge)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();
}

function drawEmpty(ctx) {
  ctx.fillStyle = "#0b1b28";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label(ctx, "还没有可以放映的分镜", 640, 344, { size: 38, align: "center", color: "#fff0d7" });
  label(ctx, "在左侧放入一段原文，再拆解为分镜。", 640, 394, { size: 24, align: "center", color: "rgba(255,239,217,.56)" });
}

function hexRgb(hex) {
  const v = hex.replace("#", "");
  const full = v.length === 3 ? v.split("").map((c) => c + c).join("") : v;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function mixColor(a, b, t) {
  const pa = hexRgb(a);
  const pb = hexRgb(b);
  const k = clamp(t);
  return `rgb(${pa.map((n, i) => Math.round(lerp(n, pb[i], k))).join(",")})`;
}

function fitFont(ctx, text, maxWidth, start, min, weight = 600, family = SANS) {
  let size = start;
  font(ctx, size, weight, family);
  while (ctx.measureText(text).width > maxWidth && size > min) {
    size -= 1;
    font(ctx, size, weight, family);
  }
  return size;
}

function sceneLabel(node) {
  if (!node) return "";
  if (node.sceneName && node.sceneName !== "未标名的场景") return node.sceneName;
  return BACKGROUNDS.find((b) => b.id === node.scene)?.label || "演示场景";
}

function drawSceneTag(ctx, node, style, alpha = 1) {
  const text = sceneLabel(node);
  if (!text) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (style === "novel") {
    font(ctx, 19, 500, SANS);
    const width = ctx.measureText(text).width + 60;
    ctx.fillStyle = "rgba(5,20,31,.59)";
    roundRect(ctx, 58, 38, width, 40, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,233,195,.17)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#f4bb73";
    ctx.beginPath();
    ctx.arc(78, 58, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,242,218,.86)";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 93, 59);
  } else {
    ctx.translate(69, 54);
    ctx.rotate(-0.025);
    font(ctx, 21, 800, SANS);
    const width = ctx.measureText(text).width + 52;
    ctx.fillStyle = "rgba(5,17,26,.52)";
    roundRect(ctx, -27, -17, width, 42, 3);
    ctx.fill();
    ctx.fillStyle = "#f6ecd7";
    ctx.strokeStyle = "#112834";
    ctx.lineWidth = 3;
    roundRect(ctx, -32, -24, width, 42, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e65f54";
    ctx.fillRect(-32, -24, 10, 42);
    ctx.fillStyle = "#162f3a";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, -8, -2);
  }
  ctx.restore();
}

function stamp(ctx, text, cx, cy, radius, alpha, color = "#ffead2") {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  ctx.rotate(-0.13);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 8, 0, Math.PI * 2);
  ctx.stroke();
  const rows = text.length > 4 ? [text.slice(0, 4), text.slice(4)] : [text.slice(0, 2), text.slice(2)];
  label(ctx, rows[0] || "", 0, rows[1] ? -6 : 11, { size: 27, family: DISPLAY, weight: 600, color, align: "center", tracking: 3 });
  if (rows[1]) label(ctx, rows[1], 0, 29, { size: 27, family: DISPLAY, weight: 600, color, align: "center", tracking: 3 });
  ctx.restore();
}

function drawTitle(ctx, project, lt, duration, style) {
  const cover = project.cover || {};
  const enter = easeOut(clamp((lt - 0.25) / 0.9));
  drawScene(ctx, "rainPier", lt, style);
  if (style === "novel") {
    ctx.fillStyle = linear(ctx, 0, 0, VIEW_W, 0, [[0, "rgba(3,15,26,.94)"], [0.46, "rgba(4,18,30,.82)"], [0.76, "rgba(4,18,30,.39)"], [1, "rgba(4,15,25,.08)"]]);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = linear(ctx, 0, 530, 0, VIEW_H, [[0, "rgba(4,15,25,0)"], [1, "rgba(4,15,25,.72)"]]);
    ctx.fillRect(0, 530, VIEW_W, 190);
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(0, (1 - enter) * 24);
    ctx.fillStyle = "#ff7868";
    roundRect(ctx, 102, 188, 46, 4, 2);
    ctx.fill();
    label(ctx, cover.kicker || "安科原文 · 动态预演", 163, 196, { size: 22, weight: 500, color: "#ffd39a", tracking: 4 });
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 9;
    label(ctx, project.title || "未命名安科", 94, 354, { size: 120, weight: 500, family: DISPLAY, color: "#fff3dd", tracking: 4 });
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#f3be75";
    ctx.beginPath();
    ctx.arc(109, 397, 5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, project.subtitle || "一段等待放映的故事", 131, 408, { size: 31, weight: 400, color: "rgba(255,240,216,.9)", tracking: 3 });
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = easeOut(clamp((lt - 0.85) / 0.65));
    ctx.fillStyle = "rgba(246,213,166,.22)";
    ctx.fillRect(102, 496, 280 * easeOut(clamp((lt - 0.55) / 1.1)), 1.5);
    label(ctx, cover.seal || "原文保真重演", 103, 642, { size: 20, weight: 500, color: "rgba(255,235,204,.75)", tracking: 3 });
    label(ctx, "动态分镜演示", 1180, 642, { size: 19, weight: 400, color: "rgba(255,235,204,.55)", tracking: 3, align: "right" });
    ctx.restore();
    stamp(ctx, cover.seal || "原文保真重演", 1090, 451, 84, easeOut(clamp((lt - 1.05) / 0.7)) * 0.72, "#ffe5bb");
  } else {
    ctx.fillStyle = "rgba(8,23,34,.62)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(0, (1 - enter) * 30);
    ctx.rotate(-0.015);
    ctx.fillStyle = "rgba(3,16,24,.5)";
    roundRect(ctx, 85, 180, 772, 374, 8);
    ctx.fill();
    ctx.fillStyle = "#f4e8d0";
    ctx.strokeStyle = "#0a202a";
    ctx.lineWidth = 6;
    roundRect(ctx, 75, 169, 772, 374, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e65c50";
    ctx.fillRect(111, 203, 274, 12);
    label(ctx, cover.kicker || "安科原文 · 动态预演", 111, 255, { size: 22, weight: 700, color: "#25424a", tracking: 3 });
    const titleSize = fitFont(ctx, project.title || "未命名安科", 688, 105, 68, 900, SANS);
    label(ctx, project.title || "未命名安科", 111, 367, { size: titleSize, weight: 900, color: "#102b37", tracking: 3 });
    label(ctx, project.subtitle || "一段等待放映的故事", 114, 433, { size: 32, weight: 600, color: "#304950", tracking: 2 });
    ctx.strokeStyle = "#112d39";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(112, 468);
    ctx.lineTo(787, 468);
    ctx.stroke();
    label(ctx, cover.seal || "原文保真重演", 114, 507, { size: 20, weight: 700, color: "#31525a", tracking: 3 });
    ctx.save();
    ctx.translate(730, 478);
    ctx.rotate(0.08);
    ctx.fillStyle = "#e65c50";
    ctx.strokeStyle = "#12303c";
    ctx.lineWidth = 3;
    roundRect(ctx, -69, -27, 138, 43, 3);
    ctx.fill();
    ctx.stroke();
    label(ctx, "演示样片", 0, -1, { size: 21, weight: 800, color: "#fff3df", align: "center", tracking: 3 });
    ctx.restore();
    ctx.restore();
  }
}

function drawCastNovel(ctx, node, lt, style) {
  const active = node.speakerId;
  if (!["niangao", "xiaodeng"].includes(active)) return;
  // 非发言者保留完整轮廓，只压暗和降饱和，避免半透明叠影穿透背景。
  if (active === "niangao") {
    ctx.save();
    ctx.filter = "saturate(.45) brightness(.72)";
    drawXiaodeng(ctx, { x: 273, y: 414, scale: 0.93, expression: "happy", alpha: 0.96, time: lt, style });
    ctx.restore();
    drawNiangao(ctx, { x: 976, y: 647, scale: 0.97, expression: node.expression, alpha: 1, time: lt, style });
  } else {
    ctx.save();
    ctx.filter = "saturate(.55) brightness(.7)";
    drawNiangao(ctx, { x: 976, y: 647, scale: 0.97, expression: "neutral", alpha: 0.99, time: lt, style });
    ctx.restore();
    drawXiaodeng(ctx, { x: 273, y: 414, scale: 0.93, expression: node.expression, alpha: 1, time: lt, style });
  }
}

function drawCastCollage(ctx, node, lt) {
  const active = node.speakerId;
  if (!["niangao", "xiaodeng"].includes(active)) return;
  // 左侧纸灯剪贴框。
  {
    const x = 102;
    const y = 208;
    const w = 268;
    const h = 352;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(-0.04);
    ctx.shadowColor = "rgba(0,0,0,.48)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 13;
    ctx.fillStyle = "#f7ecd7";
    ctx.strokeStyle = "#0b2430";
    ctx.lineWidth = 6;
    roundRect(ctx, -w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 8);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.save();
    roundRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.clip();
    ctx.fillStyle = linear(ctx, 0, -h / 2, 0, h / 2, [[0, "#f5c780"], [0.55, "#dd8b5a"], [1, "#9d5552"]]);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = "rgba(255,245,220,.24)";
    for (let iy = 0; iy < 13; iy += 1) {
      for (let ix = 0; ix < 9; ix += 1) {
        const r = 2.6 - iy * 0.14;
        if (r > 0.4) {
          ctx.beginPath();
          ctx.arc(-w / 2 + 16 + ix * 28, -h / 2 + 16 + iy * 28, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha *= active === "xiaodeng" ? 1 : 0.72;
    drawXiaodeng(ctx, { x: 0, y: 0, scale: 1.03, expression: active === "xiaodeng" ? node.expression : "happy", time: lt, style: "collage", alpha: 1 });
    ctx.restore();
    ctx.strokeStyle = "#102a36";
    ctx.lineWidth = 3;
    roundRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.stroke();
    ctx.fillStyle = "#172e38";
    ctx.beginPath();
    ctx.arc(-w / 2 + 30, -h / 2 + 28, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // 右侧橘猫邮差剪贴框。
  {
    const x = 850;
    const y = 161;
    const w = 346;
    const h = 405;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(0.035);
    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#f7ecd7";
    ctx.strokeStyle = "#0b2430";
    ctx.lineWidth = 6;
    roundRect(ctx, -w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 8);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.save();
    roundRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.clip();
    ctx.fillStyle = linear(ctx, -w / 2, 0, w / 2, 0, [[0, "#1b5660"], [0.5, "#307879"], [1, "#e9b276"]]);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = "rgba(255,240,204,.27)";
    ctx.beginPath();
    ctx.arc(-w * 0.28, -h * 0.19, 125, 0, Math.PI * 2);
    ctx.fill();
    // 漫画放射线。
    ctx.strokeStyle = "rgba(255,246,220,.2)";
    ctx.lineWidth = 8;
    for (let i = 0; i < 10; i += 1) {
      ctx.save();
      ctx.translate(w * 0.28, h * 0.02);
      ctx.rotate(-1.15 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 1.8, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha *= active === "niangao" ? 1 : 0.8;
    drawNiangao(ctx, { x: 4, y: 178, scale: 0.78, expression: active === "niangao" ? node.expression : "neutral", time: lt, style: "collage", alpha: 1 });
    ctx.restore();
    ctx.strokeStyle = "#102a36";
    ctx.lineWidth = 3;
    roundRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.stroke();
    ctx.fillStyle = "#162f39";
    ctx.beginPath();
    ctx.arc(w / 2 - 26, -h / 2 + 28, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawTyped(ctx, text, options) {
  const {
    x,
    y,
    maxWidth,
    size = 38,
    weight = 500,
    family = SANS,
    color = "#fff2dd",
    lineHeight = 54,
    align = "left",
    lt,
    start = 0.4,
    revealDuration = 1.2,
    alpha = 1,
    shadow = null,
    caret = null
  } = options;
  font(ctx, size, weight, family);
  const lines = wrapLines(ctx, text || "", maxWidth);
  const total = lines.reduce((sum, line) => sum + Array.from(line).length, 0);
  const progress = clamp((lt - start) / Math.max(0.05, revealDuration));
  const shown = Math.min(total, Math.floor(progress * total + 0.0001));
  ctx.save();
  ctx.globalAlpha *= alpha;
  font(ctx, size, weight, family);
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  if (shadow) {
    ctx.shadowColor = shadow.color || "rgba(0,0,0,.55)";
    ctx.shadowBlur = shadow.blur ?? 12;
    ctx.shadowOffsetY = shadow.offsetY ?? 4;
  }
  let remaining = shown;
  for (let i = 0; i < lines.length; i += 1) {
    const chars = Array.from(lines[i]);
    const take = Math.max(0, Math.min(chars.length, remaining));
    const part = chars.slice(0, take).join("");
    let xx = x;
    if (align === "center") xx = x - ctx.measureText(part).width / 2;
    else if (align === "right") xx = x - ctx.measureText(part).width;
    ctx.fillText(part, xx, y + i * lineHeight);
    if (take === remaining && shown < total && progress > 0 && i === Math.floor((shown + 0.001) / Math.max(1, Math.max(...lines.map((l) => Array.from(l).length))))) {
      // 光标由下一帧按实际末行定位；此处只留空，末尾统一补画。
    }
    remaining -= take;
    if (remaining <= 0 && shown < total) {
      // 找到正在输入的那一行。
      let used = 0;
      for (let j = 0; j < lines.length; j += 1) {
        const n = Array.from(lines[j]).length;
        if (used + n >= shown) {
          const partial = Array.from(lines[j]).slice(0, shown - used).join("");
          const ww = ctx.measureText(partial).width;
          let cx = x + ww + 3;
          if (align === "center") cx = x - ctx.measureText(partial).width / 2 + ww + 3;
          else if (align === "right") cx = x + 3;
          if (caret) {
            ctx.save();
            ctx.shadowColor = "transparent";
            ctx.globalAlpha *= caret.alpha ?? 0.76;
            ctx.fillStyle = caret.color || "#ffbf70";
            ctx.fillRect(cx, y + j * lineHeight - size * 0.86, caret.width || 2.5, size * 0.94);
            ctx.restore();
          }
          break;
        }
        used += n;
      }
      break;
    }
  }
  ctx.restore();
  return { lines, shown, total };
}

function drawNarrative(ctx, project, node, lt, duration, style) {
  drawScene(ctx, node.scene, lt, style);
  if (style === "novel") {
    ctx.fillStyle = linear(ctx, 0, 360, 0, 720, [[0, "rgba(5,17,27,0)"], [0.6, "rgba(5,17,27,.66)"], [1, "rgba(5,17,27,.92)"]]);
    ctx.fillRect(0, 360, VIEW_W, 360);
    ctx.fillStyle = linear(ctx, 0, 0, 0, 170, [[0, "rgba(5,17,27,.36)"], [1, "rgba(5,17,27,0)"]]);
    ctx.fillRect(0, 0, VIEW_W, 170);
    drawSceneTag(ctx, node, style, easeOut(clamp(lt / 0.35)));
    const text = node.text || "";
    font(ctx, 43, 500, SANS);
    const lines = wrapLines(ctx, text, 1040);
    const n = Array.from(text).length;
    const rd = clamp(n * 0.061, 0.65, Math.min(2.65, duration * 0.46));
    const startY = lines.length > 1 ? 596 : 628;
    const a = easeOut(clamp((lt - 0.12) / 0.35));
    if (n > 0) {
      ctx.save();
      ctx.globalAlpha = 0.66 * a;
      ctx.fillStyle = "#ffbf70";
      roundRect(ctx, 640 - 19, startY - 64, 38, 3, 1.5);
      ctx.fill();
      ctx.restore();
      drawTyped(ctx, text, {
        x: 640,
        y: startY,
        maxWidth: 1040,
        size: 43,
        weight: 500,
        lineHeight: 65,
        color: "#fff3df",
        align: "center",
        lt,
        start: 0.4,
        revealDuration: rd,
        alpha: a,
        shadow: { color: "rgba(0,0,0,.65)", blur: 16, offsetY: 4 },
        caret: { color: "#ffbf70", width: 2.5, alpha: 0.78 }
      });
    }
  } else {
    ctx.fillStyle = linear(ctx, 0, 0, 0, 155, [[0, "rgba(3,14,22,.52)"], [1, "rgba(3,14,22,0)"]]);
    ctx.fillRect(0, 0, VIEW_W, 155);
    ctx.fillStyle = linear(ctx, 0, 365, 0, 720, [[0, "rgba(4,17,26,0)"], [0.5, "rgba(4,17,26,.82)"], [1, "rgba(4,17,26,.96)"]]);
    ctx.fillRect(0, 365, VIEW_W, 355);
    drawSceneTag(ctx, node, style, easeOut(clamp(lt / 0.35)));
    ctx.save();
    ctx.globalAlpha = 0.9 * easeOut(clamp(lt / 0.4));
    ctx.fillStyle = "#ec6458";
    ctx.beginPath();
    ctx.moveTo(64, 613);
    ctx.lineTo(120, 613);
    ctx.lineTo(128, 626);
    ctx.lineTo(64, 626);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f7e9cf";
    ctx.font = `800 17px ${SANS}`;
    ctx.fillText("画外音", 79, 632);
    ctx.restore();
    const text = node.text || "";
    const n = Array.from(text).length;
    const rd = clamp(n * 0.058, 0.65, Math.min(2.55, duration * 0.46));
    const a = easeOut(clamp((lt - 0.12) / 0.32));
    drawTyped(ctx, text, {
      x: 92,
      y: 679,
      maxWidth: 1098,
      size: 43,
      weight: 800,
      lineHeight: 61,
      color: "#fff2da",
      align: "left",
      lt,
      start: 0.38,
      revealDuration: rd,
      alpha: a,
      shadow: { color: "rgba(0,0,0,.9)", blur: 0, offsetY: 4 },
      caret: { color: "#ff8272", width: 3, alpha: 0.86 }
    });
  }
}

function drawDialogue(ctx, project, node, lt, duration, style) {
  drawScene(ctx, node.scene, lt, style);
  const accent = SPEAKERS[node.speaker]?.color || "#ffbd69";
  const n = Array.from(node.text || "").length;
  const rd = clamp(n * 0.052, 0.55, Math.min(2.25, duration * 0.48));
  if (style === "novel") {
    drawCastNovel(ctx, node, lt, style);
    drawSceneTag(ctx, node, style, easeOut(clamp(lt / 0.35)));
    const enter = easeOut(clamp((lt - 0.08) / 0.27));
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(0, (1 - enter) * 12);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.35)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    ctx.fillStyle = "rgba(5,20,31,.9)";
    ctx.strokeStyle = "rgba(255,240,214,.22)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 74, 548, 1132, 145, 20);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.restore();
    // 名牌。
    font(ctx, 28, 700, SANS);
    const name = node.speaker || "画外音";
    const nameWidth = Math.max(112, ctx.measureText(name).width + 62);
    ctx.fillStyle = accent;
    ctx.strokeStyle = "#0b2331";
    ctx.lineWidth = 4;
    roundRect(ctx, 104, 513, nameWidth, 50, 15);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#142b35";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 135, 539);
    drawTyped(ctx, node.text || "", {
      x: 115,
      y: 605,
      maxWidth: 1044,
      size: 38,
      weight: 500,
      color: "#fff3df",
      lineHeight: 54,
      lt,
      start: 0.43,
      revealDuration: rd,
      alpha: enter,
      shadow: null,
      caret: { color: accent, width: 2.6, alpha: 0.82 }
    });
    ctx.restore();
  } else {
    drawCastCollage(ctx, node, lt);
    drawSceneTag(ctx, node, style, easeOut(clamp(lt / 0.35)));
    const enter = easeOut(clamp((lt - 0.08) / 0.27));
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(0, (1 - enter) * 13);
    ctx.fillStyle = "rgba(6,22,32,.95)";
    ctx.beginPath();
    ctx.moveTo(0, 548);
    ctx.lineTo(1280, 538);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ed685b";
    ctx.beginPath();
    ctx.moveTo(0, 548);
    ctx.lineTo(1280, 538);
    ctx.lineTo(1280, 545);
    ctx.lineTo(0, 555);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f5dca8";
    ctx.fillRect(0, 555, 1280, 2);
    // 略微倾斜的剪贴名牌。
    ctx.save();
    ctx.translate(100, 516);
    ctx.rotate(-0.025);
    font(ctx, 28, 800, SANS);
    const name = node.speaker || "画外音";
    const nameWidth = Math.max(122, ctx.measureText(name).width + 62);
    ctx.fillStyle = "rgba(3,15,23,.52)";
    roundRect(ctx, 5, 5, nameWidth, 47, 3);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.strokeStyle = "#0a222e";
    ctx.lineWidth = 3;
    roundRect(ctx, 0, 0, nameWidth, 47, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#122b36";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 29, 25);
    ctx.restore();
    drawTyped(ctx, node.text || "", {
      x: 92,
      y: 609,
      maxWidth: 1096,
      size: 40,
      weight: 700,
      color: "#fff2db",
      lineHeight: 56,
      lt,
      start: 0.42,
      revealDuration: rd,
      alpha: enter,
      shadow: { color: "rgba(0,0,0,.8)", blur: 0, offsetY: 3 },
      caret: { color: "#ff8978", width: 3, alpha: 0.85 }
    });
    ctx.restore();
  }
}

function drawAside(ctx, project, node, lt, duration) {
  ctx.fillStyle = linear(ctx, 0, 0, VIEW_W, VIEW_H, [[0, "#f5ecd9"], [1, "#e9dcc1"]]);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // 信纸横线。
  ctx.strokeStyle = "rgba(62,82,92,.11)";
  ctx.lineWidth = 1.4;
  for (let y = 219; y < 645; y += 52) {
    ctx.beginPath();
    ctx.moveTo(94, y);
    ctx.lineTo(1186, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#e65c50";
  ctx.fillRect(94, 153, 48, 5);
  label(ctx, node.noteLabel || "作者手记", 157, 162, { size: 24, weight: 700, color: "#a24d43", tracking: 4 });
  label(ctx, "场外番外 · 可自由决定是否上屏", 1185, 162, { size: 19, weight: 500, color: "#7b7970", align: "right", tracking: 2 });
  const text = node.text || "";
  const n = Array.from(text).length;
  const rd = clamp(n * 0.06, 0.6, Math.min(2.6, duration * 0.5));
  drawTyped(ctx, text, {
    x: 640,
    y: 339,
    maxWidth: 970,
    size: 46,
    weight: 500,
    family: DISPLAY,
    lineHeight: 76,
    color: "#273b43",
    align: "center",
    lt,
    start: 0.35,
    revealDuration: rd,
    caret: { color: "#ba5c4e", width: 3, alpha: 0.72 }
  });
  stamp(ctx, "场外手记", 1105, 566, 65, easeOut(clamp((lt - 0.7) / 0.5)) * 0.7, "#b7504a");
}

/** 图片占位卡：沿用项目皮肤底图，居中交代素材尚未绑定。 */
function drawImagePlaceholder(ctx, project, node, lt, duration) {
  const style = project.theme?.style === "collage" ? "collage" : "novel";
  drawScene(ctx, node.scene, lt, style);
  const enter = 0.84 + 0.16 * easeOut(clamp(lt / Math.min(0.35, Math.max(0.05, duration * 0.25))));
  const w = 780;
  const h = 304;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  const radius = style === "collage" ? 12 : 26;
  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.fillStyle = style === "collage" ? "rgba(24,34,38,.3)" : "rgba(4,12,19,.38)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.36)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = style === "collage" ? "rgba(250,242,226,.95)" : "rgba(11,34,48,.94)";
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = style === "collage" ? "rgba(34,62,71,.42)" : "rgba(255,222,176,.3)";
  ctx.lineWidth = style === "collage" ? 2 : 1.5;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
  label(ctx, "图片占位符", VIEW_W / 2, y + 68, { size: 21, weight: 700, color: style === "collage" ? "#955d33" : "#ffc782", align: "center", tracking: 4 });
  label(ctx, `图片 {{${node.assetId}}}`, VIEW_W / 2, y + 162, { size: 55, weight: 700, family: DISPLAY, color: style === "collage" ? "#16333e" : "#fff0d7", align: "center", tracking: 2 });
  ctx.strokeStyle = style === "collage" ? "rgba(42,70,78,.24)" : "rgba(255,226,191,.2)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 62, y + 190);
  ctx.lineTo(VIEW_W / 2 + 62, y + 190);
  ctx.stroke();
  label(ctx, `素材尚未绑定 · 原文第 ${node.line} 行`, VIEW_W / 2, y + 238, { size: 25, weight: 500, color: style === "collage" ? "#42606a" : "rgba(255,239,215,.82)", align: "center", tracking: 1.4 });
  ctx.restore();
}

/** 已绑定本地图片：沿用皮肤底图、暗化与进入动画，按原比例完整放进 1120×620 的居中区域，不拉伸、不裁切。 */
function drawImageFrame(ctx, project, node, lt, duration, img, style) {
  drawScene(ctx, node.scene, lt, style);
  const enter = 0.84 + 0.16 * easeOut(clamp(lt / Math.min(0.35, Math.max(0.05, duration * 0.25))));
  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.fillStyle = style === "collage" ? "rgba(24,34,38,.3)" : "rgba(4,12,19,.38)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const maxW = 1120;
  const maxH = 620;
  const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const w = Math.max(1, img.naturalWidth * scale);
  const h = Math.max(1, img.naturalHeight * scale);
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  const radius = style === "collage" ? 12 : 26;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.4)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = style === "collage" ? "rgba(250,242,226,.95)" : "rgba(11,34,48,.94)";
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = style === "collage" ? "rgba(34,62,71,.42)" : "rgba(255,222,176,.3)";
  ctx.lineWidth = style === "collage" ? 2 : 1.5;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
  label(ctx, `图片 {{${node.assetId}}}`, VIEW_W / 2, Math.min(VIEW_H - 22, y + h + 30), { size: 18, weight: 500, color: style === "collage" ? "rgba(22,51,62,.72)" : "rgba(255,239,215,.72)", align: "center", tracking: 1 });
  ctx.restore();
}

function displayFace(value, sides) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "?";
  const width = sides <= 100 ? 2 : 3;
  return String(value).padStart(width, "0");
}

function tickerState(lt, start, settle, sides, raw, k = 1) {
  if (raw === null || raw === undefined) return { text: "?", rolling: false, value: null };
  if (lt < start) return { text: "?", rolling: false, value: null };
  if (lt >= settle) return { text: displayFace(raw, sides), rolling: false, value: raw };
  const step = Math.floor((lt - start) / Math.max(0.05, 0.07 * k));
  let value = 1 + Math.floor(seeded(step * 17 + sides + 4) * sides);
  if (value === raw && sides > 1) value = (value % sides) + 1;
  return { text: displayFace(value, sides), rolling: true, value };
}

function drawChoiceDie(ctx, opts) {
  const { cx, cy, r, lt, start, settle, sides, raw, highlight, k, style } = opts;
  const ticker = tickerState(lt, start, settle, sides, raw, k);
  const settled = lt >= settle && raw !== null && raw !== undefined;
  const rolling = ticker.rolling;
  const enter = easeOut(clamp((lt - 0.12) / 0.35));
  const hit = rolling ? Math.sin(lt * 83) * 3.5 : 0;
  const hitY = rolling ? Math.cos(lt * 71) * 3.2 : 0;
  const ink = style === "novel" ? "#ffe3a8" : "#152f3a";
  const numberColor = settled ? (style === "novel" ? "#ff8473" : "#d44e46") : style === "novel" ? "#ffe1a6" : "#263f48";
  ctx.save();
  ctx.globalAlpha *= enter;
  ctx.translate(cx + hit, cy + hitY);
  if (rolling) ctx.rotate(Math.sin(lt * 46) * 0.13);
  else ctx.rotate(-0.035);
  glow(ctx, 0, 0, r * 2.3, settled ? "rgba(255,116,98,.24)" : style === "novel" ? "rgba(255,186,105,.22)" : "rgba(222,94,75,.15)");
  ctx.save();
  ctx.shadowColor = settled ? "rgba(255,109,91,.5)" : "rgba(0,0,0,.4)";
  ctx.shadowBlur = settled ? 31 : 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = style === "novel" ? linear(ctx, -r, -r, r, r, [[0, "#1d4d62"], [0.52, "#123449"], [1, "#071a2b"]]) : linear(ctx, -r, -r, r, r, [[0, "#f8edda"], [1, "#eadabf"]]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = style === "novel" ? 4 : 5;
  ctx.beginPath();
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 10;
    points.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  // 十面骰的折线切面。
  ctx.strokeStyle = style === "novel" ? "rgba(255,225,168,.17)" : "rgba(20,47,58,.18)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 10; i += 2) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
  }
  ctx.strokeStyle = style === "novel" ? "rgba(255,225,168,.22)" : "rgba(20,47,58,.25)";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const x = points[i][0] * 0.81;
    const y = points[i][1] * 0.81;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  // 骰面读数在旋转的中心保持直立。
  const digits = ticker.text.length;
  label(ctx, ticker.text, 0, digits > 2 ? 2 : 3, {
    size: ticker.text === "?" ? r * 0.94 : digits > 2 ? r * 0.69 : r * 0.99,
    weight: 700,
    family: NUM,
    color: numberColor,
    align: "center",
    baseline: "middle",
    tracking: rolling ? 1 : 0,
    shadow: { color: style === "novel" ? "rgba(255,161,107,.26)" : "rgba(0,0,0,.12)", blur: settled ? 16 : 4, offsetY: 2 }
  });
  ctx.restore();
  if (settled) {
    const pulse = clamp((lt - settle) / (0.55 * k));
    if (pulse < 1) {
      ctx.save();
      ctx.globalAlpha *= (1 - pulse) * 0.62;
      ctx.strokeStyle = style === "novel" ? "#ff8a74" : "#d45149";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 9 + pulse * 31, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawChoice(ctx, project, node, lt, duration, style) {
  drawScene(ctx, node.scene, lt, style);
  const roll = node.roll;
  const rows = roll.options || [];
  const raw = roll.rawValue;
  const k = Math.min(1, duration / 7.6);
  const rollStart = 2.05 * k;
  const settle = 2.95 * k;
  const highlightStart = settle + 0.26 * k;
  const chosenIndex = rows.findIndex((o) => o === roll.chosen || (roll.chosen && o.from === roll.chosen.from && o.to === roll.chosen.to && o.label === roll.chosen.label));
  const hp = chosenIndex >= 0 ? easeOut(clamp((lt - highlightStart) / (0.24 * k))) : 0;
  const prompt = node.text || "这一次，会选到什么？";
  const optionsStart = 0.82 * k;
  const n = Array.from(prompt).length;
  const typed = clamp(n * 0.054, 0.38, 1.0) * k;

  if (style === "novel") {
    ctx.fillStyle = linear(ctx, 0, 0, VIEW_W, 0, [[0, "rgba(4,16,27,.955)"], [0.4, "rgba(4,16,27,.89)"], [0.73, "rgba(4,17,28,.58)"], [1, "rgba(4,17,28,.47)"]]);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = linear(ctx, 0, 470, 0, VIEW_H, [[0, "rgba(3,14,24,0)"], [1, "rgba(3,14,24,.66)"]]);
    ctx.fillRect(0, 470, VIEW_W, 250);
    const enter = easeOut(clamp(lt / 0.4));
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.fillStyle = "#ff8270";
    ctx.beginPath();
    ctx.arc(84, 92, 5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, `选项骰 · ${roll.notation.toUpperCase()}`, 101, 100, { size: 20, weight: 700, color: "#ffc47b", tracking: 3 });
    ctx.restore();
    let promptY = 170;
    if (node.speaker) {
      const color = SPEAKERS[node.speaker]?.color || "#ffbd69";
      ctx.save();
      ctx.globalAlpha = enter;
      font(ctx, 23, 700, SANS);
      const badgeW = Math.max(100, ctx.measureText(node.speaker).width + 56);
      ctx.fillStyle = "rgba(255,188,105,.12)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      roundRect(ctx, 78, 127, badgeW, 38, 19);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.speaker, 78 + badgeW / 2, 147);
      ctx.restore();
      promptY = 216;
    }
    // 题面仍用逐字出现，让人先看清问题，再看候选与骰子。
    const promptSize = fitFont(ctx, prompt, 470, 47, 38, 700, SANS);
    drawTyped(ctx, prompt, {
      x: 78,
      y: promptY,
      maxWidth: 470,
      size: promptSize,
      weight: 700,
      lineHeight: 65,
      color: "#fff3df",
      lt,
      start: 0.3 * k,
      revealDuration: typed,
      alpha: enter,
      shadow: { color: "rgba(0,0,0,.36)", blur: 10, offsetY: 4 }
    });
    drawChoiceDie(ctx, { cx: 276, cy: 429, r: 90, lt, start: rollStart, settle, sides: roll.sides, raw, highlight: hp, k, style });
    const ticker = tickerState(lt, rollStart, settle, roll.sides, raw, k);
    const settled = lt >= settle && raw !== null && raw !== undefined;
    const formula = `${roll.notation} = ${settled ? raw : raw === null || raw === undefined ? "?" : ticker.rolling ? ticker.value : raw}`;
    label(ctx, formula, 276, 580, {
      size: 45,
      weight: 700,
      family: NUM,
      color: settled ? "#ff8676" : "#ffe4b5",
      align: "center",
      tracking: 1.2,
      shadow: settled ? { color: "rgba(255,110,92,.3)", blur: 16, offsetY: 0 } : null
    });
    label(ctx, roll.status === "warning" ? "记录待人工核对" : "原文锁定 · 仅重演", 276, 620, {
      size: 19,
      weight: 500,
      color: roll.status === "warning" ? "#ffc57d" : "rgba(255,235,207,.57)",
      align: "center",
      tracking: 2.5
    });
    if (roll.chosen && hp > 0) {
      ctx.save();
      ctx.globalAlpha = hp;
      label(ctx, `命中 · ${roll.chosen.label}`, 276, 660, { size: 23, weight: 500, color: "#ffb6a7", align: "center" });
      ctx.restore();
    }
    // 右侧候选区。
    ctx.save();
    ctx.globalAlpha = easeOut(clamp((lt - 0.48 * k) / (0.35 * k)));
    label(ctx, "候选选项", 560, 108, { size: 21, weight: 500, color: "rgba(255,238,211,.7)", tracking: 3 });
    label(ctx, `${rows.length} 个候选`, 1210, 108, { size: 19, weight: 400, color: "rgba(255,238,211,.46)", align: "right", tracking: 1.2 });
    ctx.fillStyle = "rgba(255,231,194,.13)";
    ctx.fillRect(560, 123, 650, 1);
    ctx.restore();
    drawChoiceRows(ctx, { rows, chosenIndex, hp, lt, start: optionsStart, k, style });
  } else {
    ctx.fillStyle = "rgba(245,235,215,.935)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // 印刷网点与斜向色块。
    ctx.save();
    ctx.fillStyle = "rgba(25,53,62,.055)";
    for (let iy = 0; iy < 22; iy += 1) {
      for (let ix = 0; ix < 31; ix += 1) {
        const r = 2.3 - iy * 0.06;
        if (r > 0) {
          ctx.beginPath();
          ctx.arc(45 + ix * 40, 42 + iy * 30, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = "rgba(219,88,73,.09)";
    ctx.beginPath();
    ctx.moveTo(1150, 0);
    ctx.lineTo(1280, 0);
    ctx.lineTo(1280, 255);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(24,85,89,.08)";
    ctx.beginPath();
    ctx.moveTo(0, 628);
    ctx.lineTo(270, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const enter = easeOut(clamp(lt / 0.4));
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.fillStyle = "#e45e51";
    ctx.strokeStyle = "#112d38";
    ctx.lineWidth = 3;
    roundRect(ctx, 74, 64, 232, 43, 3);
    ctx.fill();
    ctx.stroke();
    label(ctx, `选项骰 / ${roll.notation.toUpperCase()}`, 190, 88, { size: 21, weight: 800, color: "#fff2dc", align: "center", tracking: 2 });
    ctx.restore();
    let promptY = 165;
    if (node.speaker) {
      ctx.save();
      ctx.globalAlpha = enter;
      font(ctx, 25, 800, SANS);
      const color = SPEAKERS[node.speaker]?.color || "#ffbd69";
      const badgeW = Math.max(112, ctx.measureText(node.speaker).width + 62);
      ctx.fillStyle = color;
      ctx.strokeStyle = "#112d38";
      ctx.lineWidth = 3;
      roundRect(ctx, 74, 126, badgeW, 42, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#162f3a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.speaker, 74 + badgeW / 2, 148);
      ctx.restore();
      promptY = 225;
    }
    const promptSize = fitFont(ctx, prompt, 470, 48, 39, 900, SANS);
    drawTyped(ctx, prompt, {
      x: 76,
      y: promptY,
      maxWidth: 470,
      size: promptSize,
      weight: 900,
      lineHeight: 65,
      color: "#122b36",
      lt,
      start: 0.3 * k,
      revealDuration: typed,
      alpha: enter
    });
    drawChoiceDie(ctx, { cx: 276, cy: 430, r: 90, lt, start: rollStart, settle, sides: roll.sides, raw, highlight: hp, k, style });
    const ticker = tickerState(lt, rollStart, settle, roll.sides, raw, k);
    const settled = lt >= settle && raw !== null && raw !== undefined;
    const formula = `${roll.notation} = ${settled ? raw : raw === null || raw === undefined ? "?" : ticker.rolling ? ticker.value : raw}`;
    label(ctx, formula, 276, 581, { size: 46, weight: 800, family: NUM, color: settled ? "#d6524a" : "#263f48", align: "center", tracking: 1 });
    label(ctx, roll.status === "warning" ? "记录待人工核对" : "原文锁定 · 仅重演", 276, 622, { size: 19, weight: 700, color: roll.status === "warning" ? "#a5523e" : "#526b70", align: "center", tracking: 2.4 });
    if (roll.chosen && hp > 0) {
      ctx.save();
      ctx.globalAlpha = hp;
      label(ctx, `命中 · ${roll.chosen.label}`, 276, 662, { size: 23, weight: 700, color: "#9d473f", align: "center" });
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = easeOut(clamp((lt - 0.48 * k) / (0.35 * k)));
    label(ctx, "候选选项", 560, 111, { size: 23, weight: 800, color: "#203b44", tracking: 3 });
    label(ctx, `${rows.length} 个候选`, 1210, 111, { size: 20, weight: 600, color: "#566c6e", align: "right", tracking: 1.2 });
    ctx.strokeStyle = "#203b44";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(560, 125);
    ctx.lineTo(1210, 125);
    ctx.stroke();
    ctx.restore();
    drawChoiceRows(ctx, { rows, chosenIndex, hp, lt, start: optionsStart, k, style });
  }
}

function drawChoiceRows(ctx, opts) {
  const { rows, chosenIndex, hp, lt, start, k, style } = opts;
  const count = rows.length;
  if (!count) return;
  const top = style === "novel" ? 148 : 151;
  const gap = count > 14 ? 4 : count > 9 ? 7 : 10;
  const rowH = clamp((510 - gap * (count - 1)) / count, 23, 48);
  const fs = clamp(rowH * 0.58, 15, 25);
  const right = 1210;
  const left = 560;
  const width = right - left;
  for (let i = 0; i < count; i += 1) {
    const row = rows[i];
    const appear = easeOut(clamp((lt - start - i * 0.06 * k) / (0.25 * k)));
    if (appear <= 0) continue;
    const selected = i === chosenIndex;
    const amount = selected ? hp : 0;
    const y = top + i * (rowH + gap);
    const bounce = selected ? Math.sin(clamp((lt - start - i * 0.06 * k) / (0.25 * k)) * Math.PI) : 0;
    ctx.save();
    ctx.globalAlpha *= appear;
    ctx.translate((1 - appear) * 23 + amount * 7, 0);
    const rise = 1 + amount * 0.025 + (selected ? Math.sin(clamp((lt - start - 0.26 * k) / (0.4 * k)) * Math.PI) * 0.018 : 0);
    if (rise !== 1) {
      ctx.translate(left + width / 2, y + rowH / 2);
      ctx.scale(rise, rise);
      ctx.translate(-(left + width / 2), -(y + rowH / 2));
    }
    ctx.save();
    if (style === "collage") {
      ctx.fillStyle = "#102b37";
      ctx.globalAlpha *= 0.3;
      roundRect(ctx, left + 4, y + 4, width, rowH, 4);
      ctx.fill();
      ctx.globalAlpha /= 0.3;
    }
    if (amount > 0 && style === "novel") {
      ctx.shadowColor = `rgba(255,102,86,${0.46 * amount})`;
      ctx.shadowBlur = 24 * amount;
      ctx.shadowOffsetY = 7 * amount;
    }
    ctx.fillStyle = style === "novel" ? "#fff4df" : "#fffaf0";
    ctx.strokeStyle = style === "novel" ? `rgba(255,246,227,${0.2 + amount * 0.7})` : "#132e3a";
    ctx.lineWidth = style === "novel" ? 1.4 : 2;
    roundRect(ctx, left, y, width, rowH, style === "novel" ? rowH / 2 : 4);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    if (amount > 0) {
      ctx.save();
      ctx.globalAlpha *= amount;
      ctx.fillStyle = linear(ctx, left, y, right, y + rowH, [[0, "#ff826c"], [0.55, "#ff6a5d"], [1, "#e94e4a"]]);
      ctx.strokeStyle = "rgba(255,209,181,.55)";
      ctx.lineWidth = 1.4;
      roundRect(ctx, left, y, width, rowH, style === "novel" ? rowH / 2 : 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    const keyText = row.from === row.to ? String(row.from) : `${row.from}–${row.to}`;
    const keyColor = style === "novel" ? mixColor("#9c6146", "#fff6e2", amount) : mixColor("#865b3f", "#fff5df", amount);
    const textColor = style === "novel" ? mixColor("#163441", "#fff9ed", amount) : mixColor("#18313a", "#fff8e7", amount);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    font(ctx, fs, style === "novel" ? 700 : 700, NUM);
    ctx.fillStyle = keyColor;
    ctx.fillText(keyText, left + (style === "novel" ? 25 : 19), y + rowH / 2 + (style === "collage" ? 1 : 0.5));
    const labelX = left + (style === "novel" ? 108 : 96);
    const maxLabelWidth = width - (style === "novel" ? 108 : 96) - (amount > 0.4 ? 83 : 24);
    let labelSize = fs;
    font(ctx, labelSize, style === "novel" ? 500 : 700, SANS);
    while (ctx.measureText(row.label).width > maxLabelWidth && labelSize > 14) {
      labelSize -= 1;
      font(ctx, labelSize, style === "novel" ? 500 : 700, SANS);
    }
    ctx.fillStyle = textColor;
    ctx.fillText(row.label, labelX, y + rowH / 2 + 1);
    if (amount > 0.35) {
      ctx.save();
      ctx.globalAlpha *= clamp((amount - 0.35) / 0.65);
      const tagW = 52;
      const tagX = right - 70;
      ctx.fillStyle = "rgba(255,249,229,.19)";
      roundRect(ctx, tagX, y + (rowH - 24) / 2, tagW, 24, 12);
      ctx.fill();
      label(ctx, "命中", tagX + tagW / 2, y + rowH / 2 + 1, { size: 15, weight: 700, color: "#fff4df", align: "center", baseline: "middle" });
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  }
}

function drawCheck(ctx, project, node, lt, duration, style) {
  drawScene(ctx, node.scene, lt, style);
  const roll = node.roll;
  const check = roll.check;
  const k = Math.min(1, duration / 8.2);
  const tickerStart = 1.35 * k;
  const settleRaw = 2.55 * k;
  const bonusStart = 2.7 * k;
  const totalStart = 3.22 * k;
  const totalSettle = 3.75 * k;
  const stampAt = 4.18 * k;
  const raw = roll.rawValue;
  const total = roll.total;
  const hasValue = raw !== null && raw !== undefined;
  const modifier = roll.modifier || 0;
  const hasModifier = modifier !== 0;
  const ticker = tickerState(lt, tickerStart, settleRaw, roll.sides, raw, k);
  const totalP = easeOut(clamp((lt - totalStart) / Math.max(0.2, totalSettle - totalStart)));
  const displayTotal = hasValue && Number.isFinite(total) ? Math.round(lerp(raw, total, totalP)) : null;
  const palette = style === "novel" ? {
    panel: "rgba(6,22,34,.9)",
    line: "rgba(255,234,201,.19)",
    text: "#fff2dc",
    sub: "rgba(255,236,207,.65)",
    muted: "rgba(255,233,203,.42)",
    accent: "#ffbf74",
    result: "#ff806e",
    pass: "#77e3c3",
    fail: "#ff8a7c",
    track: "rgba(255,245,225,.1)",
    paper: false
  } : {
    panel: "#f7ecd6",
    line: "#112d38",
    text: "#142e3a",
    sub: "#4d6266",
    muted: "rgba(20,46,58,.46)",
    accent: "#b17135",
    result: "#d34f47",
    pass: "#1e8177",
    fail: "#c25148",
    track: "rgba(20,47,58,.13)",
    paper: true
  };

  if (style === "novel") {
    ctx.fillStyle = linear(ctx, 0, 0, VIEW_W, 0, [[0, "rgba(4,15,26,.91)"], [0.58, "rgba(4,17,28,.82)"], [1, "rgba(4,17,28,.29)"]]);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = linear(ctx, 0, 0, 0, 160, [[0, "rgba(4,15,26,.48)"], [1, "rgba(4,15,26,0)"]]);
    ctx.fillRect(0, 0, VIEW_W, 160);
    glow(ctx, 1051, 389, 330, "rgba(255,188,111,.14)", "rgba(255,188,111,0)");
    const castAlpha = easeOut(clamp((lt - 0.05) / 0.42));
    drawXiaodeng(ctx, { x: 1133, y: 193, scale: 0.48, expression: "happy", alpha: 0.77 * castAlpha, time: lt });
    drawNiangao(ctx, { x: 1052, y: 647, scale: 0.96, expression: node.expression || "focused", alpha: castAlpha, time: lt });
  } else {
    ctx.fillStyle = "rgba(6,23,33,.62)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // 右侧纸雕立绘框。
    ctx.save();
    ctx.translate(1030, 381);
    ctx.rotate(0.03);
    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#f7ecd7";
    ctx.strokeStyle = "#0b2430";
    ctx.lineWidth = 6;
    roundRect(ctx, -185, -230, 370, 460, 8);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.save();
    roundRect(ctx, -178, -223, 356, 446, 3);
    ctx.clip();
    ctx.fillStyle = linear(ctx, -178, 0, 178, 0, [[0, "#2c7b7c"], [1, "#e8ae78"]]);
    ctx.fillRect(-178, -223, 356, 446);
    ctx.fillStyle = "rgba(255,246,220,.2)";
    for (let iy = 0; iy < 15; iy += 1) {
      for (let ix = 0; ix < 12; ix += 1) {
        const r = 2.8 - iy * 0.13;
        if (r > 0.35) {
          ctx.beginPath();
          ctx.arc(-165 + ix * 30, -205 + iy * 29, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawNiangao(ctx, { x: 0, y: 254, scale: 0.93, expression: node.expression || "focused", time: lt, style: "collage", alpha: 1 });
    ctx.restore();
    ctx.strokeStyle = "#122d38";
    ctx.lineWidth = 4;
    roundRect(ctx, -178, -223, 356, 446, 3);
    ctx.stroke();
    // 顶部纸胶带。
    ctx.fillStyle = "rgba(236,103,89,.88)";
    ctx.fillRect(-48, -249, 96, 28);
    ctx.restore();
  }

  const enter = easeOut(clamp((lt - 0.08) / 0.34));
  const x = 56;
  const y = 54 + (1 - enter) * 18;
  const w = 710;
  const h = 610;
  ctx.save();
  ctx.globalAlpha = enter;
  if (palette.paper) {
    ctx.fillStyle = "rgba(4,18,27,.54)";
    roundRect(ctx, x + 10, y + 11, w, h, 10);
    ctx.fill();
  }
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.32)";
  ctx.shadowBlur = palette.paper ? 0 : 34;
  ctx.shadowOffsetY = palette.paper ? 0 : 16;
  ctx.fillStyle = palette.panel;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = palette.paper ? 5 : 1.5;
  roundRect(ctx, x, y, w, h, palette.paper ? 11 : 26);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  ctx.restore();
  if (palette.paper) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 11);
    ctx.clip();
    ctx.fillStyle = "rgba(220,86,73,.75)";
    ctx.fillRect(x, y, w, 12);
    ctx.restore();
  } else {
    ctx.strokeStyle = "rgba(255,224,177,.17)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x + w - 42, y + 35, 62, 0.1 * Math.PI, 0.74 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w - 42, y + 35, 49, 0.12 * Math.PI, 0.72 * Math.PI);
    ctx.stroke();
  }
  const px = x + 44;
  const innerW = w - 88;
  const eyebrow = `${node.kind === "checkRoll" ? "数值检定" : "数值骰"} · ${roll.notation.toUpperCase()}`;
  label(ctx, eyebrow, px, y + 55, { size: 20, weight: 700, color: palette.accent, tracking: 3 });
  const title = node.text || (node.kind === "checkRoll" ? "这一次，能否达到？" : "原文记录的数值");
  const titleSize = fitFont(ctx, title, innerW, 53, 34, 700, SANS);
  ctx.fillStyle = palette.text;
  font(ctx, titleSize, 700, SANS);
  ctx.textAlign = "left";
  ctx.fillText(title, px - 2, y + 119);
  if (check?.hint) {
    label(ctx, check.hint, px, y + 160, { size: 26, weight: palette.paper ? 600 : 500, color: palette.sub });
  } else if (node.kind === "checkRoll") {
    label(ctx, "按原文记录重演本次检定", px, y + 160, { size: 25, weight: 500, color: palette.sub });
  }
  ctx.fillStyle = palette.paper ? "rgba(20,47,58,.2)" : "rgba(255,232,201,.12)";
  ctx.fillRect(px, y + 185, innerW, 1.5);

  const valueColorRaw = ticker.rolling ? palette.accent : palette.text;
  const rawText = hasValue ? ticker.text : "?";
  const rawSize = 116;
  const rawX = px;
  const rawLabel = "骰面";
  label(ctx, rawLabel, rawX + 3, y + 232, { size: 19, weight: 600, color: palette.muted, tracking: 2.5 });
  label(ctx, rawText, rawX, y + 354, { size: rawSize, weight: 700, family: NUM, color: valueColorRaw, tracking: 1 });
  if (hasModifier) {
    const bonusAlpha = easeOut(clamp((lt - bonusStart) / (0.25 * k)));
    ctx.save();
    ctx.globalAlpha *= bonusAlpha;
    ctx.translate(0, (1 - bonusAlpha) * 11);
    label(ctx, "加值", 307, y + 232, { size: 19, weight: 600, color: palette.muted, tracking: 2.5 });
    const modText = `${modifier > 0 ? "+" : "−"}${Math.abs(modifier)}`;
    label(ctx, modText, 303, y + 342, { size: 61, weight: 700, family: NUM, color: palette.accent });
    ctx.restore();
    const eqAlpha = easeOut(clamp((lt - (bonusStart + 0.1 * k)) / (0.22 * k)));
    ctx.save();
    ctx.globalAlpha *= eqAlpha;
    label(ctx, "=", 482, y + 338, { size: 61, weight: 500, family: NUM, color: palette.muted, align: "center" });
    ctx.restore();
  }
  const totalAlpha = easeOut(clamp((lt - totalStart) / (0.23 * k)));
  ctx.save();
  ctx.globalAlpha *= totalAlpha;
  const totalLabelX = hasModifier ? 526 : 304;
  label(ctx, "最终数值", totalLabelX + 2, y + 232, { size: 19, weight: 600, color: palette.muted, tracking: 2.5 });
  const finalSize = 122;
  label(ctx, displayTotal === null ? "?" : String(displayTotal), totalLabelX, y + 356, {
    size: finalSize,
    weight: 700,
    family: NUM,
    color: palette.result,
    tracking: 1,
    shadow: { color: palette.paper ? "rgba(188,62,56,.15)" : "rgba(255,117,99,.22)", blur: 17, offsetY: 1 }
  });
  ctx.restore();

  // 标尺/计量条。
  const gaugeAlpha = easeOut(clamp((lt - 1.05 * k) / (0.35 * k)));
  const trackX = px;
  const trackY = y + 423;
  const trackW = innerW;
  const trackH = 17;
  const threshold = check?.threshold;
  const scaleMax = Math.max(roll.sides + Math.max(0, modifier), total || roll.sides, threshold || 0) * 1.04;
  let gaugeValue = 0;
  if (hasValue) {
    if (lt < totalStart) {
      gaugeValue = lt < tickerStart ? 0 : lerp(0, ticker.rolling ? ticker.value : raw, clamp((lt - tickerStart) / (0.35 * k)));
    } else {
      gaugeValue = lerp(raw, total, totalP);
    }
  }
  ctx.save();
  ctx.globalAlpha *= gaugeAlpha;
  ctx.fillStyle = palette.track;
  roundRect(ctx, trackX, trackY, trackW, trackH, trackH / 2);
  ctx.fill();
  const fraction = clamp(gaugeValue / scaleMax);
  if (fraction > 0) {
    ctx.save();
    roundRect(ctx, trackX, trackY, trackW, trackH, trackH / 2);
    ctx.clip();
    ctx.fillStyle = palette.paper ? linear(ctx, trackX, 0, trackX + trackW * fraction, 0, [[0, "#c09148"], [1, "#de6451"]]) : linear(ctx, trackX, 0, trackX + trackW * fraction, 0, [[0, "#ffc06d"], [1, "#ff7768"]]);
    ctx.fillRect(trackX, trackY, trackW * fraction, trackH);
    ctx.fillStyle = "rgba(255,248,226,.23)";
    ctx.fillRect(trackX + 4, trackY + 3, Math.max(0, trackW * fraction - 8), 2);
    ctx.restore();
  }
  if (check && Number.isFinite(threshold)) {
    const tx = trackX + trackW * clamp(threshold / scaleMax);
    const crossed = gaugeValue >= threshold;
    ctx.strokeStyle = crossed ? palette.pass : palette.text;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tx, trackY - 9);
    ctx.lineTo(tx, trackY + trackH + 9);
    ctx.stroke();
    ctx.fillStyle = crossed ? palette.pass : palette.text;
    ctx.save();
    ctx.translate(tx, trackY - 21);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.restore();
    label(ctx, `门槛 ${threshold}`, tx, trackY - 32, { size: 20, weight: 600, color: crossed ? palette.pass : palette.text, align: "center", tracking: 0.5 });
  }
  label(ctx, "0", trackX, trackY + 44, { size: 17, weight: 500, family: NUM, color: palette.muted });
  label(ctx, String(Math.round(scaleMax)), trackX + trackW, trackY + 44, { size: 17, weight: 500, family: NUM, color: palette.muted, align: "right" });
  ctx.restore();

  // 判定印章：只有原文给了阈值才计算成功/失败。
  const stampP = easeBack(clamp((lt - stampAt) / (0.36 * k)));
  if (stampP > 0) {
    let pillText;
    let pillColor;
    let iconKind;
    if (check) {
      if (check.passed === true) {
        pillText = "检定成功";
        pillColor = palette.pass;
        iconKind = "check";
      } else if (check.passed === false) {
        pillText = "未达门槛";
        pillColor = palette.fail;
        iconKind = "cross";
      } else {
        pillText = "待人工核对";
        pillColor = palette.accent;
        iconKind = "dot";
      }
    } else {
      pillText = hasValue ? "记录值已揭晓" : "待人工核对";
      pillColor = hasValue ? palette.accent : palette.fail;
      iconKind = hasValue ? "dot" : "cross";
    }
    ctx.save();
    font(ctx, 29, 700, SANS);
    const pillW = Math.max(208, ctx.measureText(pillText).width + 81);
    const pillH = 55;
    const py = y + 476;
    ctx.translate(px + pillW / 2, py + pillH / 2);
    ctx.scale(0.78 + 0.22 * stampP, 0.78 + 0.22 * stampP);
    ctx.fillStyle = palette.paper ? (iconKind === "check" ? "#c8ebdd" : iconKind === "cross" ? "#ffe0d6" : "#f4e2bd") : iconKind === "check" ? "rgba(104,224,191,.13)" : iconKind === "cross" ? "rgba(255,124,111,.13)" : "rgba(255,188,112,.12)";
    ctx.strokeStyle = pillColor;
    ctx.lineWidth = palette.paper ? 2.5 : 1.7;
    roundRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, palette.paper ? 5 : 28);
    ctx.fill();
    ctx.stroke();
    const ix = -pillW / 2 + 32;
    ctx.strokeStyle = pillColor;
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.arc(ix, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    if (iconKind === "check") {
      ctx.moveTo(ix - 6, 0);
      ctx.lineTo(ix - 1, 5);
      ctx.lineTo(ix + 7, -5);
    } else if (iconKind === "cross") {
      ctx.moveTo(ix - 5, -5);
      ctx.lineTo(ix + 5, 5);
      ctx.moveTo(ix + 5, -5);
      ctx.lineTo(ix - 5, 5);
    } else {
      ctx.arc(ix, 0, 1.6, 0, Math.PI * 2);
    }
    ctx.stroke();
    label(ctx, pillText, ix + 27, 1, { size: 29, weight: 700, color: palette.paper && iconKind === "check" ? "#195e5b" : pillColor, baseline: "middle" });
    ctx.restore();
    if (check && check.passed !== null && check.passed !== undefined && Number.isFinite(total)) {
      ctx.save();
      ctx.globalAlpha *= clamp((lt - stampAt - 0.08 * k) / (0.3 * k));
      label(ctx, `${total} ${check.phrase} ${check.threshold}`, px + pillW + 24, py + 37, { size: 27, weight: palette.paper ? 700 : 500, color: palette.text });
      ctx.restore();
    }
  }
  label(ctx, "原文记录 · 动画只重演，不重新计算概率", px, y + h - 20, { size: 18, weight: 500, color: palette.muted, tracking: 0.6 });
  ctx.restore();
}

function drawNode(ctx, project, node, lt, shot, style, images = null) {
  const duration = shot.duration;
  if (node.kind === "aside") drawAside(ctx, project, node, lt, duration);
  else if (node.kind === "narrative") drawNarrative(ctx, project, node, lt, duration, style);
  else if (node.kind === "dialogue") drawDialogue(ctx, project, node, lt, duration, style);
  else if (node.kind === "choiceRoll") drawChoice(ctx, project, node, lt, duration, style);
  else if (node.kind === "checkRoll" || node.kind === "valueRoll") drawCheck(ctx, project, node, lt, duration, style);
  else if (node.kind === "image") {
    const img = images?.get ? images.get(node.assetId) : images?.[node.assetId];
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) drawImageFrame(ctx, project, node, lt, duration, img, style);
    else drawImagePlaceholder(ctx, project, node, lt, duration);
  }
  else drawEmpty(ctx);
}

/** 供测试与界面显示使用：每个镜头的类型中文名。 */
export function kindLabel(node) {
  return KIND_LABELS[node.kind] || "镜头";
}
