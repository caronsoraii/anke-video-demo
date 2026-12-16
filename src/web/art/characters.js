import { clamp, easeInOut, font, glow, linear, radial, roundRect, SANS } from "./primitives.js";

/**
 * 两位演示角色均为本工具原创的矢量剪纸形象，不依赖外部图片。
 * 0,0 是角色底部中心；向上为负 y。
 */
export function drawNiangao(ctx, options = {}) {
  const { x = 960, y = 646, scale = 1, expression = "neutral", alpha = 1, time = 0, style = "novel", prop = true } = options;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y + Math.sin(time * 1.6) * 1.7);
  ctx.scale(scale, scale);
  if (style === "collage") ctx.filter = "grayscale(.22) sepia(.13) contrast(1.1)";
  const ink = "#2d252a";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // 尾巴从制服后探出，轻轻摆动。
  ctx.save();
  ctx.translate(-86, -82);
  ctx.rotate(Math.sin(time * 1.8) * 0.045);
  ctx.strokeStyle = "#d9853f";
  ctx.lineWidth = 48;
  ctx.beginPath();
  ctx.moveTo(-8, 22);
  ctx.bezierCurveTo(-100, 5, -146, -48, -126, -109);
  ctx.stroke();
  ctx.strokeStyle = "#ffe0ad";
  ctx.lineWidth = 45;
  ctx.beginPath();
  ctx.moveTo(-132, -65);
  ctx.bezierCurveTo(-144, -80, -139, -99, -126, -109);
  ctx.stroke();
  ctx.restore();

  // 邮差制服躯干。
  ctx.fillStyle = linear(ctx, -125, -250, 120, -20, [[0, "#28556b"], [0.6, "#1d4053"], [1, "#143141"]]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-96, -212);
  ctx.bezierCurveTo(-122, -175, -144, -110, -139, -18);
  ctx.lineTo(-133, 12);
  ctx.lineTo(133, 12);
  ctx.bezierCurveTo(145, -66, 128, -176, 96, -212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 制服背带与铜扣。
  ctx.strokeStyle = "#cf974e";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-45, -205);
  ctx.lineTo(84, -73);
  ctx.stroke();
  ctx.fillStyle = "#ffcf7d";
  ctx.strokeStyle = "#744f30";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-38, -132, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-38, -85, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 外套翻领与衬衣。
  ctx.fillStyle = "#f5ecd8";
  ctx.beginPath();
  ctx.moveTo(-55, -210);
  ctx.lineTo(2, -159);
  ctx.lineTo(58, -210);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#ef8a58";
  ctx.beginPath();
  ctx.moveTo(-10, -208);
  ctx.lineTo(5, -177);
  ctx.lineTo(20, -208);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, -177);
  ctx.lineTo(5, -140);
  ctx.lineTo(-8, -154);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#244b5e";
  ctx.beginPath();
  ctx.moveTo(-66, -218);
  ctx.lineTo(-9, -165);
  ctx.lineTo(-63, -151);
  ctx.lineTo(-106, -212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(68, -218);
  ctx.lineTo(13, -165);
  ctx.lineTo(63, -151);
  ctx.lineTo(106, -212);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 橘猫的前爪。
  ctx.fillStyle = "#efa252";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(-89, -115, 40, 66, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(92, -107, 39, 67, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(125,72,42,.45)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-104, -71);
  ctx.lineTo(-84, -68);
  ctx.moveTo(-109, -57);
  ctx.lineTo(-88, -56);
  ctx.moveTo(83, -66);
  ctx.lineTo(103, -71);
  ctx.moveTo(84, -55);
  ctx.lineTo(105, -58);
  ctx.stroke();

  // 信封是年糕今晚要送的那一封。
  if (prop) {
    ctx.save();
    ctx.translate(12, -137);
    ctx.rotate(-0.09 + Math.sin(time * 1.4) * 0.012);
    ctx.shadowColor = "rgba(0,0,0,.35)";
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = "#fff0cd";
    ctx.strokeStyle = "#704a39";
    ctx.lineWidth = 4;
    roundRect(ctx, -76, -51, 152, 98, 8);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-72, -46);
    ctx.lineTo(0, 8);
    ctx.lineTo(72, -46);
    ctx.strokeStyle = "#c79b74";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#e25d52";
    ctx.strokeStyle = "#8f3c3d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 9, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    font(ctx, 18, 700, SANS);
    ctx.fillStyle = "#fff0d7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("明", 0, 11);
    ctx.restore();
  }

  // 猫耳在头部后面。
  const drawEar = (dir) => {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = "#e89749";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(38, -382);
    ctx.quadraticCurveTo(74, -430, 105, -460);
    ctx.quadraticCurveTo(132, -425, 124, -370);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f8b7a3";
    ctx.beginPath();
    ctx.moveTo(70, -399);
    ctx.quadraticCurveTo(92, -427, 104, -437);
    ctx.quadraticCurveTo(114, -409, 108, -388);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawEar(-1);
  drawEar(1);

  // 圆润的头部与脸颊。
  ctx.fillStyle = radial(ctx, -38, -340, 10, 165, [[0, "#ffc471"], [0.56, "#f4a451"], [1, "#dc843f"]]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-121, -305);
  ctx.bezierCurveTo(-148, -280, -128, -221, -73, -191);
  ctx.bezierCurveTo(-48, -176, -16, -174, 0, -177);
  ctx.bezierCurveTo(21, -174, 48, -177, 76, -193);
  ctx.bezierCurveTo(129, -220, 147, -280, 120, -307);
  ctx.bezierCurveTo(133, -382, 71, -407, 0, -404);
  ctx.bezierCurveTo(-72, -407, -135, -380, -121, -305);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 额头虎斑。
  ctx.strokeStyle = "#bf6d36";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  for (const dx of [-34, 0, 34]) {
    ctx.beginPath();
    ctx.moveTo(dx, -390 - Math.abs(dx) * 0.1);
    ctx.lineTo(dx * 0.9, -361 + Math.abs(dx) * 0.12);
    ctx.stroke();
  }
  // 脸颊两侧的条纹。
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k += 1) {
      ctx.beginPath();
      ctx.moveTo(side * 115, -295 + k * 26);
      ctx.quadraticCurveTo(side * 97, -290 + k * 26, side * 86, -279 + k * 26);
      ctx.stroke();
    }
  }

  // 奶油色口鼻。
  ctx.fillStyle = "#fff1d6";
  ctx.beginPath();
  ctx.ellipse(0, -261, 80, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe6c2";
  ctx.beginPath();
  ctx.ellipse(-45, -279, 29, 18, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(45, -279, 29, 18, 0.22, 0, Math.PI * 2);
  ctx.fill();

  const eyes = (cx, cy, side) => {
    if (expression === "happy") {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 26, cx + 26, cy + 4);
      ctx.stroke();
    } else if (expression === "surprised") {
      ctx.fillStyle = "#fffbea";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 3, 25, 29, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#26353a";
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fffbea";
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 5, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === "focused") {
      ctx.fillStyle = "#24353b";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 21, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff6df";
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 3, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 27, cy - 23 - side * 6);
      ctx.lineTo(cx + 25, cy - 16 + side * 6);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#24353b";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff6df";
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 6, cy + 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  eyes(-53, -320, -1);
  eyes(53, -320, 1);

  // 鼻子与胡须。
  ctx.fillStyle = "#9c5751";
  ctx.beginPath();
  ctx.moveTo(-10, -284);
  ctx.quadraticCurveTo(0, -290, 10, -284);
  ctx.quadraticCurveTo(8, -276, 0, -272);
  ctx.quadraticCurveTo(-8, -276, -10, -284);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(0, -272);
  ctx.quadraticCurveTo(-5, -258, -19, -260);
  ctx.moveTo(0, -272);
  ctx.quadraticCurveTo(5, -258, 19, -260);
  ctx.stroke();
  if (expression === "surprised") {
    ctx.fillStyle = "#8e4f4c";
    ctx.beginPath();
    ctx.ellipse(0, -245, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#72544b";
  ctx.lineWidth = 3;
  ctx.globalAlpha *= 0.72;
  for (const side of [-1, 1]) {
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(side * 70, -277 + k * 8);
      ctx.quadraticCurveTo(side * 122, -283 + k * 19, side * 159, -289 + k * 25);
      ctx.stroke();
    }
  }
  ctx.globalAlpha /= 0.72;

  // 深青色邮差帽。
  ctx.fillStyle = "#15364a";
  ctx.strokeStyle = "#182d39";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-109, -391);
  ctx.bezierCurveTo(-104, -433, -65, -455, 0, -453);
  ctx.bezierCurveTo(70, -452, 108, -427, 111, -390);
  ctx.quadraticCurveTo(0, -369, -109, -391);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = linear(ctx, 0, -425, 0, -373, [[0, "#234f64"], [1, "#102a3c"]]);
  ctx.beginPath();
  ctx.ellipse(3, -391, 139, 27, -0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#e4ac5d";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-93, -407);
  ctx.quadraticCurveTo(0, -394, 93, -405);
  ctx.stroke();
  ctx.fillStyle = "#ffd283";
  ctx.strokeStyle = "#86562f";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -410, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#82552f";
  font(ctx, 22, 800, SANS);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("邮", 0, -408);

  ctx.restore();
}

export function drawXiaodeng(ctx, options = {}) {
  const { x = 294, y = 410, scale = 1, expression = "neutral", alpha = 1, time = 0, style = "novel" } = options;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y + Math.sin(time * 1.8 + 0.7) * 7);
  ctx.rotate(Math.sin(time * 1.3) * 0.025);
  ctx.scale(scale, scale);
  if (style === "collage") ctx.filter = "grayscale(.25) sepia(.12) contrast(1.08)";

  // 暖光与透明小翼。
  glow(ctx, 0, 0, 235, "rgba(255,184,91,.34)", "rgba(255,184,91,0)");
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = "rgba(255,224,158,.18)";
    ctx.beginPath();
    ctx.moveTo(48, -22);
    ctx.bezierCurveTo(115, -100, 184, -90, 161, -12);
    ctx.bezierCurveTo(139, 34, 92, 19, 51, 17);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,226,165,.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 提绳与小挂环。
  ctx.strokeStyle = "#6c3b2d";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, -144, 24, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.fillStyle = "#8d532f";
  roundRect(ctx, -52, -135, 104, 22, 7);
  ctx.fill();
  ctx.fillStyle = "#b67343";
  roundRect(ctx, -48, -133, 96, 7, 3);
  ctx.fill();
  ctx.fillStyle = "#724127";
  roundRect(ctx, -44, 82, 88, 19, 6);
  ctx.fill();

  // 纸灯的主体。
  ctx.save();
  ctx.shadowColor = "rgba(255,179,79,.55)";
  ctx.shadowBlur = 30;
  ctx.fillStyle = linear(ctx, -68, 0, 72, 0, [[0, "#ef9d4e"], [0.22, "#ffd58e"], [0.5, "#fff1bf"], [0.78, "#ffd486"], [1, "#e99a4f"]]);
  ctx.strokeStyle = "#8f532e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-48, -117);
  ctx.bezierCurveTo(-93, -76, -93, 49, -45, 88);
  ctx.quadraticCurveTo(0, 103, 45, 88);
  ctx.bezierCurveTo(93, 49, 93, -76, 48, -117);
  ctx.quadraticCurveTo(0, -128, -48, -117);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  ctx.restore();

  // 灯骨纹理。
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-48, -117);
  ctx.bezierCurveTo(-93, -76, -93, 49, -45, 88);
  ctx.quadraticCurveTo(0, 103, 45, 88);
  ctx.bezierCurveTo(93, 49, 93, -76, 48, -117);
  ctx.quadraticCurveTo(0, -128, -48, -117);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = "rgba(174,93,42,.34)";
  ctx.lineWidth = 2.5;
  for (const rx of [-49, 0, 49]) {
    ctx.beginPath();
    ctx.ellipse(0, -17, Math.abs(rx) || 3, 104, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const yy of [-79, -39, 2, 43]) {
    ctx.beginPath();
    ctx.ellipse(0, yy, 82, 10, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();

  // 表情。
  const dark = "#593a31";
  if (expression === "happy") {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 5.5;
    for (const dx of [-25, 25]) {
      ctx.beginPath();
      ctx.moveTo(dx - 10, -12);
      ctx.quadraticCurveTo(dx, -24, dx + 10, -12);
      ctx.stroke();
    }
  } else if (expression === "surprised") {
    ctx.fillStyle = dark;
    for (const dx of [-25, 25]) {
      ctx.beginPath();
      ctx.arc(dx, -17, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 14, 7, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8f5347";
    ctx.fill();
  } else {
    ctx.fillStyle = dark;
    for (const dx of [-25, 25]) {
      ctx.beginPath();
      ctx.ellipse(dx, -16, 6.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (expression === "surprised") {
    ctx.arc(0, 14, 7, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-11, 6);
    ctx.quadraticCurveTo(0, 19, 11, 6);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(232,105,82,.3)";
  for (const dx of [-43, 43]) {
    ctx.beginPath();
    ctx.ellipse(dx, 4, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 流苏。
  ctx.strokeStyle = "#c88436";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 101);
  ctx.lineTo(0, 128 + Math.sin(time * 2) * 3);
  ctx.stroke();
  ctx.fillStyle = "#d75f4d";
  ctx.beginPath();
  ctx.moveTo(-8, 123);
  ctx.lineTo(8, 123);
  ctx.lineTo(14, 162);
  ctx.lineTo(2, 156);
  ctx.lineTo(-4, 168);
  ctx.lineTo(-13, 158);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 给漫画拼贴风格的立绘加一个纸雕镜头框。 */
export function portraitFrame(ctx, x, y, w, h, title, accent = "#ff6b5b", tilt = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(tilt);
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#f7ecd8";
  ctx.strokeStyle = "#0d222c";
  ctx.lineWidth = 8;
  roundRect(ctx, -w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 16);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  ctx.save();
  roundRect(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.clip();
  ctx.fillStyle = linear(ctx, 0, -h / 2, 0, h / 2, [[0, "#ffc777"], [1, "#e3874c"]]);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  // 半调网点与放射线。
  ctx.fillStyle = "rgba(255,246,222,.26)";
  for (let iy = 0; iy < 16; iy += 1) {
    for (let ix = 0; ix < 11; ix += 1) {
      const r = 2.3 - iy * 0.08;
      if (r > 0.4) {
        ctx.beginPath();
        ctx.arc(-w / 2 + 24 + ix * 30, -h / 2 + 24 + iy * 27, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = "rgba(255,245,219,.21)";
  ctx.lineWidth = 9;
  for (let i = 0; i < 10; i += 1) {
    ctx.save();
    ctx.translate(w * 0.3, 0);
    ctx.rotate(-0.9 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 1.4, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  // 小纸签。
  ctx.fillStyle = accent;
  ctx.strokeStyle = "#10242d";
  ctx.lineWidth = 4;
  roundRect(ctx, -w / 2 + 15, h / 2 - 48, 124, 34, 5);
  ctx.fill();
  ctx.stroke();
  font(ctx, 21, 700, SANS);
  ctx.fillStyle = "#fff4df";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, -w / 2 + 77, h / 2 - 30);
  ctx.restore();
}
