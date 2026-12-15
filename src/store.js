// 雨夜便利店街角 —— 便利店外壳：墙体、橱窗、自动门、雨棚、大招牌、侧招、入口地垫、屋顶
import * as THREE from 'three';
import { L, C } from './layout.js';
import {
  toon, basic, addBox, addPlane, addCyl, addCylBetween, addSphere, addTube, addMesh, addGlow, addLightPool,
  addBlobShadow, addOutline, canvasTex, drawText, roundRect, JP, EN, JP_BRUSH, mulberry32,
  smooth, clamp,
} from './core.js';

// ======================= 贴图 =======================
function signTexture() {
  return canvasTex(2048, 328, (g, w, h) => {
    // 底：深青绿渐变 + 斜向雨丝
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#0e6d67');
    grd.addColorStop(0.45, '#0b5c57');
    grd.addColorStop(1, '#084a47');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(88);
    g.save();
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.strokeStyle = `rgba(190,255,244,${0.03 + rnd() * 0.05})`;
      g.lineWidth = 1.5 + rnd() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 26, y + 52); g.stroke();
    }
    // 柔光
    const rg = g.createRadialGradient(420, 130, 20, 420, 130, 720);
    rg.addColorStop(0, 'rgba(255,238,200,0.16)');
    rg.addColorStop(1, 'rgba(255,238,200,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.restore();
    // 内描边
    g.strokeStyle = 'rgba(245,238,220,0.75)'; g.lineWidth = 4;
    roundRect(g, 18, 18, w - 36, h - 36, 20); g.stroke();
    g.strokeStyle = 'rgba(240,138,60,0.7)'; g.lineWidth = 2;
    roundRect(g, 28, 28, w - 56, h - 56, 14); g.stroke();

    // 左侧标志
    g.save(); g.translate(152, 164);
    g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0b5c57'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.stroke();
    // 雨滴
    g.fillStyle = '#0e6d67';
    g.beginPath(); g.moveTo(0, -58); g.bezierCurveTo(38, -14, 44, 16, 0, 46); g.bezierCurveTo(-44, 16, -38, -14, 0, -58); g.fill();
    g.fillStyle = '#f08a3c';
    g.beginPath(); g.arc(0, 30, 15, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.ellipse(-13, -6, 6, 13, 0.5, 0, Math.PI * 2); g.fill();
    // 小伞弧
    g.strokeStyle = '#f6efdc'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 34, 52, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    g.restore();

    // 主标题
    drawText(g, 'あまやどりマート', 292, 132, { size: 128, weight: 800, color: '#f8f1de', font: JP, align: 'left', spacing: 8, shadow: 'rgba(0,20,20,0.55)', shadowBlur: 10, shadowY: 5 });
    drawText(g, 'AMAYADORI  MART', 298, 236, { size: 42, weight: 700, color: '#f5c98e', font: EN, align: 'left', spacing: 15 });
    drawText(g, '雨の日も、あたたかい。', 300, 289, { size: 25, weight: 600, color: '#cfe8dd', font: JP, align: 'left', spacing: 6 });

    // 右侧 OPEN 24 HOURS
    g.fillStyle = '#f08a3c';
    roundRect(g, 1540, 46, 444, 70, 35); g.fill();
    drawText(g, 'OPEN 24 HOURS', 1762, 82, { size: 42, weight: 800, color: '#fff7e8', font: EN, spacing: 4 });
    drawText(g, '年中無休', 1762, 176, { size: 58, weight: 800, color: '#f8f1de', font: JP, spacing: 12, shadow: 'rgba(0,20,20,0.5)', shadowBlur: 8, shadowY: 4 });
    drawText(g, '雨宿町三丁目店', 1762, 248, { size: 29, weight: 600, color: '#d8ecdf', font: JP, spacing: 8 });
    // 小水滴点缀
    for (let i = 0; i < 3; i++) {
      const x = 1620 + i * 140;
      g.fillStyle = ['rgba(248,241,222,0.8)', 'rgba(240,138,60,0.85)', 'rgba(120,225,210,0.8)'][i];
      g.beginPath(); g.arc(x, 292, 6, 0, Math.PI * 2); g.fill();
    }
    // 竖向分隔
    g.strokeStyle = 'rgba(245,238,220,0.32)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(1486, 56); g.lineTo(1486, 274); g.stroke();
    // 玻璃反光斜条
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.beginPath(); g.moveTo(60, 0); g.lineTo(230, 0); g.lineTo(120, h); g.lineTo(-50, h); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(320, 0); g.lineTo(370, 0); g.lineTo(260, h); g.lineTo(210, h); g.closePath(); g.fill();
    g.restore();
  }, { clamp: true });
}

function valanceTexture() {
  return canvasTex(2048, 90, (g, w, h) => {
    g.fillStyle = '#0a524f'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, w, 6);
    g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
    g.fillStyle = '#f08a3c'; g.fillRect(0, h - 12, w, 3);
    drawText(g, 'あまやどりマート', 320, 46, { size: 42, weight: 800, color: '#f8f1de', font: JP, spacing: 8 });
    drawText(g, '❖', 690, 46, { size: 26, color: '#f08a3c', font: JP });
    drawText(g, 'AMAYADORI MART', 1000, 47, { size: 36, weight: 700, color: '#f5c98e', font: EN, spacing: 10 });
    drawText(g, '❖', 1330, 46, { size: 26, color: '#f08a3c', font: JP });
    drawText(g, 'OPEN 24 HOURS', 1650, 47, { size: 36, weight: 800, color: '#f8f1de', font: EN, spacing: 7 });
    // 小水滴
    for (const x of [116, 416, 1480, 1880]) {
      g.fillStyle = 'rgba(160,240,228,0.85)';
      g.beginPath(); g.moveTo(x, 28); g.bezierCurveTo(x + 11, 42, x + 12, 50, x, 58); g.bezierCurveTo(x - 12, 50, x - 11, 42, x, 28); g.fill();
    }
  }, { clamp: true });
}

function awningTexture() {
  return canvasTex(1024, 256, (g, w, h) => {
    const n = 10, sw = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 === 0 ? '#0f635d' : '#e9dfc6';
      g.fillRect(i * sw, 0, sw + 1, h);
      // 布面渐变
      const grd = g.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
      grd.addColorStop(0, 'rgba(0,0,0,0.16)');
      grd.addColorStop(0.18, 'rgba(255,255,255,0.07)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      grd.addColorStop(1, 'rgba(0,0,0,0.18)');
      g.fillStyle = grd; g.fillRect(i * sw, 0, sw + 1, h);
    }
    // 细织纹 + 湿痕
    const rnd = mulberry32(5);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      g.fillRect(x, y, 1.5, 6 + rnd() * 12);
    }
    for (let i = 0; i < 6; i++) {
      const x = rnd() * w, y = rnd() * h;
      const rg = g.createRadialGradient(x, y, 0, x, y, 90);
      rg.addColorStop(0, 'rgba(140,190,230,0.14)'); rg.addColorStop(1, 'rgba(140,190,230,0)');
      g.fillStyle = rg; g.fillRect(x - 90, y - 90, 180, 180);
    }
  }, { clamp: true });
}

function kickTexture() {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#0c5a56'; g.fillRect(0, 0, w, h);
    const tw = w / 8, th = h / 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) {
      const x = i * tw, y = j * th;
      g.fillStyle = (i + j) % 2 ? '#0e615c' : '#0c5753';
      g.fillRect(x + 2, y + 2, tw - 4, th - 4);
      g.strokeStyle = 'rgba(8,38,37,0.9)'; g.lineWidth = 3;
      g.strokeRect(x + 1, y + 1, tw - 2, th - 2);
      g.fillStyle = 'rgba(180,240,230,0.10)'; g.fillRect(x + 4, y + 4, tw - 8, 3);
    }
  }, { clamp: true });
}

function matTexture() {
  return canvasTex(768, 512, (g, w, h) => {
    g.fillStyle = '#0c4542'; g.fillRect(0, 0, w, h);
    // 橡胶横纹
    for (let y = 0; y < h; y += 14) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, y, w, 5); }
    g.strokeStyle = '#d9cfae'; g.lineWidth = 10; g.strokeRect(26, 26, w - 52, h - 52);
    g.strokeStyle = 'rgba(217,207,174,0.55)'; g.lineWidth = 3; g.strokeRect(44, 44, w - 88, h - 88);
    drawText(g, 'WELCOME', w / 2, 190, { size: 118, weight: 800, color: '#f4ecd8', font: EN, spacing: 12 });
    // 水滴 + 小字
    g.save(); g.translate(w / 2 - 142, 296);
    g.fillStyle = '#f08a3c';
    g.beginPath(); g.moveTo(0, -26); g.bezierCurveTo(18, -6, 20, 8, 0, 20); g.bezierCurveTo(-20, 8, -18, -6, 0, -26); g.fill();
    g.restore();
    drawText(g, 'あまやどりマート', w / 2 + 24, 300, { size: 56, weight: 700, color: '#e9dfc4', font: JP, spacing: 8 });
    drawText(g, 'RAINY DAY, WARM HEART', w / 2, 392, { size: 34, weight: 600, color: '#f0b47a', font: EN, spacing: 7 });
    drawText(g, '足元にお気をつけください', w / 2, 452, { size: 26, weight: 500, color: 'rgba(233,223,196,0.62)', font: JP, spacing: 4 });
  }, { clamp: true });
}

function rightSignTexture() {
  return canvasTex(384, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#0f6b65'); grd.addColorStop(0.6, '#0b5753'); grd.addColorStop(1, '#084643');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // 斜雨丝
    const rnd = mulberry32(31);
    for (let i = 0; i < 24; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.strokeStyle = `rgba(190,255,244,${0.04 + rnd() * 0.06})`; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 18, y + 36); g.stroke();
    }
    g.strokeStyle = 'rgba(246,239,220,0.8)'; g.lineWidth = 5; roundRect(g, 14, 14, w - 28, h - 28, 22); g.stroke();
    g.strokeStyle = 'rgba(240,138,60,0.7)'; g.lineWidth = 2; roundRect(g, 25, 25, w - 50, h - 50, 15); g.stroke();
    // 顶部圆标
    g.save(); g.translate(192, 158);
    g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(0, 0, 82, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0b5c57'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 82, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#0e6d67';
    g.beginPath(); g.moveTo(0, -48); g.bezierCurveTo(32, -10, 36, 14, 0, 38); g.bezierCurveTo(-36, 14, -32, -10, 0, -48); g.fill();
    g.fillStyle = '#f08a3c'; g.beginPath(); g.arc(0, 24, 12, 0, Math.PI * 2); g.fill();
    g.restore();
    drawText(g, '24', 192, 340, { size: 172, weight: 900, color: '#ffe0a4', font: EN, shadow: 'rgba(0,20,20,0.5)', shadowBlur: 10, shadowY: 6 });
    drawText(g, 'HOURS', 192, 456, { size: 52, weight: 700, color: '#f6efdc', font: EN, spacing: 14 });
    g.strokeStyle = 'rgba(246,239,220,0.35)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(64, 512); g.lineTo(w - 64, 512); g.stroke();
    g.fillStyle = '#f08a3c'; roundRect(g, 88, 548, 208, 68, 34); g.fill();
    drawText(g, 'OPEN', 192, 584, { size: 50, weight: 800, color: '#fff7e8', font: EN, spacing: 8 });
    drawText(g, '年中無休', 192, 694, { size: 54, weight: 800, color: '#f6efdc', font: JP, spacing: 10 });
    drawText(g, '雨の日も', 192, 776, { size: 36, weight: 600, color: '#d5ebe2', font: JP, spacing: 8 });
    drawText(g, 'あたたかい。', 192, 828, { size: 36, weight: 600, color: '#d5ebe2', font: JP, spacing: 6 });
    drawText(g, 'AMAYADORI MART', 192, 912, { size: 25, weight: 700, color: '#f5c98e', font: EN, spacing: 5 });
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#f6efdc', '#f08a3c', '#7ee3d5'][i]; g.beginPath(); g.arc(150 + i * 42, 956, 6, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.beginPath(); g.moveTo(40, 0); g.lineTo(140, 0); g.lineTo(40, h); g.lineTo(-60, h); g.closePath(); g.fill();
  }, { clamp: true });
}

function posterTexture() {
  return canvasTex(384, 512, (g, w, h) => {
    g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h);
    // 顶部青绿区 + 雨滴
    g.fillStyle = '#0f6b65'; g.fillRect(0, 0, w, 150);
    for (let i = 0; i < 12; i++) {
      const x = 26 + (i % 6) * 62, y = 26 + Math.floor(i / 6) * 56 + (i % 2) * 8;
      g.fillStyle = 'rgba(160,240,228,0.45)';
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 13, y + 18, x + 14, y + 28, x, y + 38); g.bezierCurveTo(x - 14, y + 28, x - 13, y + 18, x, y); g.fill();
    }
    drawText(g, '雨の日', w / 2, 104, { size: 74, weight: 800, color: '#fff7e6', font: JP, spacing: 10 });
    drawText(g, 'ポイント', w / 2, 232, { size: 72, weight: 800, color: '#0e5b57', font: JP, spacing: 8 });
    drawText(g, '2', 142, 338, { size: 168, weight: 900, color: '#f08a3c', font: EN });
    drawText(g, '倍', 246, 350, { size: 128, weight: 900, color: '#f08a3c', font: JP });
    drawText(g, '毎日 0:00 - 24:00', w / 2, 434, { size: 34, weight: 700, color: '#2b4b48', font: JP, spacing: 3 });
    g.fillStyle = '#0f6b65'; roundRect(g, 62, 458, 260, 36, 18); g.fill();
    drawText(g, 'あまやどりマート', w / 2, 477, { size: 23, weight: 700, color: '#f6efdc', font: JP, spacing: 4 });
    g.strokeStyle = '#0f6b65'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  }, { clamp: true });
}

function noticeTexture() {
  return canvasTex(384, 384, (g, w, h) => {
    g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0f6b65'; g.fillRect(0, 0, w, 96);
    drawText(g, '営業のご案内', w / 2, 52, { size: 46, weight: 800, color: '#fff7e6', font: JP, spacing: 6 });
    drawText(g, '24', 100, 180, { size: 108, weight: 900, color: '#0e5b57', font: EN });
    drawText(g, '時間営業', 250, 168, { size: 46, weight: 800, color: '#0e5b57', font: JP, spacing: 4 });
    drawText(g, '年中無休', 250, 224, { size: 38, weight: 700, color: '#f08a3c', font: JP, spacing: 6 });
    g.strokeStyle = 'rgba(14,91,87,0.35)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(38, 264); g.lineTo(w - 38, 264); g.stroke();
    drawText(g, '雨の日も、あたたかい。', w / 2, 306, { size: 27, weight: 600, color: '#2b4b48', font: JP, spacing: 3 });
    drawText(g, 'あまやどりマート 雨宿店', w / 2, 346, { size: 23, weight: 700, color: '#6a7a78', font: JP, spacing: 3 });
    g.strokeStyle = '#0f6b65'; g.lineWidth = 7; g.strokeRect(4, 4, w - 8, h - 8);
  }, { clamp: true });
}

function badgeTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0b5c57'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#f08a3c'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#0e6d67';
    g.beginPath(); g.moveTo(128, 52); g.bezierCurveTo(178, 106, 184, 140, 128, 176); g.bezierCurveTo(72, 140, 78, 106, 128, 52); g.fill();
    g.fillStyle = '#f08a3c'; g.beginPath(); g.arc(128, 154, 16, 0, Math.PI * 2); g.fill();
    drawText(g, 'AMAYADORI', 128, 208, { size: 22, weight: 800, color: '#0b5c57', font: EN, spacing: 3 });
  }, { clamp: true });
}

function addressTexture() {
  return canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#123c3c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9c794'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    drawText(g, '雨宿町 3-2-1', 256, 62, { size: 52, weight: 800, color: '#f3ead2', font: JP, spacing: 5 });
    drawText(g, 'あまやどりマート 雨宿店', 256, 118, { size: 30, weight: 600, color: '#cfe3d7', font: JP, spacing: 3 });
  }, { clamp: true });
}

function autoDoorPlate() {
  return canvasTex(384, 96, (g, w, h) => {
    g.fillStyle = '#0d3b3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e9dfc4'; g.lineWidth = 5; roundRect(g, 8, 8, w - 16, h - 16, 12); g.stroke();
    drawText(g, '自動ドア', w / 2, h / 2 + 2, { size: 52, weight: 800, color: '#f6efdc', font: JP, spacing: 14 });
  }, { clamp: true });
}

function staffDoorTexture() {
  return canvasTex(384, 768, (g, w, h) => {
    g.fillStyle = '#36525a'; g.fillRect(0, 0, w, h);
    // 竖向压纹
    for (let x = 0; x < w; x += 28) {
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(x, 0, 2, h);
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 2, 0, 2, h);
    }
    // 底部踢板
    g.fillStyle = '#7f8b96'; g.fillRect(0, h - 120, w, 120);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 124, w, 5);
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(30,40,48,0.6)'; g.beginPath(); g.arc(22 + i * 30, h - 100, 3.5, 0, Math.PI * 2); g.fill(); }
    // 上半部小窗
    g.fillStyle = '#0b1a22'; roundRect(g, 100, 88, 184, 250, 10); g.fill();
    const grd = g.createLinearGradient(100, 88, 284, 338);
    grd.addColorStop(0, '#ffd9a0'); grd.addColorStop(1, '#c98f4e');
    g.fillStyle = grd; roundRect(g, 110, 98, 164, 230, 8); g.fill();
    g.strokeStyle = '#1c3138'; g.lineWidth = 12; roundRect(g, 100, 88, 184, 250, 10); g.stroke();
    g.strokeStyle = 'rgba(20,32,38,0.8)'; g.lineWidth = 8; g.beginPath(); g.moveTo(192, 98); g.lineTo(192, 328); g.stroke();
    // 贴纸
    g.fillStyle = '#e9dfc4'; roundRect(g, 116, 388, 152, 46, 6); g.fill();
    drawText(g, 'STAFF ONLY', 192, 412, { size: 27, weight: 800, color: '#234a47', font: EN, spacing: 3 });
    drawText(g, '関係者以外立入禁止', 192, 458, { size: 21, weight: 600, color: '#d9e5dd', font: JP, spacing: 2 });
    drawText(g, 'AMAYADORI MART', 192, 624, { size: 20, weight: 700, color: 'rgba(220,235,228,0.5)', font: EN, spacing: 5 });
  }, { clamp: true });
}

function roofTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3c4557'; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(77);
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * w, y = rnd() * h;
      g.fillStyle = rnd() > 0.5 ? 'rgba(200,215,240,0.05)' : 'rgba(10,14,20,0.10)';
      g.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    // 防水卷材接缝
    for (let x = 0; x <= w; x += 128) {
      g.fillStyle = 'rgba(18,23,33,0.65)'; g.fillRect(x - 3, 0, 6, h);
      g.fillStyle = 'rgba(200,215,240,0.10)'; g.fillRect(x + 3, 0, 2, h);
    }
    for (let y = 0; y <= h; y += 256) {
      g.fillStyle = 'rgba(18,23,33,0.45)'; g.fillRect(0, y - 2, w, 4);
    }
    // 积水反光
    for (let i = 0; i < 5; i++) {
      const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 60;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(140,170,220,0.20)'); grd.addColorStop(1, 'rgba(140,170,220,0)');
      g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, r, r * 0.55, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [1, 1] });
}

function acGrilleTexture() {
  return canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#aab2c0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c3cad6'; g.fillRect(6, 6, w - 12, 10);
    // 风扇圆窗
    g.save(); g.translate(92, 88);
    g.fillStyle = '#2c3342'; g.beginPath(); g.arc(0, 0, 56, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8f97a6'; g.lineWidth = 5;
    for (let r = 14; r <= 52; r += 12) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath(); g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); g.stroke();
    }
    g.fillStyle = '#586172'; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
    g.restore();
    // 右侧百叶
    for (let y = 36; y < 140; y += 13) {
      g.fillStyle = 'rgba(40,48,62,0.7)'; g.fillRect(164, y, 74, 5);
      g.fillStyle = 'rgba(235,240,250,0.5)'; g.fillRect(164, y + 5, 74, 2);
    }
    g.strokeStyle = '#5d6678'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6);
    for (const [sx, sy] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
      g.fillStyle = '#5d6678'; g.beginPath(); g.arc(sx, sy, 4, 0, Math.PI * 2); g.fill();
    }
  }, { clamp: true });
}

function glassSheenTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2); g.rotate(-0.52); g.translate(-w / 2, -h / 2);
    const bands = [[-80, 120, 0.20], [90, 42, 0.13], [190, 150, 0.09], [420, 60, 0.10]];
    for (const [x, bw, a] of bands) {
      const grd = g.createLinearGradient(x, 0, x + bw, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.5, `rgba(255,255,255,${a})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(x, -200, bw, h + 400);
    }
    g.restore();
    // 顶部冷色反光
    const grd2 = g.createLinearGradient(0, 0, 0, h);
    grd2.addColorStop(0, 'rgba(170,215,255,0.20)');
    grd2.addColorStop(0.35, 'rgba(170,215,255,0.02)');
    grd2.addColorStop(1, 'rgba(255,210,150,0.05)');
    g.fillStyle = grd2; g.fillRect(0, 0, w, h);
  }, { clamp: true });
}

// ======================= 构建 =======================
export function buildStore(ctx) {
  const g = new THREE.Group();
  g.name = 'store';
  ctx.root.add(g);
  ctx.refs.store = g;

  const S = L.store;
  const creamMat = toon(C.wallCream);
  const creamLight = toon(0xf6f0e1);
  const creamDark = toon(0xd6cfbc);
  const tealMat = toon(C.teal);
  const tealDeep = toon(0x0a4542);
  const tealDark = toon(0x123c3c);
  const orangeMat = toon(C.orange);
  const metalMat = toon(0x8d96a8);
  const metalDark = toon(0x4b5364);
  const darkFrame = toon(0x14413f);

  // ---------- 基础 / 墙裙 ----------
  // 底座侧裙（深色防水基座）
  addBox(g, 5.06, 0.08, 3.46, toon(0x2a3345), -0.3, 0.16, -1.3, { outline: { color: 0x11151e, threshold: 40 } });

  // ---------- 墙体 ----------
  // 左墙（朝小巷 -X 面）
  addBox(g, 0.08, 3.66, 3.4, creamMat, -2.76, 1.95, -1.3, { outline: { color: 0x3a3f4c, threshold: 36 } });
  addBox(g, 0.016, 0.5, 3.4, tealMat, -2.804, 0.37, -1.3, { outline: false });
  addBox(g, 0.02, 0.035, 3.4, orangeMat, -2.806, 0.655, -1.3, { outline: false });
  addBox(g, 0.02, 0.06, 3.4, tealMat, -2.806, 2.46, -1.3, { outline: false });
  addBox(g, 0.02, 0.022, 3.4, orangeMat, -2.806, 2.53, -1.3, { outline: false });
  // 右墙（朝右侧人行道 +X 面）
  addBox(g, 0.08, 3.66, 3.4, creamMat, 2.16, 1.95, -1.3, { outline: { color: 0x3a3f4c, threshold: 36 } });
  addBox(g, 0.016, 0.5, 3.4, tealMat, 2.204, 0.37, -1.3, { outline: false });
  addBox(g, 0.02, 0.035, 3.4, orangeMat, 2.206, 0.655, -1.3, { outline: false });
  addBox(g, 0.02, 0.06, 3.4, tealMat, 2.206, 2.46, -1.3, { outline: false });
  addBox(g, 0.02, 0.022, 3.4, orangeMat, 2.206, 2.53, -1.3, { outline: false });
  // 右墙竖向分缝
  for (const zz of [-2.55, -1.9, -1.25, -0.6]) {
    addBox(g, 0.012, 3.1, 0.025, creamDark, 2.203, 1.9, zz, { outline: false });
  }
  // 后墙（朝后巷 -Z 面）
  addBox(g, 5.0, 3.66, 0.08, creamMat, -0.3, 1.95, -2.96, { outline: { color: 0x3a3f4c, threshold: 36 } });
  addBox(g, 5.0, 0.5, 0.016, tealMat, -0.3, 0.37, -3.004, { outline: false });
  addBox(g, 5.0, 0.035, 0.02, orangeMat, -0.3, 0.655, -3.006, { outline: false });
  addBox(g, 5.0, 0.06, 0.02, tealMat, -0.3, 2.46, -3.006, { outline: false });
  // 后墙竖向分缝
  for (const xx of [-2.5, -1.85, -1.2, -0.55, 0.1]) {
    addBox(g, 0.025, 3.1, 0.012, creamDark, xx, 1.9, -3.003, { outline: false });
  }
  // 右墙高位排风口
  addBox(g, 0.05, 0.3, 0.56, toon(0x8f97a6), 2.214, 3.44, -2.8, { outline: { color: 0x2a3040, threshold: 36 } });
  for (let i = 0; i < 3; i++) addBox(g, 0.022, 0.034, 0.5, toon(0x394152), 2.244, 3.36 + i * 0.08, -2.8, { outline: false });

  // 前立面：左柱、踢脚板、中梃、右柱、门头、上部墙
  addBox(g, 0.18, 3.66, 0.08, tealMat, -2.71, 1.95, 0.36, { outline: { color: 0x0a2c2b, threshold: 34 } });
  // 踢脚板
  addBox(g, 3.66, 0.43, 0.08, toon(0xffffff, { map: kickTexture() }), -0.79, 0.335, 0.36, { outline: { color: 0x073634, threshold: 36 } });
  addBox(g, 3.68, 0.05, 0.025, creamLight, -0.79, 0.518, 0.405, { outline: false });
  addBox(g, 3.68, 0.02, 0.028, orangeMat, -0.79, 0.478, 0.406, { outline: false });
  addBox(g, 0.08, 2.3, 0.08, darkFrame, 1.08, 1.27, 0.36, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 0.24, 3.66, 0.08, tealMat, 2.08, 1.95, 0.36, { outline: { color: 0x0a2c2b, threshold: 34 } });
  // 门头 + 门上墙
  addBox(g, 0.9, 0.1, 0.1, darkFrame, 1.54, 2.39, 0.37, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 5.0, 1.36, 0.08, creamMat, -0.3, 3.10, 0.36, { outline: { color: 0x3a3f4c, threshold: 36 } });
  // 上部墙与招牌之间的檐线
  addBox(g, 5.06, 0.07, 0.14, tealDeep, -0.3, 2.60, 0.42, { outline: false });
  // 顶部女儿墙压顶（四条环形，不盖住屋顶平台）
  addBox(g, 5.16, 0.07, 0.16, tealDeep, -0.3, 3.815, 0.36, { outline: { color: 0x071f1e, threshold: 36 } });
  addBox(g, 5.16, 0.07, 0.16, tealDeep, -0.3, 3.815, -2.96, { outline: { color: 0x071f1e, threshold: 36 } });
  addBox(g, 0.16, 0.07, 3.44, tealDeep, -2.76, 3.815, -1.3, { outline: { color: 0x071f1e, threshold: 36 } });
  addBox(g, 0.16, 0.07, 3.44, tealDeep, 2.16, 3.815, -1.3, { outline: { color: 0x071f1e, threshold: 36 } });
  addBox(g, 5.04, 0.016, 0.1, toon(0xe8c98a, { emissive: 0x4a381a, emissiveIntensity: 0.35 }), -0.3, 3.786, 0.40, { outline: false });

  // ---------- 橱窗 ----------
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xa9c9da, roughness: 0.045, metalness: 0.0, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.4, clearcoat: 1.0, clearcoatRoughness: 0.03, specularIntensity: 1.0 });
  const sheenMat = new THREE.MeshBasicMaterial({ map: glassSheenTexture(), transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const gw = L.glass.x1 - L.glass.x0, gh = L.glass.y1 - L.glass.y0;
  const gcx = (L.glass.x0 + L.glass.x1) / 2, gcy = (L.glass.y0 + L.glass.y1) / 2;
  addPlane(g, gw, gh, glassMat, gcx, gcy, 0.362, { renderOrder: 4 });
  addPlane(g, gw, gh, sheenMat, gcx, gcy, 0.368, { renderOrder: 5 });
  // 窗框
  const frameMat = darkFrame;
  addBox(g, gw + 0.04, 0.06, 0.07, frameMat, gcx, 0.575, 0.385, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, gw + 0.04, 0.07, 0.07, frameMat, gcx, 2.385, 0.385, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 0.055, gh, 0.07, frameMat, -2.6, gcy, 0.385, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 0.055, gh, 0.07, frameMat, 1.02, gcy, 0.385, { outline: { color: 0x071f1e, threshold: 34 } });
  for (const mx of [-1.42, -0.18]) {
    addBox(g, 0.048, gh, 0.07, frameMat, mx, gcy, 0.385, { outline: { color: 0x071f1e, threshold: 34 } });
  }
  // 窗台外挑
  addBox(g, gw + 0.08, 0.045, 0.14, tealDeep, gcx, 0.535, 0.44, { outline: { color: 0x071f1e, threshold: 34 } });
  // 窗玻璃上的小贴纸
  const sticker24 = canvasTex(256, 256, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2);
    gg.fillStyle = '#f08a3c'; gg.beginPath(); gg.arc(128, 128, 112, 0, Math.PI * 2); gg.fill();
    gg.strokeStyle = '#fff7e8'; gg.lineWidth = 10; gg.beginPath(); gg.arc(128, 128, 100, 0, Math.PI * 2); gg.stroke();
    drawText(gg, '24', 128, 104, { size: 104, weight: 900, color: '#fff7e8', font: EN });
    drawText(gg, 'HOURS', 128, 176, { size: 38, weight: 800, color: '#fff7e8', font: EN, spacing: 5 });
    drawText(gg, 'OPEN', 128, 214, { size: 24, weight: 700, color: '#ffe9c9', font: EN, spacing: 4 });
  }, { clamp: true });
  addPlane(g, 0.23, 0.23, basic(0xffffff, { map: sticker24, transparent: true, depthWrite: false }), 0.76, 2.16, 0.371, { renderOrder: 6 });
  // 玻璃小 Wi-Fi / IC 贴纸
  const wifiSticker = canvasTex(256, 160, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2);
    gg.fillStyle = 'rgba(12,60,58,0.92)'; roundRect(gg, 4, 4, w2 - 8, h2 - 8, 18); gg.fill();
    gg.strokeStyle = '#f6efdc'; gg.lineWidth = 5; roundRect(gg, 4, 4, w2 - 8, h2 - 8, 18); gg.stroke();
    gg.strokeStyle = '#f08a3c'; gg.lineWidth = 8; gg.lineCap = 'round';
    for (let i = 0; i < 3; i++) { gg.beginPath(); gg.arc(64, 112, 18 + i * 20, Math.PI * 1.25, Math.PI * 1.75); gg.stroke(); }
    gg.fillStyle = '#f08a3c'; gg.beginPath(); gg.arc(64, 116, 7, 0, Math.PI * 2); gg.fill();
    drawText(gg, 'Wi-Fi', 168, 66, { size: 44, weight: 800, color: '#f6efdc', font: EN });
    drawText(gg, 'FREE', 168, 112, { size: 26, weight: 700, color: '#f5c98e', font: EN, spacing: 4 });
  }, { clamp: true });
  addPlane(g, 0.24, 0.15, basic(0xffffff, { map: wifiSticker, transparent: true, depthWrite: false }), 0.76, 1.88, 0.371, { renderOrder: 6 });

  // ---------- 自动门 ----------
  addBox(g, 0.05, 2.26, 0.09, darkFrame, 1.125, 1.24, 0.375, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 0.05, 2.26, 0.09, darkFrame, 1.955, 1.24, 0.375, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 0.86, 0.07, 0.15, metalMat, 1.54, 0.145, 0.385, { outline: { color: 0x1d2330, threshold: 36 } }); // 门槛
  const doorPanelMat = toon(0x56757a);
  const makeDoorPanel = (cx) => {
    const p = new THREE.Group();
    p.position.set(cx, 0, 0);
    // 玻璃
    const pg = addPlane(p, 0.33, 2.0, glassMat, 0, 1.27, 0.352, { renderOrder: 4 });
    addPlane(p, 0.33, 2.0, sheenMat, 0, 1.27, 0.356, { renderOrder: 5 });
    // 边框
    addBox(p, 0.43, 0.07, 0.045, doorPanelMat, 0, 2.285, 0.352, { outline: { color: 0x102b2b, threshold: 34 } });
    addBox(p, 0.43, 0.1, 0.045, doorPanelMat, 0, 0.235, 0.352, { outline: { color: 0x102b2b, threshold: 34 } });
    addBox(p, 0.055, 2.12, 0.045, doorPanelMat, -0.19, 1.255, 0.352, { outline: { color: 0x102b2b, threshold: 34 } });
    addBox(p, 0.055, 2.12, 0.045, doorPanelMat, 0.19, 1.255, 0.352, { outline: { color: 0x102b2b, threshold: 34 } });
    return p;
  };
  const leftPanel = makeDoorPanel(1.365);
  const rightPanel = makeDoorPanel(1.715);
  g.add(leftPanel, rightPanel);
  // 门贴：自動ドア（左扇）
  const doorSticker = canvasTex(256, 128, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2);
    gg.fillStyle = 'rgba(12,60,58,0.9)'; roundRect(gg, 4, 24, w2 - 8, 80, 14); gg.fill();
    gg.strokeStyle = '#f08a3c'; gg.lineWidth = 4; roundRect(gg, 4, 24, w2 - 8, 80, 14); gg.stroke();
    drawText(gg, '自動ドア', w2 / 2, 66, { size: 48, weight: 800, color: '#f6efdc', font: JP, spacing: 6 });
  }, { clamp: true });
  addPlane(leftPanel, 0.28, 0.14, basic(0xffffff, { map: doorSticker, transparent: true, depthWrite: false }), 0, 1.34, 0.359, { renderOrder: 6 });
  // 门贴：店标（右扇）
  addPlane(rightPanel, 0.18, 0.18, basic(0xffffff, { map: badgeTexture(), transparent: true, depthWrite: false }), 0, 1.34, 0.359, { renderOrder: 6 });
  // 门头感应器 + 指示灯
  addBox(g, 0.16, 0.055, 0.07, toon(0x20283a), 1.54, 2.36, 0.435, { outline: { color: 0x0a0d14, threshold: 36 } });
  const ledMat = basic(0xff5a4a);
  addSphere(g, 0.016, ledMat, 1.49, 2.36, 0.474);
  const ledGlow = addGlow(g, 1.49, 2.36, 0.49, 0.16, 0xff7a66, 0.55, { depthTest: false });
  const ledGlowMat = ledGlow.material.clone();
  ledGlowMat.opacity = 0.55;
  ledGlow.material = ledGlowMat;
  // 门头小牌
  addPlane(g, 0.42, 0.105, basic(0xffffff, { map: autoDoorPlate() }), 1.54, 2.43, 0.446, { renderOrder: 2 });

  // ---------- 入口地垫 ----------
  addBox(g, 0.92, 0.022, 0.62, toon(0x0a3331), 1.54, 0.131, 0.76, { outline: { color: 0x051a19, threshold: 36 } });
  addPlane(g, 0.88, 0.58, toon(0xffffff, { map: matTexture(), emissive: 0x1c1a14, emissiveIntensity: 0.3 }), 1.54, 0.144, 0.76, { flat: true, renderOrder: 1 });

  // ---------- 雨棚 ----------
  const awn = L.awning;
  const awnW = 5.06, awnD = 1.08;
  const slope = Math.atan2(0.12, 1.06);
  const awnTopMat = toon(0xffffff, { map: awningTexture(), emissive: 0x0a1f1e, emissiveIntensity: 0.45 });
  const awnUnderMat = toon(0xe6d9bb, { emissive: 0x4a3418, emissiveIntensity: 0.55 });
  const awnSideMat = toon(0x0a4f4c);
  const awnBoxMats = [awnSideMat, awnSideMat, awnTopMat, awnUnderMat, awnSideMat, awnSideMat];
  const canopy = addMesh(g, new THREE.BoxGeometry(awnW, 0.065, awnD), awnBoxMats, -0.3, 2.535, 0.945, { rx: slope, outline: false });
  // 雨棚前檐垂板（valance）
  const valMat = toon(0xffffff, { map: valanceTexture(), emissive: 0x0c2422, emissiveIntensity: 0.6 });
  const valMats = [awnSideMat, awnSideMat, awnSideMat, awnSideMat, valMat, awnSideMat];
  addMesh(g, new THREE.BoxGeometry(awnW, 0.2, 0.045), valMats, -0.3, 2.405, 1.475, { outline: { color: 0x062322, threshold: 32 } });
  addBox(g, awnW + 0.02, 0.03, 0.06, toon(0xf0e6cd), -0.3, 2.30, 1.475, { outline: { color: 0x3a3324, threshold: 36 } });
  addBox(g, awnW + 0.02, 0.028, 0.06, tealDeep, -0.3, 2.505, 1.475, { outline: false });
  // 雨棚两端侧板 + 支撑臂
  for (const ax of [-2.5, -1.25, 0.55, 1.9]) {
    addCylBetween(g, [ax, 2.24, 0.43], [ax, 2.43, 1.36], 0.022, metalDark, { seg: 8 });
    addBox(g, 0.07, 0.09, 0.05, metalDark, ax, 2.25, 0.44, { outline: false });
  }
  // 雨棚下暖光灯带
  const stripMat = basic(0xfff0cc);
  stripMat.color.multiplyScalar(2.2);
  addBox(g, 4.55, 0.032, 0.07, stripMat, -0.35, 2.452, 1.28, { outline: false });
  addGlow(g, -1.5, 2.38, 1.25, 2.4, 0xffcf94, 0.26, { aspect: 0.42 });
  addGlow(g, 0.25, 2.38, 1.25, 2.6, 0xffcf94, 0.3, { aspect: 0.42 });
  addGlow(g, 1.7, 2.38, 1.25, 2.2, 0xffcf94, 0.28, { aspect: 0.42 });
  // 棚下暖光落在地面
  addLightPool(g, 0.2, 0.128, 2.05, 5.6, 2.8, 0xffc37a, 0.30);
  addLightPool(g, 1.54, 0.129, 1.35, 2.2, 2.0, 0xffcf90, 0.30);

  // ---------- 大招牌 ----------
  const signMat = basic(0xffffff, { map: signTexture() });
  ctx.refs.signMat = signMat;
  addBox(g, 5.08, 0.86, 0.18, toon(0x0a4744), -0.3, 3.13, 0.50, { outline: { color: 0x041c1b, threshold: 34 } });
  addPlane(g, 5.0, 0.80, signMat, -0.3, 3.13, 0.594, { renderOrder: 2 });
  // 奶油色细边框
  const trimMat = toon(0xf0e6cd, { emissive: 0x5c4a26, emissiveIntensity: 0.5 });
  addBox(g, 5.02, 0.028, 0.03, trimMat, -0.3, 3.545, 0.598, { outline: false });
  addBox(g, 5.02, 0.028, 0.03, trimMat, -0.3, 2.715, 0.598, { outline: false });
  addBox(g, 0.028, 0.86, 0.03, trimMat, -2.82, 3.13, 0.598, { outline: false });
  addBox(g, 0.028, 0.86, 0.03, trimMat, 2.22, 3.13, 0.598, { outline: false });
  // 招牌发光（克隆独立材质，参与闪烁，避免影响共享缓存里的其他 glow）
  const baseGlow1 = addGlow(g, -1.5, 3.13, 0.76, 3.8, 0x9ff6e8, 0.10, { aspect: 0.5 });
  const baseGlow2 = addGlow(g, 1.35, 3.13, 0.76, 3.4, 0xbff8ee, 0.085, { aspect: 0.5 });
  const baseGlow3 = addGlow(g, -0.2, 3.13, 0.74, 4.4, 0xffe3b6, 0.07, { aspect: 0.46 });
  const signGlowList = [baseGlow1, baseGlow2, baseGlow3].map((s) => {
    const m = s.material.clone(); m.opacity = s.material.opacity; s.material = m;
    return { s, base: m.opacity };
  });
  // 招牌打在地面的冷青反光
  addLightPool(g, 0.1, 0.02, 3.1, 5.4, 2.6, 0x9ff2e4, 0.10);
  addLightPool(g, -0.3, 0.128, 1.05, 4.4, 1.0, 0xfff0d2, 0.16);

  // ---------- 右墙竖招牌 ----------
  const rsMat = basic(0xffffff, { map: rightSignTexture() });
  ctx.refs.rightSignMat = rsMat;
  addBox(g, 0.11, 1.3, 0.48, toon(0x093f3d), 2.255, 2.74, -1.02, { outline: { color: 0x041c1b, threshold: 34 } });
  addPlane(g, 0.44, 1.24, rsMat, 2.3125, 2.74, -1.02, { ry: Math.PI / 2, renderOrder: 2 });
  // 奶油细框
  addBox(g, 0.024, 0.03, 0.46, trimMat, 2.316, 3.375, -1.02, { outline: false });
  addBox(g, 0.024, 0.03, 0.46, trimMat, 2.316, 2.105, -1.02, { outline: false });
  addBox(g, 0.024, 1.3, 0.03, trimMat, 2.316, 2.74, -0.79, { outline: false });
  addBox(g, 0.024, 1.3, 0.03, trimMat, 2.316, 2.74, -1.25, { outline: false });
  // 支架
  addCylBetween(g, [2.2, 3.3, -0.94], [2.36, 3.3, -0.94], 0.02, metalDark, { seg: 8 });
  addCylBetween(g, [2.2, 2.16, -0.94], [2.36, 2.16, -0.94], 0.02, metalDark, { seg: 8 });
  const rsGlow1 = addGlow(g, 2.48, 2.8, -1.02, 2.3, 0x8ff2e4, 0.14, { aspect: 1.25 });
  const rsGlow2 = addGlow(g, 2.44, 2.5, -1.02, 1.5, 0xffd9a0, 0.09, { aspect: 1.2 });
  const rsGlowList = [rsGlow1, rsGlow2].map((s) => {
    const m = s.material.clone(); m.opacity = s.material.opacity; s.material = m;
    return { s, base: m.opacity };
  });
  addLightPool(g, 2.95, 0.126, -1.02, 1.9, 2.2, 0xa8f4ea, 0.26);
  addLightPool(g, 2.95, 0.126, -1.02, 1.1, 1.3, 0xffd9a4, 0.16);

  // ---------- 右墙海报 / 左柱告示 / 右柱徽章与门牌 ----------
  addPlane(g, 0.48, 0.64, toon(0xffffff, { map: posterTexture(), emissive: 0x241c12, emissiveIntensity: 0.4 }), 2.2045, 1.62, -0.86, { ry: Math.PI / 2 });
  // 左柱告示牌
  addPlane(g, 0.19, 0.3, basic(0xffffff, { map: noticeTexture() }), -2.71, 1.5, 0.4045, { renderOrder: 1 });
  // 右柱徽章 + 门牌
  addPlane(g, 0.22, 0.22, basic(0xffffff, { map: badgeTexture(), transparent: true, depthWrite: false }), 2.08, 1.58, 0.4045, { renderOrder: 2 });
  addPlane(g, 0.22, 0.07, basic(0xffffff, { map: addressTexture() }), 2.08, 1.36, 0.4045, { renderOrder: 2 });

  // ---------- 监控摄像头 / 壁灯小件 ----------
  addBox(g, 0.09, 0.09, 0.16, toon(0xe6e2d6), 1.76, 2.44, 0.62, { outline: { color: 0x2a2c33, threshold: 36 } });
  addCyl(g, 0.035, 0.06, toon(0x2a2f3c), 1.76, 2.375, 0.70, { rx: Math.PI / 2, seg: 10 });
  addCylBetween(g, [1.76, 2.49, 0.6], [1.76, 2.56, 0.44], 0.016, metalDark, { seg: 8 });

  // ---------- 屋顶 ----------
  const roofTex = roofTexture(); roofTex.repeat.set(3, 2);
  addBox(g, 4.84, 0.06, 3.22, toon(0x3a4356), -0.3, 3.47, -1.3, { outline: false });
  addPlane(g, 4.84, 3.22, toon(0xffffff, { map: roofTex }), -0.3, 3.505, -1.3, { flat: true });
  // 屋顶检修口
  addBox(g, 0.62, 0.12, 0.62, toon(0x6d7688), -1.9, 3.56, -0.3, { outline: { color: 0x252b38, threshold: 36 } });
  addBox(g, 0.7, 0.04, 0.7, toon(0x4a5365), -1.9, 3.63, -0.3, { outline: { color: 0x252b38, threshold: 36 } });
  // 空调外机 2 台
  const grille = toon(0xffffff, { map: acGrilleTexture() });
  const makeRoofAC = (x, z, ry = 0) => {
    const u = new THREE.Group(); u.position.set(x, 3.5, z); u.rotation.y = ry;
    addBox(u, 0.86, 0.62, 0.44, toon(0xa4acbb), 0, 0.37, 0, { outline: { color: 0x2a3040, threshold: 34 } });
    addPlane(u, 0.86, 0.62, grille, 0, 0.37, 0.225, { renderOrder: 2 });
    addPlane(u, 0.86, 0.62, grille, 0, 0.37, -0.225, { ry: Math.PI, renderOrder: 2 });
    addBox(u, 0.92, 0.045, 0.5, toon(0xc9cfda), 0, 0.7, 0, { outline: { color: 0x2a3040, threshold: 34 } });
    addBox(u, 0.6, 0.03, 0.04, toon(0x5a6274), 0, 0.725, 0.1, { outline: false });
    for (const fx2 of [-0.32, 0.32]) addBox(u, 0.1, 0.09, 0.46, toon(0x4a5264), fx2, 0.045, 0, { outline: false });
    addCylBetween(u, [0.44, 0.2, 0.14], [0.62, 0.06, 0.2], 0.022, toon(0x3b4252), { seg: 8 });
    g.add(u);
    return u;
  };
  makeRoofAC(-1.25, -1.9, 0.12);
  makeRoofAC(0.55, -2.1, -0.08);
  // 屋顶管线
  addTube(g, [[-0.9, 3.58, -1.9], [-0.1, 3.56, -2.2], [0.5, 3.57, -2.0]], 0.035, toon(0x8a92a3), { seg: 20, radial: 6 });
  addCyl(g, 0.07, 0.85, toon(0x9aa3b2), 1.55, 3.92, -2.4, { outline: true, seg: 14 });
  addCyl(g, 0.12, 0.06, toon(0x77808f), 1.55, 4.36, -2.4, { seg: 14 });
  addCyl(g, 0.085, 0.14, toon(0x6d7688), 1.55, 4.44, -2.4, { seg: 14 });
  addBox(g, 0.5, 0.34, 0.18, toon(0x6b7487), 1.9, 3.68, -0.25, { outline: { color: 0x252b38, threshold: 36 } }); // 屋顶小配电箱
  addBox(g, 0.018, 0.18, 0.02, toon(0x2a3040), 2.16, 3.68, -0.25, { outline: false });

  // ---------- 后门（朝后巷） ----------
  addBox(g, 0.68, 2.04, 0.05, toon(0xffffff, { map: staffDoorTexture() }), 1.74, 1.22, -3.035, { outline: { color: 0x142428, threshold: 34 } });
  addBox(g, 0.76, 0.07, 0.09, darkFrame, 1.74, 2.26, -3.03, { outline: { color: 0x071f1e, threshold: 34 } });
  addBox(g, 0.05, 2.1, 0.09, darkFrame, 1.39, 1.2, -3.03, { outline: false });
  addBox(g, 0.05, 2.1, 0.09, darkFrame, 2.09, 1.2, -3.03, { outline: false });
  // 门把手 + 小壁灯
  addCyl(g, 0.022, 0.16, metalMat, 1.96, 1.08, -3.075, { rx: 0, rz: 0, seg: 10 });
  addBox(g, 0.07, 0.05, 0.09, metalMat, 1.96, 1.16, -3.065, { outline: false });
  addBox(g, 0.2, 0.08, 0.1, toon(0x2b3344), 1.74, 2.42, -3.08, { outline: { color: 0x10141c, threshold: 36 } });
  addCyl(g, 0.03, 0.08, basic(0xffd9a0), 1.74, 2.36, -3.09, { seg: 10 });
  addGlow(g, 1.74, 2.35, -3.16, 1.2, 0xffc987, 0.5);
  addLightPool(g, 1.74, 0.068, -3.55, 1.9, 1.5, 0xffc37a, 0.34);
  // 后门台阶
  addBox(g, 0.86, 0.08, 0.4, toon(0x7a8294), 1.74, 0.1, -3.22, { outline: { color: 0x2a3040, threshold: 38 } });
  // 后墙小管线
  addCylBetween(g, [0.95, 0.12, -3.05], [0.95, 3.5, -3.05], 0.035, metalMat, { seg: 8 });
  addBox(g, 0.34, 0.46, 0.12, toon(0x7c8496), 0.5, 1.5, -3.05, { outline: { color: 0x2a3040, threshold: 36 } });
  addBox(g, 0.18, 0.06, 0.02, basic(0x7fe6d8), 0.5, 1.58, -3.113, { outline: false });

  // ---------- 外侧暖光（不参与室内主光，只让棚下与门口有暖意） ----------
  const spill = new THREE.PointLight(0xffc27a, 6.5, 6.5, 2);
  spill.position.set(0.3, 2.05, 1.9);
  g.add(spill);
  const doorSpill = new THREE.PointLight(0xffd29a, 4.2, 4.6, 2);
  doorSpill.position.set(1.54, 1.7, 1.0);
  g.add(doorSpill);

  // ---------------- 动画：自动门 + 招牌闪烁 ----------------
  const doorOpenPool = addLightPool(g, 1.54, 0.133, 0.95, 2.0, 2.0, 0xffcf96, 0.06);

  ctx.updaters.push((t) => {
    // 自动门：约 13.5s 一个循环，0-7.8s 关闭，开 1s，停 2.2s，关 1.2s
    const p = (t + 1.8) % 13.5;
    let open = 0;
    if (p < 7.8) open = 0;
    else if (p < 8.8) open = smooth((p - 7.8) / 1.0);
    else if (p < 11.0) open = 1;
    else if (p < 12.2) open = 1 - smooth((p - 11.0) / 1.2);
    else open = 0;
    leftPanel.position.x = 1.365 - 0.40 * open;
    rightPanel.position.x = 1.715 + 0.40 * open;
    ledMat.color.setHex(open > 0.05 ? 0x6ff2a8 : 0xff5a4a);
    ledGlowMat.color.setHex(open > 0.05 ? 0x6ff2a8 : 0xff7a66);
    doorOpenPool.material.opacity = 0.06 + 0.18 * open;

    // 大招牌轻微闪烁 + 呼吸
    const ph = t % 11.7;
    let f = 1 + Math.sin(t * 1.35) * 0.02;
    if (ph > 6.05 && ph < 6.12) f *= 0.72;
    else if (ph > 6.19 && ph < 6.25) f *= 0.9;
    else if (ph > 6.32 && ph < 6.38) f *= 0.78;
    else if (ph > 9.62 && ph < 9.67) f *= 0.86;
    signMat.color.setScalar(f);
    for (const { s, base } of signGlowList) s.material.opacity = base * f;

    // 右侧竖招轻微呼吸
    const f2 = 1 + Math.sin(t * 1.1 + 1.2) * 0.015;
    rsMat.color.setScalar(f2);
    for (const { s, base } of rsGlowList) s.material.opacity = base * f2;
  });

  // 记录给 fx 使用
  ctx.refs.awningEdge = { x0: -2.82, x1: 2.2, y: 2.31, z: 1.49 };
  ctx.refs.storeFront = { glassZ: 0.362, glassX0: L.glass.x0, glassX1: L.glass.x1, glassY0: L.glass.y0, glassY1: L.glass.y1 };

  return g;
}
