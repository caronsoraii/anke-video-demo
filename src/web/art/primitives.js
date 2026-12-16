export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SANS = '"Noto Sans SC", "Microsoft YaHei", "DengXian", sans-serif';
export const DISPLAY = '"STKaiti", "KaiTi", "FangSong", serif';
export const NUM = '"Bahnschrift", "Microsoft YaHei", sans-serif';

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mapRange = (v, from0, from1, to0 = 0, to1 = 1) => lerp(to0, to1, clamp((v - from0) / (from1 - from0 || 1)));
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeBack = (t) => {
  const x = clamp(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
export const seeded = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

export function roundRect(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function linear(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export function radial(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export function glow(ctx, x, y, radius, inner, outer = "rgba(0,0,0,0)") {
  ctx.save();
  ctx.fillStyle = radial(ctx, x, y, 0, radius, [[0, inner], [1, outer]]);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function font(ctx, size, weight = 400, family = SANS, style = "normal") {
  ctx.font = `${style} ${weight} ${size}px ${family}`;
}

export function label(ctx, text, x, y, options = {}) {
  const {
    size = 24,
    weight = 400,
    family = SANS,
    color = "#f7ecd7",
    align = "left",
    baseline = "alphabetic",
    alpha = 1,
    tracking = 0,
    shadow = null
  } = options;
  ctx.save();
  ctx.globalAlpha *= alpha;
  font(ctx, size, weight, family);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  if (tracking) ctx.letterSpacing = `${tracking}px`;
  if (shadow) {
    ctx.shadowColor = shadow.color || "rgba(0,0,0,.55)";
    ctx.shadowBlur = shadow.blur ?? 12;
    ctx.shadowOffsetY = shadow.offsetY ?? 4;
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function wrapLines(ctx, text, maxWidth) {
  const output = [];
  for (const paragraph of String(text ?? "").split("\n")) {
    let line = "";
    for (const ch of Array.from(paragraph)) {
      const test = line + ch;
      if (line && ctx.measureText(test).width > maxWidth) {
        // 避免把句读挤到下一行开头。
        if (/^[，。！？；：、」』）】…—,.!?;:]$/u.test(ch)) {
          output.push(test);
          line = "";
        } else {
          output.push(line);
          line = ch;
        }
      } else {
        line = test;
      }
    }
    if (line || output.length === 0) output.push(line);
  }
  return output;
}

export function wrapped(ctx, text, x, y, maxWidth, lineHeight, options = {}) {
  const { maxChars = Infinity, align = "left" } = options;
  ctx.save();
  font(ctx, options.size ?? 34, options.weight ?? 500, options.family ?? SANS);
  const lines = wrapLines(ctx, text, maxWidth);
  let used = 0;
  let cursorY = y;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = options.color || "#fff2db";
  if (options.shadow) {
    ctx.shadowColor = options.shadow.color || "rgba(0,0,0,.55)";
    ctx.shadowBlur = options.shadow.blur ?? 10;
    ctx.shadowOffsetY = options.shadow.offsetY ?? 3;
  }
  ctx.globalAlpha *= options.alpha ?? 1;
  for (const line of lines) {
    const chars = Array.from(line);
    const shown = chars.slice(0, Math.max(0, maxChars - used));
    ctx.fillText(shown.join(""), x, cursorY);
    used += chars.length;
    cursorY += lineHeight;
    if (used >= maxChars) break;
  }
  ctx.restore();
  return lines;
}

export function rule(ctx, x, y, w, color = "rgba(255,240,215,.24)", thickness = 1) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, thickness);
  ctx.restore();
}

export function grain(ctx, strength = 0.035, seed = 1) {
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  for (let i = 0; i < 90; i += 1) {
    const x = seeded(seed + i) * VIEW_W;
    const y = seeded(seed + i + 73) * VIEW_H;
    const r = 30 + seeded(seed + i + 29) * 110;
    ctx.fillStyle = i % 2 ? `rgba(255,243,220,${strength})` : `rgba(3,15,25,${strength * 1.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, seeded(i + 3) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
