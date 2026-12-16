import {
  DISPLAY,
  SANS,
  VIEW_H,
  VIEW_W,
  clamp,
  font,
  glow,
  label,
  linear,
  radial,
  roundRect,
  seeded
} from "./primitives.js";

/** 四幅原创矢量场景。它们替代 M0 尚未接入的用户素材库。 */

function stars(ctx, count, maxY, t, color = "rgba(255,234,184,.6)") {
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const x = seeded(i + 11) * VIEW_W;
    const y = seeded(i + 37) * maxY;
    const a = 0.25 + seeded(i + 5) * 0.6;
    const twinkle = 0.65 + 0.35 * Math.sin(t * (0.7 + seeded(i) * 1.3) + i);
    ctx.globalAlpha = a * twinkle;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + seeded(i + 2) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function rain(ctx, t, count, alpha = 0.2) {
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < count; i += 1) {
    const sp = 620 + seeded(i + 51) * 480;
    const yy = (seeded(i + 19) * 760 + t * sp) % 780 - 30;
    const xx = (seeded(i + 83) * 1380 - t * sp * 0.16 + 140) % 1380 - 40;
    const len = 12 + seeded(i + 7) * 23;
    ctx.strokeStyle = `rgba(185,226,232,${(0.07 + seeded(i + 23) * alpha) * (i % 5 === 0 ? 1.2 : 0.8)})`;
    ctx.lineWidth = 0.8 + seeded(i + 63) * 1.15;
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.lineTo(xx - len * 0.26, yy + len);
    ctx.stroke();
  }
  ctx.restore();
}

function silhouettes(ctx, baseY = 338) {
  ctx.save();
  ctx.fillStyle = "#0a2638";
  ctx.beginPath();
  ctx.moveTo(0, baseY + 12);
  for (let i = 0; i <= 34; i += 1) {
    const x = i * 40;
    const h = 16 + seeded(i + 91) * (i < 12 ? 38 : i > 24 ? 62 : 24);
    ctx.lineTo(x, baseY - h);
    if (i % 4 === 1) {
      ctx.lineTo(x + 6, baseY - h);
      ctx.lineTo(x + 9, baseY - h - 19);
      ctx.lineTo(x + 3, baseY - h - 19);
    }
    ctx.lineTo(x + 38, baseY - h);
  }
  ctx.lineTo(1280, baseY + 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function rainPier(ctx, t) {
  ctx.save();
  ctx.fillStyle = linear(ctx, 0, 0, 0, 430, [[0, "#061524"], [0.42, "#0b2438"], [0.78, "#123d4e"], [1, "#195363"]]);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  stars(ctx, 38, 235, t, "rgba(235,232,204,.55)");
  glow(ctx, 1020, 128, 225, "rgba(255,227,174,.24)", "rgba(255,227,174,0)");
  ctx.fillStyle = "#ffe8b6";
  ctx.beginPath();
  ctx.arc(1020, 128, 43, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(11,36,56,.55)";
  ctx.beginPath();
  ctx.ellipse(1041, 119, 39, 21, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // 缓慢漂移的雨云。
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 167 + t * (4 + seeded(i) * 3)) % 1450) - 80;
    const y = 62 + seeded(i + 30) * 170;
    ctx.fillStyle = i % 2 ? "rgba(15,41,60,.38)" : "rgba(34,77,93,.22)";
    ctx.beginPath();
    ctx.ellipse(x, y, 140 + seeded(i + 9) * 95, 20 + seeded(i + 13) * 24, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }

  silhouettes(ctx, 337);
  // 远处灯塔。
  ctx.fillStyle = "#0b2333";
  ctx.beginPath();
  ctx.moveTo(124, 326);
  ctx.lineTo(136, 212);
  ctx.lineTo(154, 212);
  ctx.lineTo(171, 326);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#102e3d";
  roundRect(ctx, 132, 200, 27, 17, 3);
  ctx.fill();
  ctx.fillStyle = "#ffd587";
  ctx.fillRect(140, 203, 10, 8);
  glow(ctx, 146, 207, 58, "rgba(255,207,122,.22)");

  // 海面。
  ctx.fillStyle = linear(ctx, 0, 334, 0, 720, [[0, "#154354"], [0.5, "#0c3042"], [1, "#061e2d"]]);
  ctx.fillRect(0, 334, VIEW_W, 390);
  ctx.strokeStyle = "rgba(153,212,208,.16)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 18; i += 1) {
    const y = 360 + i * 16 + seeded(i) * 8;
    const x = (seeded(i + 66) * 1280 + Math.sin(t * 0.35 + i) * 18) % 1280;
    const w = 20 + seeded(i + 30) * 72;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 3, x + w, y);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i += 1) {
    const y = 348 + i * 12;
    const w = 42 + Math.sin(t * 1.2 + i * 1.8) * 9 + seeded(i) * 30;
    ctx.fillStyle = `rgba(255,220,157,${0.12 - i * 0.004})`;
    roundRect(ctx, 1020 - w / 2 + Math.sin(i * 1.7 + t) * 11, y, w, 3, 2);
    ctx.fill();
  }

  // 码头木栈桥。
  ctx.fillStyle = linear(ctx, 0, 535, 0, 720, [[0, "#403334"], [0.45, "#292a31"], [1, "#141d27"]]);
  ctx.beginPath();
  ctx.moveTo(0, 590);
  ctx.lineTo(690, 520);
  ctx.lineTo(1280, 556);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(8,19,28,.55)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    const y = 614 + i * 26;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y - 25 + i * 8);
    ctx.stroke();
  }
  for (let i = 0; i < 13; i += 1) {
    const x = i * 112 - 40;
    ctx.beginPath();
    ctx.moveTo(x, 590 - i * 6);
    ctx.lineTo(x + (x - 640) * 0.11, 720);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,190,109,.1)";
  ctx.beginPath();
  ctx.moveTo(775, 575);
  ctx.lineTo(1140, 592);
  ctx.lineTo(1280, 662);
  ctx.lineTo(730, 630);
  ctx.closePath();
  ctx.fill();

  // 旧邮局：斜屋顶、暖窗、门前灯笼。
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = linear(ctx, 760, 280, 1120, 560, [[0, "#1c5360"], [0.5, "#123e4d"], [1, "#0b2a3a"]]);
  roundRect(ctx, 774, 277, 382, 310, 10);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = "rgba(5,26,37,.6)";
  ctx.lineWidth = 2;
  for (let y = 310; y < 575; y += 29) {
    ctx.beginPath();
    ctx.moveTo(779, y);
    ctx.lineTo(1151, y);
    ctx.stroke();
  }
  for (let x = 795; x < 1150; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 286);
    ctx.lineTo(x, 580);
    ctx.stroke();
  }
  ctx.restore();

  // 屋顶。
  ctx.fillStyle = "#3d2d3a";
  ctx.beginPath();
  ctx.moveTo(684, 290);
  ctx.quadraticCurveTo(784, 245, 907, 168);
  ctx.quadraticCurveTo(955, 143, 1004, 169);
  ctx.quadraticCurveTo(1110, 232, 1246, 284);
  ctx.lineTo(1212, 315);
  ctx.lineTo(716, 315);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = linear(ctx, 0, 155, 0, 312, [[0, "#7f4a4b"], [0.4, "#593346"], [1, "#33273b"]]);
  ctx.beginPath();
  ctx.moveTo(715, 288);
  ctx.quadraticCurveTo(829, 227, 951, 161);
  ctx.lineTo(985, 161);
  ctx.quadraticCurveTo(1101, 225, 1221, 285);
  ctx.lineTo(1193, 300);
  ctx.lineTo(741, 300);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,174,144,.13)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(793 + i * 24, 275 - i * 19);
    ctx.quadraticCurveTo(950, 190, 1090 + i * 12, 263 - i * 14);
    ctx.stroke();
  }

  // 屋檐灯串。
  ctx.save();
  ctx.strokeStyle = "rgba(15,26,35,.9)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(692, 299);
  ctx.quadraticCurveTo(933, 352, 1228, 295);
  ctx.stroke();
  for (let i = 0; i < 11; i += 1) {
    const u = i / 10;
    const x = (1 - u) * (1 - u) * 692 + 2 * (1 - u) * u * 933 + u * u * 1228;
    const y = (1 - u) * (1 - u) * 299 + 2 * (1 - u) * u * 352 + u * u * 295;
    const sway = Math.sin(t * 1.5 + i) * 1.3;
    glow(ctx, x, y + 13 + sway, 26, i % 3 === 0 ? "rgba(255,170,111,.34)" : "rgba(255,219,147,.36)");
    ctx.fillStyle = i % 3 === 0 ? "#ffaf83" : "#ffe1a0";
    ctx.beginPath();
    ctx.arc(x, y + 11 + sway, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 暖窗与窗格。
  const windowRect = (x, y, w, h) => {
    ctx.save();
    glow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 1.1, "rgba(255,196,112,.23)");
    ctx.fillStyle = linear(ctx, 0, y, 0, y + h, [[0, "#ffe4a4"], [1, "#ee9d57"]]);
    ctx.shadowColor = "rgba(255,186,100,.65)";
    ctx.shadowBlur = 25;
    roundRect(ctx, x, y, w, h, 7);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#193342";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
    // 窗内的信纸剪影。
    ctx.fillStyle = "rgba(123,71,49,.6)";
    roundRect(ctx, x + w * 0.56, y + h * 0.6, w * 0.28, h * 0.18, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(255,249,222,.55)";
    roundRect(ctx, x + w * 0.59, y + h * 0.58, w * 0.22, h * 0.13, 2);
    ctx.fill();
    ctx.restore();
  };
  windowRect(801, 348, 112, 132);
  windowRect(1055, 350, 72, 130);

  // 招牌与门。
  ctx.fillStyle = "#0f2835";
  ctx.strokeStyle = "#c39559";
  ctx.lineWidth = 3;
  roundRect(ctx, 915, 301, 116, 37, 5);
  ctx.fill();
  ctx.stroke();
  label(ctx, "雾港邮政", 973, 327, { size: 22, weight: 700, color: "#ffd897", align: "center", tracking: 2 });
  ctx.fillStyle = "#102e3d";
  ctx.strokeStyle = "#8b6a4e";
  ctx.lineWidth = 5;
  roundRect(ctx, 940, 390, 87, 194, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1b4654";
  roundRect(ctx, 949, 403, 69, 76, 4);
  ctx.fill();
  ctx.fillStyle = "#f4c576";
  ctx.beginPath();
  ctx.arc(1011, 502, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(251,231,183,.74)";
  roundRect(ctx, 953, 501, 42, 34, 3);
  ctx.fill();
  label(ctx, "营业中", 974, 524, { size: 14, color: "#3c3940", align: "center", weight: 600 });

  // 红邮筒。
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.38)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#9f4640";
  roundRect(ctx, 1190, 422, 57, 155, 10);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#c86250";
  ctx.beginPath();
  ctx.arc(1218, 423, 28.5, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#432b33";
  roundRect(ctx, 1202, 447, 33, 8, 3);
  ctx.fill();
  label(ctx, "信", 1218, 514, { size: 24, weight: 800, color: "#ffe1a0", align: "center", family: DISPLAY });

  // 挂在门前的小灯笼。
  glow(ctx, 766, 326, 86, "rgba(255,184,101,.3)");
  ctx.fillStyle = "#eab261";
  roundRect(ctx, 755, 316, 22, 29, 6);
  ctx.fill();
  ctx.fillStyle = "#834f31";
  ctx.fillRect(753, 316, 26, 4);
  ctx.fillRect(755, 342, 22, 4);

  rain(ctx, t, 105, 0.25);
  ctx.restore();
}

function postOffice(ctx, t) {
  ctx.save();
  ctx.fillStyle = linear(ctx, 0, 0, 0, 720, [[0, "#16454b"], [0.52, "#0e313e"], [1, "#0a202d"]]);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // 墙面暗纹与腰线。
  ctx.save();
  ctx.strokeStyle = "rgba(222,192,138,.055)";
  ctx.lineWidth = 1.5;
  for (let x = -120; x < 1400; x += 118) {
    for (let y = -20; y < 460; y += 118) {
      ctx.beginPath();
      ctx.arc(x + ((y / 118) % 2) * 59, y, 45, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = linear(ctx, 0, 454, 0, 720, [[0, "#39343d"], [1, "#1a1c29"]]);
  ctx.fillRect(0, 454, VIEW_W, 266);
  ctx.fillStyle = "#75554c";
  ctx.fillRect(0, 449, VIEW_W, 6);
  ctx.fillStyle = "rgba(188,140,100,.26)";
  ctx.fillRect(0, 455, VIEW_W, 3);
  ctx.strokeStyle = "rgba(9,21,29,.46)";
  ctx.lineWidth = 3;
  for (let x = 0; x < VIEW_W; x += 88) {
    ctx.beginPath();
    ctx.moveTo(x, 459);
    ctx.lineTo(x, 640);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(194,147,108,.12)";
  ctx.beginPath();
  for (let x = 8; x < VIEW_W; x += 88) {
    ctx.moveTo(x, 459);
    ctx.lineTo(x, 640);
  }
  ctx.stroke();

  // 左侧夜景雨窗。
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = "#5f4341";
  roundRect(ctx, 53, 106, 244, 289, 12);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = linear(ctx, 0, 121, 0, 376, [[0, "#071b34"], [0.6, "#0d374f"], [1, "#185569"]]);
  roundRect(ctx, 70, 122, 210, 251, 8);
  ctx.fill();
  ctx.save();
  roundRect(ctx, 70, 122, 210, 251, 8);
  ctx.clip();
  glow(ctx, 252, 164, 100, "rgba(255,225,162,.2)");
  ctx.fillStyle = "#ffe9b4";
  ctx.beginPath();
  ctx.arc(250, 163, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(192,224,230,.3)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 17; i += 1) {
    const x = 72 + seeded(i + 80) * 210;
    const y = ((seeded(i + 6) * 270 + t * (80 + seeded(i) * 100)) % 270) + 122;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 16);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(6,26,43,.52)";
  ctx.beginPath();
  ctx.moveTo(70, 373);
  ctx.lineTo(70, 330);
  ctx.lineTo(112, 326);
  ctx.lineTo(124, 347);
  ctx.lineTo(154, 337);
  ctx.lineTo(172, 359);
  ctx.lineTo(220, 348);
  ctx.lineTo(258, 366);
  ctx.lineTo(281, 348);
  ctx.lineTo(280, 378);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#5e4040";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(176, 122);
  ctx.lineTo(176, 373);
  ctx.moveTo(70, 240);
  ctx.lineTo(280, 240);
  ctx.stroke();
  ctx.strokeStyle = "#d5a280";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(174, 122);
  ctx.lineTo(174, 373);
  ctx.stroke();
  ctx.fillStyle = "#6a4846";
  roundRect(ctx, 48, 386, 256, 14, 5);
  ctx.fill();
  // 窗帘。
  ctx.fillStyle = "#9c5b52";
  ctx.beginPath();
  ctx.moveTo(67, 121);
  ctx.quadraticCurveTo(89, 195, 76, 280);
  ctx.quadraticCurveTo(90, 258, 101, 221);
  ctx.lineTo(99, 122);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c0846d";
  ctx.beginPath();
  ctx.moveTo(282, 121);
  ctx.quadraticCurveTo(256, 200, 271, 277);
  ctx.quadraticCurveTo(252, 249, 243, 205);
  ctx.lineTo(245, 122);
  ctx.closePath();
  ctx.fill();

  // 右侧包裹架。
  ctx.save();
  ctx.fillStyle = "#4d333a";
  roundRect(ctx, 944, 112, 306, 391, 9);
  ctx.fill();
  ctx.fillStyle = "#241e2a";
  roundRect(ctx, 959, 129, 277, 356, 4);
  ctx.fill();
  ctx.shadowColor = "rgba(0,0,0,.3)";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 4;
  const shelfTones = ["#d79b5d", "#9b5148", "#41747a", "#e1ba7b", "#834b62", "#c57c54"];
  for (let row = 0; row < 4; row += 1) {
    const baseY = 207 + row * 82;
    ctx.fillStyle = "#68444a";
    roundRect(ctx, 957, baseY, 281, 9, 3);
    ctx.fill();
    let x = 970;
    let i = 0;
    while (x < 1215 && i < 12) {
      const w = 22 + seeded(row * 17 + i) * 24;
      const h = 35 + seeded(row * 31 + i + 4) * 25;
      if (x + w > 1224) break;
      ctx.fillStyle = shelfTones[(row * 3 + i) % shelfTones.length];
      roundRect(ctx, x, baseY - h, w, h, 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,234,185,.24)";
      ctx.fillRect(x + 4, baseY - h + 4, Math.max(2, w - 8), 3);
      if ((row + i) % 3 === 0) {
        ctx.fillStyle = "rgba(72,44,40,.7)";
        ctx.fillRect(x + 4, baseY - h * 0.55, w * 0.2, h * 0.45);
        ctx.fillStyle = "#f4d59c";
        ctx.fillRect(x + w * 0.4, baseY - h * 0.53, Math.min(14, w * 0.38), 11);
      } else if ((row + i) % 3 === 1) {
        ctx.strokeStyle = "rgba(255,228,174,.2)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, baseY - h * 0.5);
        ctx.lineTo(x + w, baseY - h * 0.5);
        ctx.stroke();
      }
      x += w + 5 + seeded(i + row + 2) * 4;
      i += 1;
    }
  }
  ctx.restore();
  // 架上斜靠的小纸牌。
  label(ctx, "待领", 1083, 173, { size: 17, weight: 600, color: "#d6b583", align: "center", tracking: 4, alpha: 0.8 });
  ctx.fillStyle = "rgba(225,178,112,.5)";
  ctx.fillRect(1078, 180, 10, 5);

  // 三盏暖色吊灯与光晕。
  const lamps = [
    { x: 461, y: 91, s: 48, color: "#e19b63" },
    { x: 828, y: 72, s: 36, color: "#edb371" },
    { x: 363, y: 43, s: 23, color: "#c87863" }
  ];
  for (const lamp of lamps) {
    ctx.save();
    ctx.strokeStyle = "#182631";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lamp.x, 0);
    ctx.lineTo(lamp.x, lamp.y - lamp.s * 0.52);
    ctx.stroke();
    glow(ctx, lamp.x, lamp.y + 38, 210, "rgba(255,192,114,.21)", "rgba(255,192,114,0)");
    ctx.fillStyle = "#2a202b";
    roundRect(ctx, lamp.x - 10, lamp.y - lamp.s * 0.58, 20, 12, 4);
    ctx.fill();
    ctx.fillStyle = lamp.color;
    ctx.beginPath();
    ctx.moveTo(lamp.x - lamp.s * 0.3, lamp.y - lamp.s * 0.45);
    ctx.quadraticCurveTo(lamp.x, lamp.y - lamp.s * 0.76, lamp.x + lamp.s * 0.3, lamp.y - lamp.s * 0.45);
    ctx.bezierCurveTo(lamp.x + lamp.s * 0.86, lamp.y - lamp.s * 0.15, lamp.x + lamp.s * 0.95, lamp.y + lamp.s * 0.17, lamp.x + lamp.s, lamp.y + lamp.s * 0.19);
    ctx.quadraticCurveTo(lamp.x, lamp.y + lamp.s * 0.31, lamp.x - lamp.s, lamp.y + lamp.s * 0.19);
    ctx.bezierCurveTo(lamp.x - lamp.s * 0.95, lamp.y + lamp.s * 0.17, lamp.x - lamp.s * 0.86, lamp.y - lamp.s * 0.15, lamp.x - lamp.s * 0.3, lamp.y - lamp.s * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(83,45,39,.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,226,166,.26)";
    ctx.beginPath();
    ctx.ellipse(lamp.x - lamp.s * 0.3, lamp.y + lamp.s * 0.04, lamp.s * 0.12, lamp.s * 0.5, -0.22, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, lamp.x, lamp.y + lamp.s * 0.2, lamp.s * 0.45, "rgba(255,235,187,.87)");
    ctx.fillStyle = "#fff1bf";
    ctx.beginPath();
    ctx.ellipse(lamp.x, lamp.y + lamp.s * 0.19, lamp.s * 0.42, lamp.s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 飘浮的暖色光斑。
  for (let i = 0; i < 18; i += 1) {
    const x = 330 + seeded(i + 20) * 630;
    const y = 130 + seeded(i + 52) * 320 + Math.sin(t * 0.55 + i) * 12;
    const r = 3 + seeded(i + 7) * 7;
    const alpha = 0.08 + 0.11 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7));
    glow(ctx, x, y, r * 2.8, `rgba(255,213,148,${alpha})`);
  }

  // 左侧墙上的老挂钟，提醒这里只在夜里营业。
  ctx.save();
  ctx.translate(421, 229);
  ctx.strokeStyle = "rgba(37,29,35,.4)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -110);
  ctx.lineTo(0, -68);
  ctx.stroke();
  ctx.fillStyle = "#302a31";
  ctx.beginPath();
  ctx.arc(0, 0, 55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d0a06d";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#e6d2aa";
  ctx.beginPath();
  ctx.arc(0, 0, 43, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#473a38";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i += 1) {
    const a = i * Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * 35, -Math.cos(a) * 35);
    ctx.lineTo(Math.sin(a) * 40, -Math.cos(a) * 40);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-3, -28);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(22, 12);
  ctx.stroke();
  ctx.fillStyle = "#8b584e";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 底部柔暗渐层给角色留出空间。
  ctx.fillStyle = linear(ctx, 0, 470, 0, 720, [[0, "rgba(7,18,27,0)"], [1, "rgba(7,18,27,.34)"]]);
  ctx.fillRect(0, 470, VIEW_W, 250);
  ctx.restore();
}

function drawPaperBoat(ctx, t) {
  ctx.save();
  ctx.translate(650, 411 + Math.sin(t * 2) * 3);
  ctx.rotate(Math.sin(t * 1.4) * 0.025);
  ctx.lineJoin = "round";
  // 波浪舞台。
  ctx.strokeStyle = "rgba(228,252,239,.35)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-132, 72 + i * 15);
    ctx.quadraticCurveTo(-106 + Math.sin(t + i) * 8, 65 + i * 15, -82, 72 + i * 15);
    ctx.quadraticCurveTo(-58, 79 + i * 15, -34, 72 + i * 15);
    ctx.stroke();
  }
  // 主体折纸。
  ctx.fillStyle = "#f5f4e7";
  ctx.strokeStyle = "#1c5965";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-115, 6);
  ctx.lineTo(120, 8);
  ctx.lineTo(71, 65);
  ctx.quadraticCurveTo(4, 84, -68, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#b8e2d7";
  ctx.beginPath();
  ctx.moveTo(-80, 33);
  ctx.lineTo(83, 34);
  ctx.lineTo(71, 64);
  ctx.lineTo(-64, 61);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(25,90,102,.45)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-74, 22);
  ctx.lineTo(78, 24);
  ctx.moveTo(-10, 10);
  ctx.lineTo(-46, 61);
  ctx.moveTo(12, 10);
  ctx.lineTo(32, 62);
  ctx.stroke();
  ctx.fillStyle = "#fffdf0";
  ctx.strokeStyle = "#1c5965";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, 9);
  ctx.lineTo(-3, -97);
  ctx.lineTo(36, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#c4e8dc";
  ctx.beginPath();
  ctx.moveTo(-3, -97);
  ctx.lineTo(36, 10);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 水手帽和敬业的小表情。
  ctx.save();
  ctx.translate(0, -67);
  ctx.fillStyle = "#fffaf0";
  ctx.strokeStyle = "#1c4e60";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 54, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1a5268";
  ctx.beginPath();
  ctx.moveTo(-35, -5);
  ctx.bezierCurveTo(-31, -41, 25, -48, 36, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#f8f0d2";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-28, -15);
  ctx.quadraticCurveTo(0, -9, 29, -15);
  ctx.stroke();
  ctx.fillStyle = "#ffd586";
  ctx.beginPath();
  ctx.arc(0, -28, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#173b46";
  for (const dx of [-18, 17]) {
    ctx.beginPath();
    ctx.ellipse(dx, -26 + (dx < 0 ? 0 : 2), 4.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#173b46";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, -12);
  ctx.quadraticCurveTo(0, -3, 11, -13);
  ctx.stroke();
  ctx.fillStyle = "rgba(236,122,107,.42)";
  ctx.beginPath();
  ctx.ellipse(-34, -16, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(35, -14, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // 挥动的小纸臂。
  ctx.save();
  ctx.translate(59, -18);
  ctx.rotate(-0.6 + Math.sin(t * 4.6) * 0.28);
  ctx.fillStyle = "#f8f3df";
  ctx.strokeStyle = "#1c5965";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(37, -20);
  ctx.lineTo(48, -7);
  ctx.lineTo(10, 23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function ticketWindow(ctx, t) {
  ctx.save();
  ctx.fillStyle = linear(ctx, 0, 0, 0, 720, [[0, "#07172a"], [0.48, "#113444"], [1, "#092130"]]);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  stars(ctx, 30, 210, t, "rgba(219,234,221,.52)");
  glow(ctx, 126, 286, 170, "rgba(255,194,103,.27)");
  glow(ctx, 675, 402, 460, "rgba(95,220,201,.23)", "rgba(95,220,201,0)");
  // 远景: 雾里的房屋轮廓。
  ctx.fillStyle = "rgba(9,29,42,.9)";
  for (let i = 0; i < 8; i += 1) {
    const x = i * 168 - 50;
    const h = 95 + seeded(i + 57) * 155;
    ctx.beginPath();
    ctx.moveTo(x, 539);
    ctx.lineTo(x, 539 - h);
    ctx.lineTo(x + 27, 539 - h - 31);
    ctx.lineTo(x + 97, 539 - h - (i % 2) * 16);
    ctx.lineTo(x + 143, 539 - h + 13);
    ctx.lineTo(x + 153, 539);
    ctx.closePath();
    ctx.fill();
  }
  // 远处路灯。
  ctx.strokeStyle = "#0c1b28";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(110, 604);
  ctx.lineTo(110, 260);
  ctx.quadraticCurveTo(110, 230, 145, 230);
  ctx.stroke();
  glow(ctx, 149, 234, 100, "rgba(255,196,108,.29)");
  ctx.fillStyle = "#ffdb9a";
  roundRect(ctx, 132, 218, 37, 24, 9);
  ctx.fill();
  ctx.fillStyle = "#122b37";
  roundRect(ctx, 126, 213, 48, 9, 4);
  ctx.fill();

  // 售票处的主体建筑。
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 15;
  ctx.fillStyle = linear(ctx, 0, 180, 0, 640, [[0, "#1c5060"], [0.45, "#173b4e"], [1, "#112c3b"]]);
  roundRect(ctx, 298, 163, 790, 474, 15);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#3e6870";
  ctx.lineWidth = 4;
  ctx.strokeRect(318, 268, 747, 307);
  // 底部装饰护墙板。
  ctx.fillStyle = "rgba(9,32,46,.58)";
  ctx.fillRect(313, 564, 758, 54);
  ctx.strokeStyle = "rgba(116,180,175,.19)";
  ctx.lineWidth = 2;
  for (let x = 330; x < 1060; x += 110) {
    ctx.strokeRect(x, 572, 88, 34);
  }
  ctx.fillStyle = "#d0a260";
  ctx.fillRect(345, 546, 691, 4);
  ctx.fillStyle = "rgba(232,190,128,.27)";
  ctx.fillRect(345, 546, 691, 1.5);

  // 招牌。
  ctx.fillStyle = "#0a2533";
  ctx.strokeStyle = "#e2b175";
  ctx.lineWidth = 3;
  roundRect(ctx, 421, 104, 548, 95, 15);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(236,197,135,.32)";
  ctx.lineWidth = 1.4;
  roundRect(ctx, 431, 114, 528, 75, 10);
  ctx.stroke();
  label(ctx, "渡 轮 售 票 处", 697, 164, { size: 48, weight: 600, family: DISPLAY, color: "#ffe1a8", align: "center", tracking: 3, shadow: { color: "rgba(255,181,94,.27)", blur: 14 } });
  label(ctx, "十 三 号 码 头", 906, 189, { size: 15, color: "rgba(246,219,175,.6)", align: "center", tracking: 3 });
  ctx.fillStyle = "rgba(255,194,103,.87)";
  ctx.beginPath();
  ctx.arc(575, 150, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(819, 150, 5, 0, Math.PI * 2);
  ctx.fill();

  // 珊瑚红与奶油色条纹雨棚。
  ctx.save();
  ctx.beginPath();
  ctx.rect(268, 204, 852, 86);
  ctx.clip();
  for (let i = 0; i < 15; i += 1) {
    ctx.fillStyle = i % 2 ? "#f3d3a2" : "#d96057";
    ctx.fillRect(246 + i * 61, 206, 62, 90);
  }
  ctx.fillStyle = linear(ctx, 0, 205, 0, 270, [[0, "rgba(6,18,30,.18)"], [1, "rgba(6,18,30,.02)"]]);
  ctx.fillRect(246, 205, 906, 95);
  ctx.restore();
  for (let i = 0; i < 15; i += 1) {
    ctx.fillStyle = i % 2 ? "#ecc994" : "#bb4c50";
    ctx.beginPath();
    ctx.arc(278 + i * 61, 270, 30.5, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(53,34,45,.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(248, 271);
  ctx.lineTo(1134, 271);
  ctx.stroke();

  // 亮着灯的弧形售票窗。
  ctx.save();
  ctx.shadowColor = "rgba(114,229,208,.4)";
  ctx.shadowBlur = 39;
  ctx.fillStyle = linear(ctx, 0, 287, 0, 541, [[0, "#98e4d1"], [0.38, "#68cbca"], [0.75, "#278da2"], [1, "#175d78"]]);
  ctx.beginPath();
  ctx.moveTo(364, 535);
  ctx.lineTo(364, 366);
  ctx.quadraticCurveTo(364, 290, 452, 290);
  ctx.lineTo(924, 290);
  ctx.quadraticCurveTo(1016, 290, 1016, 370);
  ctx.lineTo(1016, 535);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#8c6b55";
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.strokeStyle = "#d2a276";
  ctx.lineWidth = 4;
  ctx.stroke();
  // 室内背景小纸品。
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(371, 535);
  ctx.lineTo(371, 366);
  ctx.quadraticCurveTo(371, 298, 452, 298);
  ctx.lineTo(924, 298);
  ctx.quadraticCurveTo(1009, 298, 1009, 370);
  ctx.lineTo(1009, 535);
  ctx.closePath();
  ctx.clip();
  glow(ctx, 682, 414, 240, "rgba(249,255,214,.44)", "rgba(249,255,214,0)");
  ctx.fillStyle = "rgba(18,87,100,.34)";
  ctx.fillRect(384, 306, 190, 229);
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.translate(420 + i * 37, 334 + (i % 2) * 9);
    ctx.rotate(-0.06 + i * 0.03);
    ctx.fillStyle = "rgba(241,235,201,.57)";
    roundRect(ctx, 0, 0, 27, 36, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(30,89,106,.45)";
    ctx.fillRect(5, 8, 17, 3);
    ctx.fillRect(5, 16, 13, 2);
    ctx.restore();
  }
  // 室内柜台和吊灯反射。
  ctx.fillStyle = "rgba(8,57,78,.42)";
  ctx.fillRect(371, 490, 638, 45);
  for (let i = 0; i < 4; i += 1) {
    glow(ctx, 492 + i * 128, 363, 32, "rgba(255,234,162,.28)");
    ctx.fillStyle = "rgba(255,225,161,.8)";
    ctx.beginPath();
    ctx.arc(492 + i * 128, 363, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawPaperBoat(ctx, t);
  // 玻璃斜向反光。
  ctx.fillStyle = "rgba(248,255,228,.08)";
  ctx.beginPath();
  ctx.moveTo(384, 294);
  ctx.lineTo(567, 294);
  ctx.lineTo(380, 505);
  ctx.lineTo(375, 415);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(925, 294);
  ctx.lineTo(972, 294);
  ctx.lineTo(790, 538);
  ctx.lineTo(749, 538);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // 窗棂高光与把手。
  ctx.strokeStyle = "rgba(245,224,180,.38)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(371, 368);
  ctx.lineTo(371, 527);
  ctx.stroke();
  ctx.fillStyle = "#e4b876";
  ctx.beginPath();
  ctx.arc(986, 462, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#815c43";
  ctx.beginPath();
  ctx.arc(986, 462, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // 窗前台面与小铃铛。
  ctx.fillStyle = linear(ctx, 0, 536, 0, 566, [[0, "#f0c696"], [1, "#98654f"]]);
  roundRect(ctx, 335, 534, 716, 21, 6);
  ctx.fill();
  ctx.fillStyle = "#e8b36c";
  ctx.beginPath();
  ctx.arc(957, 531, 13, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#a86c42";
  ctx.beginPath();
  ctx.arc(957, 532, 4, 0, Math.PI * 2);
  ctx.fill();

  // 湿地与灯光倒影。
  ctx.fillStyle = linear(ctx, 0, 627, 0, 720, [[0, "#0a2233"], [1, "#061520"]]);
  ctx.fillRect(0, 627, VIEW_W, 93);
  for (let i = 0; i < 22; i += 1) {
    const x = 315 + seeded(i + 30) * 720;
    const y = 639 + seeded(i + 3) * 65;
    const w = 20 + seeded(i + 44) * 110;
    ctx.fillStyle = i % 4 === 0 ? "rgba(255,202,128,.13)" : "rgba(145,223,205,.1)";
    roundRect(ctx, x + Math.sin(t * 0.8 + i) * 3, y, w, 3, 2);
    ctx.fill();
  }
  glow(ctx, 665, 681, 210, "rgba(113,217,198,.17)");
  // 依然淅沥的雨，比刚才轻了。
  rain(ctx, t, 56, 0.12);
  ctx.restore();
}

function drawFerry(ctx, t) {
  ctx.save();
  // 船在清晨的水面轻轻起伏。
  ctx.translate(0, Math.sin(t * 0.65) * 1.7);
  // 烟。
  for (let i = 0; i < 7; i += 1) {
    const u = (i + t * 0.15) % 7;
    const x = 324 + u * 46 + Math.sin(i * 2.1) * 15;
    const y = 235 - u * 21 + Math.cos(i + u) * 8;
    ctx.fillStyle = `rgba(228,205,206,${0.14 * (1 - u / 8)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 22 + u * 9, 15 + u * 5.3, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  // 烟囱。
  ctx.fillStyle = "#24364f";
  ctx.beginPath();
  ctx.moveTo(303, 304);
  ctx.lineTo(321, 246);
  ctx.lineTo(369, 246);
  ctx.lineTo(360, 307);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#d2685c";
  roundRect(ctx, 316, 240, 60, 24, 5);
  ctx.fill();
  ctx.fillStyle = "#ffdfb4";
  ctx.fillRect(320, 259, 54, 5);
  // 上层甲板。
  ctx.fillStyle = "#f1c0a0";
  ctx.beginPath();
  ctx.moveTo(243, 300);
  ctx.lineTo(506, 300);
  ctx.lineTo(532, 342);
  ctx.lineTo(221, 342);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffe6bf";
  for (let i = 0; i < 7; i += 1) {
    roundRect(ctx, 264 + i * 32, 312, 16, 18, 3);
    ctx.fill();
  }
  // 主船舱。
  ctx.fillStyle = linear(ctx, 0, 342, 0, 416, [[0, "#e7a990"], [1, "#bf7780"]]);
  ctx.beginPath();
  ctx.moveTo(212, 339);
  ctx.lineTo(571, 339);
  ctx.lineTo(605, 416);
  ctx.lineTo(181, 416);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffdd9a";
  for (let i = 0; i < 9; i += 1) {
    roundRect(ctx, 211 + i * 41, 357, 22, 25, 4);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(71,57,85,.34)";
  for (let i = 0; i < 9; i += 1) ctx.fillRect(221.5 + i * 41, 357, 2, 25);
  ctx.fillStyle = "rgba(255,230,195,.38)";
  ctx.fillRect(196, 397, 395, 3);
  // 船体。
  ctx.fillStyle = "#273652";
  ctx.beginPath();
  ctx.moveTo(166, 416);
  ctx.lineTo(625, 416);
  ctx.quadraticCurveTo(603, 468, 557, 493);
  ctx.lineTo(208, 493);
  ctx.quadraticCurveTo(181, 463, 166, 416);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#d46c69";
  ctx.beginPath();
  ctx.moveTo(182, 444);
  ctx.lineTo(615, 444);
  ctx.lineTo(607, 455);
  ctx.lineTo(188, 455);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f1c78f";
  ctx.beginPath();
  ctx.moveTo(596, 418);
  ctx.lineTo(628, 421);
  ctx.lineTo(621, 434);
  ctx.lineTo(592, 431);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = "#8196a7";
    ctx.strokeStyle = "#273652";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(233 + i * 75, 486, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function dawnHarbor(ctx, t) {
  ctx.save();
  ctx.fillStyle = linear(ctx, 0, 0, 0, 450, [[0, "#233c65"], [0.26, "#566291"], [0.52, "#bd80a3"], [0.75, "#f2aa91"], [1, "#ffd59e"]]);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  glow(ctx, 915, 375, 370, "rgba(255,228,167,.59)", "rgba(255,228,167,0)");
  ctx.fillStyle = "#ffe7ad";
  ctx.beginPath();
  ctx.arc(915, 374, 73, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, 915, 374, 140, "rgba(255,244,204,.58)", "rgba(255,244,204,0)");

  // 晨霞。
  for (let i = 0; i < 12; i += 1) {
    const x = ((i * 143 + t * (2 + seeded(i) * 3)) % 1490) - 90;
    const y = 91 + seeded(i + 22) * 268;
    const w = 120 + seeded(i + 3) * 190;
    const colors = ["rgba(249,188,158,.22)", "rgba(255,216,181,.23)", "rgba(137,128,171,.22)"];
    ctx.fillStyle = colors[i % 3];
    ctx.beginPath();
    ctx.ellipse(x, y, w, 13 + seeded(i + 42) * 20, 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
  // 细碎金线云。
  ctx.strokeStyle = "rgba(255,225,184,.3)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const x = 120 + i * 152 + Math.sin(t * 0.15 + i) * 9;
    const y = 236 + (i % 3) * 26;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 34, y - 7, x + 87, y + 2);
    ctx.stroke();
  }
  // 远山层。
  ctx.fillStyle = "rgba(115,103,150,.68)";
  ctx.beginPath();
  ctx.moveTo(0, 411);
  ctx.bezierCurveTo(135, 354, 225, 367, 312, 394);
  ctx.bezierCurveTo(446, 332, 560, 357, 647, 398);
  ctx.bezierCurveTo(795, 348, 916, 360, 1020, 388);
  ctx.bezierCurveTo(1141, 348, 1231, 367, 1280, 398);
  ctx.lineTo(1280, 450);
  ctx.lineTo(0, 450);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(83,90,132,.62)";
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.bezierCurveTo(172, 385, 274, 398, 394, 412);
  ctx.bezierCurveTo(495, 385, 580, 408, 706, 417);
  ctx.bezierCurveTo(824, 398, 1024, 396, 1280, 416);
  ctx.lineTo(1280, 457);
  ctx.lineTo(0, 457);
  ctx.closePath();
  ctx.fill();
  // 远岸小楼与窗灯。
  for (let i = 0; i < 24; i += 1) {
    const x = 24 + i * 53 + seeded(i + 4) * 16;
    const h = 10 + seeded(i + 21) * 20;
    ctx.fillStyle = "rgba(62,64,97,.62)";
    ctx.fillRect(x, 425 - h, 29, h + 14);
    if (i % 4 === 1) {
      ctx.fillStyle = "rgba(255,228,165,.65)";
      ctx.fillRect(x + 8, 429 - h, 4, 3);
      ctx.fillRect(x + 16, 429 - h, 4, 3);
    }
  }
  label(ctx, "雾 港", 112, 170, { size: 37, weight: 500, family: DISPLAY, color: "rgba(255,235,209,.26)", tracking: 6 });

  // 水面。
  ctx.fillStyle = linear(ctx, 0, 432, 0, 720, [[0, "#f5c2a1"], [0.22, "#d39e9b"], [0.5, "#83a4b3"], [1, "#1d4b64"]]);
  ctx.fillRect(0, 432, VIEW_W, 288);
  ctx.fillStyle = "rgba(255,228,175,.38)";
  ctx.fillRect(0, 431, VIEW_W, 3);
  for (let i = 0; i < 29; i += 1) {
    const y = 445 + i * 9;
    const w = 58 + Math.sin(t * 0.9 + i * 1.9) * 20 + seeded(i + 4) * 42;
    const x = 915 - w / 2 + Math.sin(i * 1.35 + t * 0.5) * 27;
    ctx.fillStyle = `rgba(255,232,177,${0.43 - i * 0.012})`;
    roundRect(ctx, x, y, w, 3, 2);
    ctx.fill();
  }
  // 水面波纹与晨光。
  ctx.strokeStyle = "rgba(241,234,224,.2)";
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 22; i += 1) {
    const y = 467 + i * 11 + seeded(i + 12) * 12;
    const x = (seeded(i + 8) * 1270 + Math.sin(t * 0.24 + i) * 16) % 1280;
    const w = 22 + seeded(i + 51) * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 2.5, x + w, y);
    ctx.stroke();
  }
  // 海鸥。
  for (let i = 0; i < 6; i += 1) {
    const x = 158 + ((i * 153 + t * (19 + i * 3)) % 1050);
    const y = 194 + (i % 3) * 41 + Math.sin(t * 0.8 + i) * 8;
    const s = 0.55 + seeded(i + 3) * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = "rgba(39,53,86,.67)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-16, 3);
    ctx.quadraticCurveTo(-9, -8, 0, 0);
    ctx.quadraticCurveTo(9, -9, 17, 1);
    ctx.stroke();
    ctx.restore();
  }
  drawFerry(ctx, t);
  // 渡轮附近的倒影。
  for (let i = 0; i < 9; i += 1) {
    const w = 180 - i * 15 + Math.sin(t + i) * 9;
    ctx.fillStyle = `rgba(53,68,104,${0.17 - i * 0.017})`;
    ctx.beginPath();
    ctx.ellipse(370 + Math.sin(i + t) * 12, 500 + i * 8, w, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 近景码头剪影，暗示天亮了。
  ctx.fillStyle = "#132c40";
  ctx.beginPath();
  ctx.moveTo(0, 634);
  ctx.quadraticCurveTo(388, 606, 776, 624);
  ctx.quadraticCurveTo(1008, 630, 1280, 610);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#132c40";
  ctx.lineWidth = 7;
  for (let i = 0; i < 9; i += 1) {
    const x = 72 + i * 145;
    ctx.beginPath();
    ctx.moveTo(x, 613 - i * 1.8);
    ctx.lineTo(x + 2, 548 - i * 3.4);
    ctx.stroke();
  }
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 568);
  ctx.quadraticCurveTo(620, 540, 1280, 528);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 598);
  ctx.quadraticCurveTo(640, 567, 1280, 553);
  ctx.stroke();
  // 清晨薄雾。
  ctx.fillStyle = linear(ctx, 0, 440, 0, 630, [[0, "rgba(255,220,187,0)"], [0.5, "rgba(255,219,188,.13)"], [1, "rgba(255,219,188,0)"]]);
  ctx.fillRect(0, 440, VIEW_W, 190);
  ctx.restore();
}

export const SCENE_ART = {
  rainPier,
  postOffice,
  ticketWindow,
  dawnHarbor
};

export function drawScene(ctx, id, time, style = "novel") {
  const fn = SCENE_ART[id] || rainPier;
  ctx.save();
  if (style === "collage") ctx.filter = "grayscale(.58) sepia(.12) contrast(1.07) brightness(.88)";
  fn(ctx, time);
  ctx.restore();
}
