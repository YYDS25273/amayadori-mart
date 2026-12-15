// 雨夜便利店街角 —— 室内：地板 / 天花灯箱 / 饮料冷柜 / 便当柜 / 中岛货架 / 收银台 / 杂志架 / 冰柜 / 后场
// 仅负责内净空 x[-2.72,2.12] z[-2.90,0.32] y[0.18,2.84] 里的一切；店壳、玻璃、门、雨棚由 store.js 负责。
import * as THREE from 'three';
import { toon, basic, addBox, addCyl, addSphere, addPlane, addMesh, addOutline, addCylBetween, addGlow, addLightPool, canvasTex, roundRect, drawText, JP, EN, JP_BRUSH, mulberry32, TAU, clamp, lerp } from './core.js';

// ---------------- 内净空常量 ----------------
const X0 = -2.72, X1 = 2.12, Z0 = -2.90, Z1 = 0.32;
const FY = 0.18, CY = 2.84;
const CX = (X0 + X1) / 2;   // -0.30
const CZ = (Z0 + Z1) / 2;   // -1.29
const IW = X1 - X0;         // 4.84
const ID = Z1 - Z0;         // 3.22
const IH = CY - FY;         // 2.66

// ---------------- 基础绘图辅助 ----------------
function rgba(h, a = 1) {
  const n = typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function fillRR(g, x, y, w, h, r, fill, stroke, lw = 2) {
  roundRect(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) gr.addColorStop(p, c);
  return gr;
}
function starPath(g, cx, cy, r1, r2, n, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = rot + (i * Math.PI) / n;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}
function burst(g, cx, cy, r1, r2, n, fill, stroke) {
  starPath(g, cx, cy, r1, r2, n, -Math.PI / 2 + 0.12);
  g.fillStyle = fill; g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; g.stroke(); }
}
function txt(g, str, x, y, size, color, o = {}) {
  drawText(g, str, x, y, { size, color, weight: o.weight || 700, font: o.font || JP, align: o.align || 'center', baseline: 'middle', spacing: o.spacing || 0, stroke: o.stroke, strokeWidth: o.strokeWidth, ...o });
}

// 灯箱/海报里的小图标（白色或单色）
function drawIcon(g, kind, cx, cy, s, color) {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'drink') {
    g.fillRect(-s * 0.15, -s * 0.95, s * 0.3, s * 0.34);
    fillRR(g, -s * 0.22, -s * 1.04, s * 0.44, s * 0.2, s * 0.06, color);
    fillRR(g, -s * 0.36, -s * 0.68, s * 0.72, s * 1.62, s * 0.22, color);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-s * 0.36, -s * 0.06, s * 0.72, s * 0.26);
    g.fillStyle = color; g.fillRect(-s * 0.36, s * 0.34, s * 0.72, s * 0.2);
  } else if (kind === 'bento') {
    g.beginPath();
    g.moveTo(0, -s * 0.95);
    g.quadraticCurveTo(s * 0.3, -s * 0.62, s * 0.84, s * 0.48);
    g.quadraticCurveTo(s * 0.96, s * 0.8, s * 0.56, s * 0.8);
    g.lineTo(-s * 0.56, s * 0.8);
    g.quadraticCurveTo(-s * 0.96, s * 0.8, -s * 0.84, s * 0.48);
    g.quadraticCurveTo(-s * 0.3, -s * 0.62, 0, -s * 0.95);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(60,40,20,0.42)'; g.fillRect(-s * 0.32, s * 0.26, s * 0.64, s * 0.56);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-s * 0.3 + i * s * 0.3, -s * 0.1 - (i % 2) * s * 0.18, s * 0.055, 0, TAU); g.fill(); }
  } else if (kind === 'snack') {
    starPath(g, 0, s * 0.05, s * 0.93, s * 0.42, 5, -Math.PI / 2 + 0.08);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.arc(-s * 0.16, -s * 0.18, s * 0.16, 0, TAU); g.fill();
  } else if (kind === 'reg') {
    fillRR(g, -s * 0.86, s * 0.12, s * 1.72, s * 0.68, s * 0.14, color);
    fillRR(g, -s * 0.62, -s * 0.82, s * 1.24, s * 0.8, s * 0.12, color);
    g.fillStyle = 'rgba(0,0,0,0.28)'; fillRR(g, -s * 0.48, -s * 0.68, s * 0.96, s * 0.42, s * 0.08, 'rgba(0,0,0,0.28)');
    g.fillStyle = color;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-s * 0.56 + i * s * 0.33, s * 0.47, s * 0.085, 0, TAU); g.fill(); }
    g.fillRect(s * 0.42, -s * 0.86, s * 0.1, s * 0.34);
  } else if (kind === 'oden') {
    g.lineWidth = s * 0.11;
    g.beginPath(); g.moveTo(-s * 0.52, s * 0.95); g.lineTo(s * 0.5, -s * 0.95); g.stroke();
    g.beginPath(); g.arc(-s * 0.36, s * 0.45, s * 0.27, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, -s * 0.02, s * 0.3, 0, TAU); g.fill();
    g.beginPath(); g.arc(s * 0.34, -s * 0.48, s * 0.24, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(-s * 0.42, s * 0.38, s * 0.08, 0, TAU); g.fill();
  } else if (kind === 'coffee') {
    g.beginPath(); g.moveTo(-s * 0.66, -s * 0.36); g.lineTo(s * 0.5, -s * 0.36); g.lineTo(s * 0.36, s * 0.72); g.lineTo(-s * 0.5, s * 0.72); g.closePath(); g.fill();
    g.lineWidth = s * 0.14; g.beginPath(); g.arc(s * 0.56, s * 0.05, s * 0.3, -1.1, 1.2); g.stroke();
    g.lineWidth = s * 0.11;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * s * 0.32, -s * 0.5); g.quadraticCurveTo(i * s * 0.32 + s * 0.16, -s * 0.72, i * s * 0.32, -s * 0.95); g.stroke(); }
  } else if (kind === 'hot') {
    g.beginPath(); g.ellipse(-s * 0.1, s * 0.2, s * 0.62, s * 0.52, -0.5, 0, TAU); g.fill();
    g.lineWidth = s * 0.24;
    g.beginPath(); g.moveTo(s * 0.3, -s * 0.2); g.lineTo(s * 0.76, -s * 0.7); g.stroke();
    g.lineWidth = s * 0.08;
    g.beginPath(); g.arc(s * 0.82, -s * 0.78, s * 0.18, 0, TAU); g.stroke();
    g.beginPath(); g.arc(s * 0.94, -s * 0.6, s * 0.14, 0, TAU); g.stroke();
  } else if (kind === 'ice') {
    g.beginPath(); g.moveTo(-s * 0.5, -s * 0.05); g.lineTo(s * 0.5, -s * 0.05); g.lineTo(0, s * 0.95); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -s * 0.35, s * 0.56, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.arc(0, -s * 0.42, s * 0.18, 0, TAU); g.fill();
  }
  g.restore();
}

// 圆形小花/圆点装饰
function dots(g, pts, r, color) { g.fillStyle = color; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }

// ---------------- 纹理：地板 / 天花 / 墙面 ----------------
function floorTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c4ad86'; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(77);
    const tones = ['#f0e1c4', '#ecd9ba', '#f3e6cd', '#e9d5b3'];
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const x = tx * 256, y = ty * 256;
      g.fillStyle = tones[(tx + ty * 2 + Math.floor(rnd() * 2)) % tones.length];
      g.fillRect(x + 3, y + 3, 250, 250);
      g.fillStyle = lin(g, x, y, x + 256, y + 256, [[0, 'rgba(255,255,255,0.13)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(120,90,50,0.08)']]);
      g.fillRect(x + 3, y + 3, 250, 250);
      g.fillStyle = 'rgba(255,255,255,0.42)'; g.fillRect(x + 3, y + 3, 250, 3); g.fillRect(x + 3, y + 3, 3, 250);
      g.fillStyle = 'rgba(130,100,60,0.16)'; g.fillRect(x + 3, y + 250, 250, 3); g.fillRect(x + 250, y + 3, 3, 250);
      for (let i = 0; i < 24; i++) {
        g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.05 + rnd() * 0.07})` : `rgba(140,110,70,${0.04 + rnd() * 0.05})`;
        g.beginPath(); g.arc(x + 12 + rnd() * 232, y + 12 + rnd() * 232, 1 + rnd() * 2.4, 0, TAU); g.fill();
      }
    }
  }, { repeat: [6, 4] });
}

function ceilTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f1ead9'; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(31);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + rnd() * 0.06})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); }
    g.strokeStyle = '#ded4bd'; g.lineWidth = 4;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 256); g.lineTo(w, i * 256); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 256 + 3, 0); g.lineTo(i * 256 + 3, h); g.stroke(); }
  }, { repeat: [4, 3] });
}

function wallTex(widthM) {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#eee2cb'; g.fillRect(0, 0, w, h);
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, 'rgba(255,250,238,0.6)'], [0.55, 'rgba(255,250,238,0)'], [1, 'rgba(150,120,80,0.08)']]);
    g.fillRect(0, 0, w, h);
    // 很淡的品牌字纹
    g.save();
    g.globalAlpha = 0.075;
    g.fillStyle = '#0e6a64';
    g.font = `800 46px ${EN}`;
    g.textBaseline = 'middle'; g.textAlign = 'left';
    const reps = Math.max(2, Math.round(widthM / 1.9));
    for (let i = 0; i < reps; i++) g.fillText('AMAYADORI', 70 + (i * w) / reps, 150);
    g.font = `700 26px ${JP}`;
    g.fillText('あまやどりマート', 72 + (w / reps) * 0.55, 190);
    g.restore();
    // 墙裙（木板）
    const top = 336;
    g.fillStyle = '#d5b07c'; g.fillRect(0, top, w, h - top);
    const n = Math.max(4, Math.round(widthM / 0.46));
    for (let i = 0; i < n; i++) {
      const x = (i * w) / n, pw = w / n;
      g.fillStyle = lin(g, x, 0, x + pw, 0, [[0, 'rgba(255,240,210,0.26)'], [0.45, 'rgba(255,240,210,0.04)'], [1, 'rgba(110,80,45,0.14)']]);
      g.fillRect(x, top, pw, h - top);
      g.fillStyle = 'rgba(110,80,45,0.34)'; g.fillRect(x, top, 3, h - top);
      g.fillStyle = 'rgba(255,245,225,0.32)'; g.fillRect(x + 3, top, 2, h - top);
    }
    // 墙裙上口压条
    g.fillStyle = '#b3834f'; g.fillRect(0, top - 16, w, 16);
    g.fillStyle = '#f4d9ad'; g.fillRect(0, top - 16, w, 4);
    g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(0, top, w, 4);
    // 品牌色带：青绿宽条 + 橙细条 + 奶油细线
    g.fillStyle = '#0e6a64'; g.fillRect(0, 60, w, 32);
    g.fillStyle = lin(g, 0, 60, 0, 92, [[0, 'rgba(255,255,255,0.22)'], [0.35, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.12)']]);
    g.fillRect(0, 60, w, 32);
    g.fillStyle = '#f08a3c'; g.fillRect(0, 96, w, 7);
    g.fillStyle = '#fff8ea'; g.fillRect(0, 107, w, 3);
    // 色带上的小圆点节奏
    for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(255,246,228,0.75)' : 'rgba(255,209,102,0.9)'; g.beginPath(); g.arc(38 + i * 38, 76, 4.5, 0, TAU); g.fill(); }
    // 顶部浅线
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 15, w, 4);
    g.fillStyle = 'rgba(160,130,90,0.28)'; g.fillRect(0, 19, w, 2);
  }, { clamp: true });
}

// 玻璃反光纹理（冷柜门 / 热食柜 / 冰柜）
let _glassTex = null;
function glassTex() {
  if (_glassTex) return _glassTex;
  _glassTex = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(214,240,255,0.10)'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.62);
    const streak = (x, ww, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, -300, ww, 600); };
    streak(-96, 24, 0.24); streak(-56, 7, 0.2); streak(36, 44, 0.1); streak(112, 12, 0.16); streak(140, 4, 0.14);
    g.restore();
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, 'rgba(255,255,255,0.12)'], [1, 'rgba(110,190,255,0.12)']]);
    g.fillRect(0, 0, w, h);
  }, { clamp: true });
  return _glassTex;
}

// 价签条
const _priceCache = new Map();
function priceStripTex(n, seed) {
  const key = n + '|' + seed;
  if (_priceCache.has(key)) return _priceCache.get(key);
  const rnd = mulberry32(seed * 131 + n * 17);
  const prices = [98, 108, 118, 128, 138, 148, 158, 168, 178, 198, 218, 228, 248, 258, 298, 328, 398];
  const tex = canvasTex(1024, 56, (g, w, h) => {
    g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6dfcc'; g.fillRect(0, h - 6, w, 6);
    g.fillStyle = '#cfc7b2'; g.fillRect(0, 0, w, 2);
    const cw = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * cw + 4;
      const kind = rnd();
      const col = kind > 0.72 ? '#e8483f' : kind > 0.44 ? '#f5c542' : '#ffffff';
      fillRR(g, x, 4, cw - 8, h - 13, 5, col, '#bdb49e', 1.5);
      g.fillStyle = col === '#e8483f' ? '#fffbee' : col === '#f5c542' ? '#5a3a1e' : '#d63a30';
      g.beginPath(); g.arc(x + 11, h * 0.44, 4.5, 0, TAU); g.fill();
      g.font = `800 ${Math.round(h * 0.5)}px ${EN}`; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText('¥' + prices[Math.floor(rnd() * prices.length)], x + cw - 17, h * 0.45);
    }
  }, { clamp: true });
  _priceCache.set(key, tex);
  return tex;
}

// 宽幅灯箱（冷柜顶部 / 便当柜顶部）
function wideBannerTex(o) {
  return canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, h, o.bg);
    g.fillRect(0, 0, w, h);
    // 光泽斜纹
    g.save(); g.globalAlpha = 0.1; g.fillStyle = '#ffffff';
    for (let i = -2; i < 16; i++) { g.beginPath(); g.moveTo(i * 90, h); g.lineTo(i * 90 + 46, h); g.lineTo(i * 90 + 86, 0); g.lineTo(i * 90 + 40, 0); g.closePath(); g.fill(); }
    g.restore();
    g.strokeStyle = o.edge || 'rgba(255,255,255,0.4)'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    // 左侧图标圆
    g.beginPath(); g.arc(84, h / 2, 40, 0, TAU); g.fillStyle = o.iconBg || 'rgba(255,255,255,0.22)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 4; g.stroke();
    drawIcon(g, o.icon, 84, h / 2 + 2, 23, o.ink);
    txt(g, o.title, 150, h / 2 - 4, o.titleSize || 64, o.ink, { align: 'left', weight: 800, spacing: 2 });
    const tw = g.measureText(o.title).width;
    txt(g, o.sub, 150 + tw + 34, h / 2 + 8, o.subSize || 30, o.subInk || o.subInk === '' ? o.subInk : (o.subInk || 'rgba(255,255,255,0.82)'), { align: 'left', weight: 700, font: EN, spacing: 3 });
    // 右侧装饰
    const rx = w - 150;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(rx + i * 26, h / 2, i === 2 ? 11 : 6, 0, TAU); g.fillStyle = o.accent || 'rgba(255,255,255,0.55)'; g.fill(); }
    drawIcon(g, o.icon2 || o.icon, w - 76, h / 2 + 2, 24, o.ink);
  }, { clamp: true });
}

// 吊挂分区灯箱（白底彩字）—— 512x188 (≈2.72:1)
function zoneSignTex(o) {
  return canvasTex(512, 188, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#fffefa'], [0.72, '#fbf5e7'], [1, o.soft || '#f3e8d2']]);
    g.fillRect(0, 0, w, h);
    // 左边彩色斜块
    g.save();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(140, 0); g.lineTo(102, h); g.lineTo(0, h); g.closePath();
    g.fillStyle = o.accent; g.fill();
    g.globalAlpha = 0.18; g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(20, 0); g.lineTo(62, 0); g.lineTo(24, h); g.lineTo(0, h); g.closePath(); g.fill();
    g.restore();
    // 图标
    g.beginPath(); g.arc(70, h / 2, 46, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill();
    drawIcon(g, o.icon, 70, h / 2 + 2, 27, o.accent);
    // 标题
    txt(g, o.title, 162, h / 2 - 16, o.titleSize || 70, o.ink, { align: 'left', weight: 800, spacing: 1 });
    txt(g, o.sub, 164, h / 2 + 48, 23, o.ink, { align: 'left', weight: 700, font: EN, spacing: 3, ...(o.subStyle || {}) });
    // 底部色条 + 右侧圆点
    g.fillStyle = o.accent; g.fillRect(140, h - 14, w - 140, 14);
    g.fillStyle = o.accent; g.fillRect(w - 14, 0, 14, h - 14);
    dots(g, [[w - 36, 30], [w - 58, 46], [w - 36, 62]], 5, rgba(o.accent, 0.9));
    // 内描边
    g.strokeStyle = rgba(o.ink, 0.35); g.lineWidth = 3; g.strokeRect(7, 7, w - 14, h - 14);
  }, { clamp: true });
}

function tape(g, x, y, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = 'rgba(232,220,186,0.82)'; g.fillRect(-36, -12, 72, 24);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-36, -12, 72, 6);
  g.strokeStyle = 'rgba(160,140,100,0.35)'; g.lineWidth = 1; g.strokeRect(-36, -12, 72, 24);
  g.restore();
}

// ---------------- 纹理：窗内海报 / 墙面 POP ----------------
function posterTex(kind) {
  return canvasTex(480, 630, (g, w, h) => {
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);

    if (kind === 'onigiri') {
      g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#ffe2aa'], [0.42, '#fff4dc'], [1, '#fff7e6']]); g.fillRect(0, 0, w, h);
      g.fillStyle = '#f08a3c'; g.fillRect(0, 0, w, 190);
      g.fillStyle = 'rgba(255,255,255,0.14)';
      for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(30 + i * 56, 168, 28, 0, TAU); g.fill(); }
      txt(g, 'できたて にぎりたて', 240, 48, 27, '#fff7e6', { weight: 700, spacing: 4 });
      txt(g, 'おにぎり', 240, 122, 92, '#ffffff', { weight: 800, spacing: 6, stroke: '#d96f25', strokeWidth: 8 });
      // shadow + rice ball
      g.fillStyle = 'rgba(160,120,60,0.18)'; g.beginPath(); g.ellipse(240, 402, 132, 26, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(240, 196); g.quadraticCurveTo(300, 258, 366, 368); g.quadraticCurveTo(388, 404, 340, 404); g.lineTo(140, 404); g.quadraticCurveTo(92, 404, 114, 368); g.quadraticCurveTo(180, 258, 240, 196); g.closePath();
      g.fillStyle = '#fffdf4'; g.fill(); g.strokeStyle = '#cbb58c'; g.lineWidth = 7; g.stroke();
      g.fillStyle = '#1e2d26'; fillRR(g, 196, 326, 88, 82, 10, '#1e2d26');
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(208, 336, 8, 62);
      g.fillStyle = '#e8d8b8'; for (const [x, y] of [[180, 300], [218, 270], [262, 288], [300, 318], [150, 352], [318, 362], [232, 338]]) { g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); }
      txt(g, '100', 186, 484, 128, '#e8483f', { weight: 800, font: EN });
      txt(g, '円', 322, 490, 76, '#e8483f', { weight: 800 });
      txt(g, '税込', 404, 504, 24, '#8a7a5c', { weight: 700 });
      txt(g, '鮭 ・ ツナマヨ ・ 梅 ・ 昆布', 240, 558, 26, '#6b5a3e', { weight: 700 });
      g.fillStyle = '#0e6a64'; g.fillRect(0, 584, w, 46);
      txt(g, 'あまやどりマート', 240, 608, 26, '#fff7e6', { weight: 700, spacing: 6 });
    } else if (kind === 'karaage') {
      g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#ffe7ae'], [1, '#fff5da']]); g.fillRect(0, 0, w, h);
      g.save(); g.globalAlpha = 0.35; g.fillStyle = '#ffd166';
      for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(240, 130); g.lineTo(240 + Math.cos(i * 0.523) * 500, 130 + Math.sin(i * 0.523) * 500); g.lineWidth = 46; g.strokeStyle = '#ffd166'; g.stroke(); }
      g.restore();
      burst(g, 112, 108, 96, 72, 14, '#e8483f', '#ffffff');
      g.save(); g.translate(112, 104); g.rotate(-0.16); txt(g, '新発売', 0, 0, 40, '#ffffff', { weight: 800, spacing: 2 }); g.restore();
      txt(g, '揚げたて', 388, 72, 32, '#c9541f', { weight: 800, spacing: 4 });
      txt(g, 'からあげ', 240, 228, 94, '#7e2c14', { weight: 800, spacing: 4, stroke: '#fff5da', strokeWidth: 10 });
      fillRR(g, 168, 288, 144, 46, 23, '#e8483f');
      txt(g, '5個入', 240, 312, 32, '#fff7e6', { weight: 800, spacing: 4 });
      // chicken blobs
      const blob = (x, y, s, c1, c2) => {
        g.fillStyle = 'rgba(140,80,20,0.2)'; g.beginPath(); g.ellipse(x + 6, y + s * 0.82, s * 1.05, s * 0.3, 0, 0, TAU); g.fill();
        g.beginPath();
        for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; const rr = s * (0.82 + 0.16 * Math.sin(i * 2.3 + 1)); const px = x + Math.cos(a) * rr * 1.15, py = y + Math.sin(a) * rr * 0.85; if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); }
        g.closePath(); g.fillStyle = c1; g.fill(); g.strokeStyle = '#8a4a18'; g.lineWidth = 6; g.stroke();
        g.fillStyle = c2; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x - s * 0.5 + i * s * 0.2, y - s * 0.2 + Math.sin(i * 1.7) * s * 0.25, s * 0.12, 0, TAU); g.fill(); }
      };
      blob(140, 388, 62, '#e3a13c', '#f6c96a'); blob(248, 366, 72, '#d9912f', '#f2bd5a'); blob(350, 394, 56, '#e3a13c', '#f6c96a');
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 7; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(190 + i * 46, 300); g.quadraticCurveTo(176 + i * 46, 278, 194 + i * 46, 258); g.stroke(); }
      txt(g, '298', 168, 502, 122, '#e8483f', { weight: 800, font: EN });
      txt(g, '円', 310, 506, 72, '#e8483f', { weight: 800 });
      txt(g, '税込', 396, 520, 24, '#8a7a5c', { weight: 700 });
      txt(g, 'サクッとジューシー！', 240, 576, 27, '#8a4a18', { weight: 700 });
      g.fillStyle = '#0e6a64'; g.fillRect(0, 596, w, 34);
      txt(g, 'あまやどりマート', 240, 614, 20, '#fff7e6', { weight: 700, spacing: 5 });
    } else if (kind === 'rain') {
      g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#11807a'], [0.5, '#0e6a64'], [1, '#094a48']]); g.fillRect(0, 0, w, h);
      const rnd = mulberry32(5);
      g.strokeStyle = 'rgba(190,240,245,0.22)'; g.lineWidth = 3;
      for (let i = 0; i < 34; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 14, y + 42); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(60 + i * 100, 540, 46, 0, TAU); g.fill(); }
      // yellow circle + 2倍
      g.fillStyle = '#ffd166'; g.beginPath(); g.arc(332, 338, 108, 0, TAU); g.fill();
      g.strokeStyle = '#fff7e6'; g.lineWidth = 6; g.beginPath(); g.arc(332, 338, 108, 0, TAU); g.stroke();
      txt(g, '雨の日', 168, 92, 82, '#fffdf3', { weight: 800, spacing: 4, stroke: '#094a48', strokeWidth: 10 });
      txt(g, 'ポイント', 172, 186, 74, '#fffdf3', { weight: 800, spacing: 4, stroke: '#094a48', strokeWidth: 10 });
      txt(g, '2', 290, 342, 132, '#0e6a64', { weight: 800, font: EN });
      txt(g, '倍', 382, 352, 88, '#0e6a64', { weight: 800 });
      // umbrella
      g.save(); g.translate(118, 372);
      g.strokeStyle = '#fff7e6'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -10); g.lineTo(0, 70); g.arc(-14, 70, 14, 0, Math.PI); g.stroke();
      g.fillStyle = '#ff8fb1'; g.beginPath(); g.arc(0, 0, 66, Math.PI, 0); g.closePath(); g.fill();
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-48 + i * 32, 0, 16, 0, Math.PI); g.fillStyle = i % 2 ? '#ff8fb1' : '#fff7e6'; g.fill(); }
      g.restore();
      txt(g, '雨の日も、ありがとう。', 240, 486, 34, '#fff7e6', { weight: 700, spacing: 2 });
      fillRR(g, 60, 530, 360, 58, 29, '#fffdf3');
      txt(g, 'あまやどりマート', 240, 560, 30, '#0e6a64', { weight: 800, spacing: 3 });
      txt(g, '毎日ポイント2倍', 240, 610, 20, 'rgba(255,247,230,0.75)', { weight: 700, spacing: 5, font: EN });
    } else if (kind === 'coffee') {
      g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#4b3125'], [0.55, '#3a261e'], [1, '#241712']]); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,209,102,0.1)'; g.beginPath(); g.arc(240, 270, 210, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,235,200,0.45)'; g.lineWidth = 2; g.strokeRect(20, 20, w - 40, h - 40);
      txt(g, 'A M A Y A D O R I   C A F E', 240, 62, 25, '#ffd9a2', { weight: 700, font: EN, spacing: 5 });
      // saucer + cup
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(240, 392, 136, 26, 0, 0, TAU); g.fill();
      g.fillStyle = '#f3e6d0'; g.beginPath(); g.ellipse(240, 378, 128, 28, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff4df'; g.beginPath(); g.moveTo(168, 258); g.lineTo(312, 258); g.quadraticCurveTo(306, 372, 240, 374); g.quadraticCurveTo(174, 372, 168, 258); g.closePath(); g.fill();
      g.strokeStyle = '#2a1a13'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#0e6a64'; g.beginPath(); g.ellipse(240, 262, 71, 14, 0, 0, TAU); g.fill();
      g.fillStyle = '#6b4226'; g.beginPath(); g.ellipse(240, 260, 60, 10, 0, 0, TAU); g.fill();
      g.fillStyle = '#e8483f'; fillRR(g, 212, 306, 56, 36, 8, '#e8483f');
      txt(g, 'A', 240, 325, 28, '#fff4df', { weight: 800, font: EN });
      g.strokeStyle = '#fff4df'; g.lineWidth = 7; g.beginPath(); g.arc(314, 306, 30, -1.2, 1.2); g.stroke();
      g.strokeStyle = 'rgba(255,244,223,0.8)'; g.lineWidth = 7; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(206 + i * 34, 228); g.quadraticCurveTo(190 + i * 34, 204, 210 + i * 34, 178); g.stroke(); }
      txt(g, 'COFFEE', 240, 436, 86, '#fff4df', { weight: 800, font: EN, spacing: 6 });
      txt(g, 'HOT  /  ICE', 240, 486, 26, '#ffd166', { weight: 700, font: EN, spacing: 8 });
      txt(g, '120', 190, 556, 96, '#ffd166', { weight: 800, font: EN });
      txt(g, '円', 304, 560, 52, '#ffd166', { weight: 800 });
      txt(g, '挽きたての香りを、雨の日に。', 240, 608, 22, 'rgba(255,244,223,0.78)', { weight: 700 });
    } else if (kind === 'matcha') {
      g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#eaf4d8'], [1, '#d9ebc4']]); g.fillRect(0, 0, w, h);
      g.fillStyle = '#2f6b3a'; g.fillRect(0, 0, w, 110);
      txt(g, '新登場', 240, 56, 48, '#f6ffe8', { weight: 800, spacing: 12 });
      // leaf pattern
      g.fillStyle = 'rgba(47,107,58,0.10)';
      for (let i = 0; i < 9; i++) { g.save(); g.translate(40 + (i % 3) * 190, 180 + Math.floor(i / 3) * 270); g.rotate(-0.6 + i * 0.3); g.beginPath(); g.ellipse(0, 0, 52, 20, 0, 0, TAU); g.fill(); g.restore(); }
      txt(g, '抹茶ラテ', 240, 180, 94, '#2f6b3a', { weight: 800, spacing: 4, stroke: '#f6ffe8', strokeWidth: 10 });
      // glass cup
      g.fillStyle = 'rgba(40,70,30,0.18)'; g.beginPath(); g.ellipse(240, 478, 92, 20, 0, 0, TAU); g.fill();
      g.fillStyle = '#fffaf0'; fillRR(g, 168, 300, 144, 172, 20, '#fffaf0');
      g.fillStyle = '#cfe3a8'; fillRR(g, 172, 322, 136, 80, 12, '#cfe3a8');
      g.fillStyle = '#7fb069'; fillRR(g, 172, 310, 136, 74, 12, '#7fb069');
      g.fillStyle = '#a9d47f'; fillRR(g, 172, 404, 136, 46, 10, '#a9d47f');
      g.fillStyle = 'rgba(255,255,255,0.55)'; fillRR(g, 186, 316, 20, 128, 10, 'rgba(255,255,255,0.55)');
      g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.moveTo(264, 300); g.lineTo(292, 252); g.stroke();
      txt(g, '180', 196, 538, 94, '#e8483f', { weight: 800, font: EN });
      txt(g, '円', 306, 542, 50, '#e8483f', { weight: 800 });
      txt(g, '濃厚抹茶とミルクのやさしい甘さ', 240, 594, 23, '#4f6b3a', { weight: 700 });
      g.fillStyle = '#0e6a64'; g.fillRect(0, 610, w, 20);
    } else if (kind === 'ice') {
      g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#e3f4fd'], [1, '#c9e9fa']]); g.fillRect(0, 0, w, h);
      const rnd = mulberry32(12);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 5;
      for (let i = 0; i < 12; i++) { g.save(); g.translate(30 + rnd() * 420, 30 + rnd() * 580); g.rotate(rnd() * 3); for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, -14); g.lineTo(0, 14); g.stroke(); g.rotate(Math.PI / 3); } g.restore(); }
      txt(g, 'ICE FESTIVAL', 240, 62, 28, '#3b8fb5', { weight: 800, font: EN, spacing: 8 });
      txt(g, 'アイスフェア', 240, 140, 78, '#146a96', { weight: 800, spacing: 4, stroke: '#ffffff', strokeWidth: 10 });
      // cone
      g.save(); g.translate(118, 320);
      g.beginPath(); g.moveTo(-44, 0); g.lineTo(44, 0); g.lineTo(0, 106); g.closePath(); g.fillStyle = '#e0a65c'; g.fill(); g.strokeStyle = '#a9742f'; g.lineWidth = 5; g.stroke();
      g.strokeStyle = 'rgba(160,110,40,0.6)'; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 24 - 8, 10); g.lineTo(i * 10 + 4, 86); g.stroke(); }
      g.fillStyle = '#ff9fc3'; g.beginPath(); g.arc(0, -18, 48, 0, TAU); g.fill(); g.fillStyle = '#8fe0c8'; g.beginPath(); g.arc(-16, -56, 34, 0, TAU); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(18, -64, 28, 0, TAU); g.fill();
      g.restore();
      // popsicle
      g.save(); g.translate(240, 320);
      g.fillStyle = '#e8c48a'; fillRR(g, -10, 56, 20, 56, 8, '#e8c48a');
      g.fillStyle = '#8fd6f0'; fillRR(g, -42, -66, 84, 130, 32, '#8fd6f0'); g.strokeStyle = '#3b8fb5'; g.lineWidth = 5; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.5)'; fillRR(g, -28, -52, 14, 82, 7, 'rgba(255,255,255,0.5)');
      g.restore();
      // cup
      g.save(); g.translate(368, 335);
      g.fillStyle = '#fff3da'; g.beginPath(); g.moveTo(-44, -34); g.lineTo(44, -34); g.lineTo(32, 66); g.lineTo(-32, 66); g.closePath(); g.fill(); g.strokeStyle = '#c9a86a'; g.lineWidth = 5; g.stroke();
      g.fillStyle = '#f7b7c9'; fillRR(g, -44, -52, 88, 26, 12, '#f7b7c9');
      g.fillStyle = '#fff3da'; g.beginPath(); g.arc(0, -54, 24, 0, TAU); g.fill();
      txt(g, 'A', 0, 24, 42, '#e0702c', { weight: 800, font: EN });
      g.restore();
      txt(g, '各種', 150, 500, 42, '#146a96', { weight: 800 });
      txt(g, '100', 270, 500, 104, '#e8483f', { weight: 800, font: EN });
      txt(g, '円〜', 382, 512, 40, '#e8483f', { weight: 800 });
      g.fillStyle = '#146a96'; g.fillRect(0, 570, w, 60);
      txt(g, 'あまやどりマート', 240, 600, 28, '#fff7e6', { weight: 800, spacing: 5 });
    }

    // 白边 + 纸面微纹理
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
    g.strokeStyle = 'rgba(120,100,70,0.28)'; g.lineWidth = 2; g.strokeRect(15, 15, w - 30, h - 30);
    // 胶带
    tape(g, 34, 30, -0.62); tape(g, w - 34, 30, 0.62); tape(g, 38, h - 30, 0.55); tape(g, w - 38, h - 30, -0.55);
  }, { clamp: true });
}

// ---------------- 纹理：杂志封面（8 本一排 × 2 排） ----------------
const MAGS = [
  { t: '雨音', ts: 62, bg: '#22485f', ink: '#fff5de', ac: '#ffd166', motif: 'umbrella', line: '雨の日の過ごし方', issue: '2月号', price: '580' },
  { t: 'まち歩き', ts: 44, bg: '#f4e6c8', ink: '#4a3524', ac: '#e0702c', motif: 'town', line: '路地裏の小さな発見', issue: '春号', price: '620' },
  { t: 'COMIC', t2: 'あまやどり', ts: 30, t2s: 38, bg: '#ffd23f', ink: '#2a2a35', ac: '#e8483f', motif: 'comic', line: '新連載 はじまり', issue: '3月号', price: '450' },
  { t: 'CARAME', ts: 42, bg: '#d9c9b2', ink: '#3b2c22', ac: '#a83b31', motif: 'car', line: 'クラシックカーと旅', issue: 'Vol.12', price: '780' },
  { t: 'ねこ日和', ts: 44, bg: '#ffdbe4', ink: '#7a3247', ac: '#f08a3c', motif: 'cat', line: '今日もいっしょ', issue: '2月号', price: '550' },
  { t: 'キッチン', ts: 48, bg: '#e6f0d4', ink: '#33562f', ac: '#e0702c', motif: 'pot', line: '冬のあったか鍋', issue: '1月号', price: '640' },
  { t: '月刊 おやつ', ts: 35, bg: '#fff0cf', ink: '#7a4a1d', ac: '#e8483f', motif: 'cookie', line: '手づくりお菓子', issue: '2月号', price: '520' },
  { t: '旅の手帖', ts: 44, bg: '#cfe6f5', ink: '#1e4d6b', ac: '#f08a3c', motif: 'mountain', line: '次の休みに行きたい', issue: '3月号', price: '690' },
  { t: '雨音', ts: 62, bg: '#4b3a6b', ink: '#fff5de', ac: '#ffb3c7', motif: 'umbrella', line: '雨音と、コーヒーと。', issue: '3月号', price: '580' },
  { t: 'まち歩き', ts: 44, bg: '#f7d9c1', ink: '#56341e', ac: '#0e6a64', motif: 'town', line: '商店街さんぽ', issue: '夏号', price: '620' },
  { t: 'COMIC', t2: 'あまやどり', ts: 30, t2s: 38, bg: '#8fd9e8', ink: '#173c4d', ac: '#e8483f', motif: 'comic', line: '人気連載 大集合', issue: '4月号', price: '450' },
  { t: 'CARAME', ts: 42, bg: '#f2d9cf', ink: '#5a2a24', ac: '#0e6a64', motif: 'car', line: '春のドライブ', issue: 'Vol.13', price: '780' },
  { t: 'ねこ日和', ts: 44, bg: '#d8eedd', ink: '#254f37', ac: '#e0702c', motif: 'cat', line: 'のんびり午後', issue: '3月号', price: '550' },
  { t: 'キッチン', ts: 48, bg: '#fbe3ce', ink: '#6b3a1e', ac: '#2f8a63', motif: 'pot', line: '春のパスタ', issue: '4月号', price: '640' },
  { t: '月刊 おやつ', ts: 35, bg: '#f6dbe8', ink: '#6a2c4a', ac: '#0e6a64', motif: 'cookie', line: 'いちごのスイーツ', issue: '3月号', price: '520' },
  { t: '旅の手帖', ts: 44, bg: '#253f5c', ink: '#f6ecd8', ac: '#ffd166', motif: 'mountain', line: '夜行列車の旅', issue: '4月号', price: '690' },
];

function magMotif(g, m, cx, cy) {
  g.save(); g.translate(cx, cy);
  const ac = m.ac, ink = m.ink;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (m.motif === 'umbrella') {
    g.strokeStyle = ink; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 56); g.arc(-12, 56, 12, 0, Math.PI); g.stroke();
    g.fillStyle = ac; g.beginPath(); g.arc(0, 0, 66, Math.PI, 0); g.closePath(); g.fill();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-48 + i * 32, 0, 16, 0, Math.PI); g.fillStyle = i % 2 ? 'rgba(255,255,255,0.7)' : ac; g.fill(); }
    g.strokeStyle = rgba(ink, 0.5); g.lineWidth = 3;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, -66); g.quadraticCurveTo(i * 24, -34, i * 31, 0); g.stroke(); }
    g.fillStyle = ink; g.beginPath(); g.arc(0, -68, 5, 0, TAU); g.fill();
  } else if (m.motif === 'town') {
    g.fillStyle = rgba(ac, 0.9); g.beginPath(); g.arc(52, -46, 24, 0, TAU); g.fill();
    const bl = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); g.fillStyle = 'rgba(255,250,235,0.75)'; for (let r = 0; r < Math.floor(hh / 24); r++) for (let c2 = 0; c2 < Math.floor(ww / 20); c2++) g.fillRect(x + 8 + c2 * 20, y + 12 + r * 24, 9, 11); };
    bl(-72, -38, 38, 98, ink); bl(-32, -6, 32, 66, ac); bl(2, -64, 36, 124, ink); bl(40, -20, 34, 80, ac);
    g.fillStyle = ink; g.fillRect(-80, 58, 160, 5);
  } else if (m.motif === 'comic') {
    burst(g, 42, -34, 46, 30, 10, ac, ink);
    g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 5;
    g.beginPath(); g.ellipse(-14, 12, 62, 44, -0.12, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-52, 42); g.lineTo(-74, 70); g.lineTo(-28, 50); g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
    txt(g, '!!', -14, 12, 52, '#e8483f', { weight: 800, font: EN });
    burst(g, 42, -34, 46, 30, 10, 'rgba(232,72,63,0.0)', null);
    txt(g, '新連載', 42, -34, 22, '#fffdf5', { weight: 800 });
    g.strokeStyle = rgba(ink, 0.55); g.lineWidth = 4;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-92 + i * 6, -64 + i * 26); g.lineTo(-118 + i * 6, -72 + i * 26); g.stroke(); }
  } else if (m.motif === 'car') {
    g.fillStyle = rgba(ink, 0.22); g.fillRect(-92, 44, 184, 6);
    g.fillStyle = ac; fillRR(g, -78, 2, 156, 44, 16, ac);
    g.beginPath(); g.moveTo(-42, 4); g.lineTo(-28, -28); g.lineTo(26, -28); g.lineTo(46, 4); g.closePath(); g.fillStyle = ac; g.fill();
    g.strokeStyle = ink; g.lineWidth = 5; roundRect(g, -78, 2, 156, 44, 16); g.stroke();
    g.fillStyle = '#dff3fb'; fillRR(g, -22, -24, 22, 24, 4, '#dff3fb'); fillRR(g, 4, -24, 22, 24, 4, '#dff3fb');
    g.fillStyle = ink; g.beginPath(); g.arc(-46, 48, 17, 0, TAU); g.fill(); g.beginPath(); g.arc(46, 48, 17, 0, TAU); g.fill();
    g.fillStyle = '#f4ecd9'; g.beginPath(); g.arc(-46, 48, 7, 0, TAU); g.fill(); g.beginPath(); g.arc(46, 48, 7, 0, TAU); g.fill();
    g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(76, 22, 5, 0, TAU); g.fill();
  } else if (m.motif === 'cat') {
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(-36, -12); g.lineTo(-46, -56); g.lineTo(-12, -36); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(36, -12); g.lineTo(46, -56); g.lineTo(12, -36); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(0, 8, 52, 44, 0, 0, TAU); g.fill();
    g.fillStyle = ac; g.beginPath(); g.ellipse(0, 26, 24, 18, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff8ec'; g.beginPath(); g.ellipse(-20, 2, 8, 10, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(20, 2, 8, 10, 0, 0, TAU); g.fill();
    g.fillStyle = ink; g.beginPath(); g.ellipse(-20, 3, 3.5, 7, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(20, 3, 3.5, 7, 0, 0, TAU); g.fill();
    g.fillStyle = '#f08a8a'; g.beginPath(); g.moveTo(0, 20); g.lineTo(-7, 14); g.lineTo(7, 14); g.closePath(); g.fill();
    g.strokeStyle = '#fff8ec'; g.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-30, 24 + i * 5); g.lineTo(-62, 20 + i * 8); g.stroke(); g.beginPath(); g.moveTo(30, 24 + i * 5); g.lineTo(62, 20 + i * 8); g.stroke(); }
    g.strokeStyle = ink; g.lineWidth = 9; g.beginPath(); g.moveTo(48, 44); g.quadraticCurveTo(90, 56, 76, 22); g.stroke();
  } else if (m.motif === 'pot') {
    g.strokeStyle = rgba(ac, 0.9); g.lineWidth = 5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-30 + i * 30, -44); g.quadraticCurveTo(-44 + i * 30, -62, -28 + i * 30, -82); g.stroke(); }
    g.fillStyle = '#fff8ec'; fillRR(g, -64, 18, 128, 14, 7, '#fff8ec');
    g.fillStyle = ink; fillRR(g, -68, 28, 136, 54, 18, ink);
    g.fillStyle = ac; fillRR(g, -78, 34, 16, 22, 8, ac); fillRR(g, 62, 34, 16, 22, 8, ac);
    g.fillStyle = '#f6c453'; g.beginPath(); g.arc(-32, 4, 18, 0, TAU); g.fill(); g.fillStyle = '#f08a3c'; g.beginPath(); g.arc(0, -4, 20, 0, TAU); g.fill(); g.fillStyle = '#7fb069'; g.beginPath(); g.arc(34, 6, 16, 0, TAU); g.fill();
    g.fillStyle = '#fff8ec'; g.beginPath(); g.arc(-32, 0, 5, 0, TAU); g.fill(); g.beginPath(); g.arc(0, -10, 5, 0, TAU); g.fill();
    g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(-74, 46); g.lineTo(-84, 56); g.stroke(); g.beginPath(); g.moveTo(74, 46); g.lineTo(84, 56); g.stroke();
  } else if (m.motif === 'cookie') {
    g.fillStyle = '#e8b56c'; g.strokeStyle = '#9a6a2c'; g.lineWidth = 5;
    g.beginPath(); g.arc(-34, 14, 42, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(38, 34, 34, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(28, -34, 30, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#5a3418';
    for (const [x, y] of [[-52, 0], [-28, 18], [-44, 36], [-14, -8], [26, 22], [44, 46], [50, 28], [18, 42], [22, -40], [40, -26], [10, -22]]) { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(-48, 0, 8, 0, TAU); g.fill();
  } else if (m.motif === 'mountain') {
    g.fillStyle = ac; g.beginPath(); g.arc(-58, -48, 24, 0, TAU); g.fill();
    g.fillStyle = rgba(ink, 0.85); g.beginPath(); g.moveTo(-92, 64); g.lineTo(-26, -46); g.lineTo(24, 30); g.lineTo(46, 0); g.lineTo(96, 64); g.closePath(); g.fill();
    g.fillStyle = '#fff8ec'; g.beginPath(); g.moveTo(-26, -46); g.lineTo(-44, -18); g.lineTo(-32, -24); g.lineTo(-22, -12); g.lineTo(-10, -22); g.closePath(); g.fill();
    g.fillStyle = rgba(ac, 0.85); g.beginPath(); g.moveTo(16, 64); g.lineTo(52, 12); g.lineTo(88, 64); g.closePath(); g.fill();
    g.strokeStyle = rgba(ink, 0.7); g.lineWidth = 3;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-70 + i * 26, -60); g.quadraticCurveTo(-64 + i * 26, -70, -58 + i * 26, -60); g.quadraticCurveTo(-52 + i * 26, -70, -46 + i * 26, -60); g.stroke(); }
  }
  g.restore();
}

function magazineTex(row) {
  return canvasTex(1792, 240, (g, w, h) => {
    g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const m = MAGS[row * 8 + i];
      const x = i * 224;
      g.save(); g.beginPath(); g.rect(x + 1, 0, 222, h); g.clip();
      g.fillStyle = m.bg; g.fillRect(x, 0, 224, h);
      // 背景大圆/波点
      g.save(); g.globalAlpha = 0.13; g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x + 170, 70, 86, 0, TAU); g.fill();
      g.beginPath(); g.arc(x + 20, 230, 60, 0, TAU); g.fill();
      g.restore();
      // 标题
      if (m.t2) {
        txt(g, m.t, x + 16, 30, m.ts, m.ink, { align: 'left', weight: 800, font: EN, spacing: 3 });
        txt(g, m.t2, x + 15, 68, m.t2s, m.ink, { align: 'left', weight: 800 });
      } else {
        txt(g, m.t, x + 15, 42, m.ts, m.ink, { align: 'left', weight: 800, spacing: 2 });
      }
      // 期号 pill
      fillRR(g, x + 158, 12, 56, 24, 12, m.ac);
      txt(g, m.issue, x + 186, 25, 15, m.bg, { weight: 800, font: JP });
      // 主视觉
      magMotif(g, m, x + 112, 148);
      // 封面字
      g.fillStyle = rgba(m.ink, 0.86);
      g.fillRect(x + 14, 202, 6, 16);
      txt(g, m.line, x + 26, 211, 15, m.ink, { align: 'left', weight: 700 });
      txt(g, '¥' + m.price, x + 14, 229, 14, m.ink, { align: 'left', weight: 800, font: EN });
      // 条形码
      for (let k = 0; k < 9; k++) { g.fillStyle = rgba(m.ink, 0.75); g.fillRect(x + 176 + k * 4, 214 + (k % 2), k % 3 === 0 ? 2.5 : 1.5, 16); }
      g.restore();
      // 书脊/缝隙阴影
      g.fillStyle = lin(g, x, 0, x + 16, 0, [[0, 'rgba(30,20,10,0.42)'], [1, 'rgba(30,20,10,0)']]); g.fillRect(x, 0, 16, h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 16, 0, 2, h);
    }
  }, { clamp: true });
}

// ---------------- 纹理：冰柜内雪糕盒（俯视） ----------------
function iceCreamTex() {
  const packs = [
    ['いちご', '#ff8fb1', '#fff0f4', 'bar'], ['ソーダ', '#5bc0eb', '#eafaff', 'bar'], ['バニラ', '#fff0c9', '#8a5a2a', 'cup'],
    ['チョコ', '#7a4a2e', '#ffe9c9', 'bar'], ['抹茶', '#7fb069', '#f4ffe8', 'cup'], ['あずき', '#b64a55', '#ffe8dc', 'cup'],
    ['レモン', '#ffe066', '#7a5a1a', 'bar'], ['みかん', '#ffa94d', '#fff3dc', 'bar'], ['ラムネ', '#8fd6f0', '#14506e', 'cup'],
    ['クッキー', '#e8c48a', '#5a3418', 'bar'], ['メロン', '#b7e07a', '#3e6420', 'cup'], ['ココア', '#c98f6a', '#fff0dc', 'cup'],
    ['マンゴー', '#ffc857', '#8a4a00', 'bar'], ['ぶどう', '#9b7fd1', '#f3ecff', 'bar'], ['ミルク', '#fbf7ee', '#3b7ab0', 'cup'],
    ['キャラメル', '#d9a066', '#fff3dc', 'bar'], ['ゆず', '#f2e37a', '#5a6a1a', 'cup'], ['ピーチ', '#ffb3a7', '#fff0ea', 'bar'],
    ['コーヒー', '#8a6a52', '#fff0dc', 'cup'], ['あんみつ', '#f0d2a0', '#7a2a2a', 'cup'],
    ['パイン', '#ffe066', '#2a7a2a', 'bar'], ['ミント', '#8fe0c8', '#0e5a4a', 'cup'],
    ['ざくろ', '#e0566e', '#fff0ea', 'bar'], ['黒ごま', '#5a5148', '#ffe9c9', 'cup'],
  ];
  return canvasTex(480, 720, (g, w, h) => {
    g.fillStyle = '#eaf6ff'; g.fillRect(0, 0, w, h);
    // 内胆冷光
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, 'rgba(255,255,255,0.6)'], [1, 'rgba(160,215,255,0.35)']]); g.fillRect(0, 0, w, h);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      const p = packs[r * 4 + c];
      const x = c * 120 + 8, y = r * 120 + 8, cw = 104, ch = 104;
      // 包装
      g.fillStyle = 'rgba(30,60,90,0.18)'; fillRR(g, x + 3, y + 5, cw, ch, 14, 'rgba(30,60,90,0.18)');
      g.fillStyle = p[1]; fillRR(g, x, y, cw, ch, 14, p[1]);
      g.fillStyle = 'rgba(255,255,255,0.22)'; fillRR(g, x + 6, y + 6, cw - 12, 26, 8, 'rgba(255,255,255,0.22)');
      g.strokeStyle = rgba(p[2], 0.85); g.lineWidth = 3; roundRect(g, x + 3, y + 3, cw - 6, ch - 6, 12); g.stroke();
      // 小图标
      const icx = x + 30, icy = y + 58;
      if (p[3] === 'bar') {
        g.fillStyle = '#e8c48a'; fillRR(g, icx - 5, icy + 10, 10, 28, 4, '#e8c48a');
        fillRR(g, icx - 16, icy - 28, 32, 44, 12, p[2]);
      } else {
        g.fillStyle = p[2]; g.beginPath(); g.moveTo(icx - 18, icy - 14); g.lineTo(icx + 18, icy - 14); g.lineTo(icx + 12, icy + 28); g.lineTo(icx - 12, icy + 28); g.closePath(); g.fill();
        g.beginPath(); g.arc(icx, icy - 26, 15, 0, TAU); g.fill();
        g.fillStyle = p[1]; g.beginPath(); g.arc(icx, icy - 26, 6, 0, TAU); g.fill();
      }
      // 文案
      txt(g, p[0], x + cw - 10, y + 44, p[0].length > 3 ? 24 : 27, p[2], { align: 'right', weight: 800 });
      txt(g, 'AMAYADORI', x + 10, y + 20, 10, p[2], { align: 'left', weight: 800, font: EN, spacing: 1.5 });
      txt(g, 'ICE', x + cw - 12, y + 20, 11, p[2], { align: 'right', weight: 800, font: EN });
      g.fillStyle = p[2]; fillRR(g, x + 12, y + ch - 24, 58, 15, 7, p[2]);
      txt(g, '¥120', x + 41, y + ch - 16, 11, p[1], { weight: 800, font: EN });
    }
    // 分隔条
    g.fillStyle = '#d7ebf7';
    for (let c = 1; c < 4; c++) g.fillRect(c * 120 - 4, 0, 8, h);
    for (let r = 1; r < 6; r++) g.fillRect(0, r * 120 - 3, w, 6);
    g.strokeStyle = '#b6d4e6'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  }, { clamp: true });
}

// ---------------- 纹理：右墙菜单灯箱 ----------------
function menuTex() {
  return canvasTex(1024, 440, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#fff9ea'], [1, '#f7ecd4']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#0e6a64'; g.fillRect(0, 0, w, 92);
    g.fillStyle = '#f08a3c'; g.fillRect(0, 92, w, 8);
    drawIcon(g, 'coffee', 62, 48, 24, '#ffe6b8');
    txt(g, 'AMAYADORI CAFE & HOT SNACK', 116, 38, 34, '#fff7e6', { align: 'left', weight: 800, font: EN, spacing: 2 });
    txt(g, 'あまやどりマート 店内メニュー', 118, 72, 21, '#ffe6b8', { align: 'left', weight: 700, spacing: 2 });
    const col = (x, title, colr, rows) => {
      txt(g, title, x, 136, 27, colr, { align: 'left', weight: 800, spacing: 3 });
      g.fillStyle = colr; g.fillRect(x, 156, 420, 3);
      rows.forEach((r, i) => {
        const y = 194 + i * 56;
        g.fillStyle = i % 2 ? 'rgba(14,106,100,0.06)' : 'rgba(255,255,255,0.5)'; g.fillRect(x, y - 22, 426, 46);
        g.beginPath(); g.arc(x + 16, y, 8, 0, TAU); g.fillStyle = r[2] || colr; g.fill();
        txt(g, r[0], x + 36, y, 30, '#3a3128', { align: 'left', weight: 700 });
        txt(g, r[1], x + 418, y, 32, '#d9482f', { align: 'right', weight: 800, font: EN });
      });
    };
    col(44, 'DRINK  ドリンク', '#0b6f63', [['ブレンドコーヒー', '120円', '#6b4226'], ['カフェラテ', '180円', '#c98f6a'], ['抹茶ラテ', '200円', '#7fb069'], ['ココア', '180円', '#8a5a3c']]);
    col(548, 'HOT SNACK  &  おでん', '#c9541f', [['からあげ（5個）', '220円', '#e3a13c'], ['コロッケ', '120円', '#d9a066'], ['肉まん', '160円', '#fff0dc'], ['おでん 各種', '100円〜', '#c9541f']]);
    txt(g, '※ 価格はすべて税込です ／ 店内でお召し上がりいただけます', 44, 408, 20, '#8a7a5c', { align: 'left', weight: 700 });
    g.strokeStyle = '#0e6a64'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  }, { clamp: true });
}

// ---------------- 纹理：员工门牌 / 储物柜 / 自动门贴 / 地面导视 ----------------
function lockerTex() {
  return canvasTex(256, 456, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, h, [[0, '#d3ded8'], [1, '#b9c8c2']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8fa39c'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    // 通风百叶
    g.fillStyle = '#7c918b';
    for (let i = 0; i < 7; i++) fillRR(g, 48 + (i % 2) * 10, 38 + i * 22, w - 96 - (i % 2) * 20, 9, 4, '#7c918b');
    // 标签
    fillRR(g, 66, 208, w - 132, 52, 8, '#fbf6e6', '#a89e86', 3);
    txt(g, 'STAFF', w / 2, 227, 24, '#0e6a64', { weight: 800, font: EN, spacing: 3 });
    txt(g, 'のみもの', w / 2, 247, 13, '#7a6a50', { weight: 700 });
    // 把手
    fillRR(g, 204, 292, 14, 80, 7, '#4a5a56');
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(207, 296, 3, 72);
    // 编号
    txt(g, '01', 44, 428, 18, '#6a7c77', { align: 'left', weight: 800, font: EN });
    // 高光
    g.fillStyle = lin(g, 0, 0, w, 0, [[0, 'rgba(255,255,255,0.3)'], [0.3, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, w, h);
  }, { clamp: true });
}

function staffPlateTex() {
  return canvasTex(512, 224, (g, w, h) => {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9541f'; g.lineWidth = 10; g.strokeRect(7, 7, w - 14, h - 14);
    txt(g, 'STAFF ONLY', 256, 78, 66, '#2a3540', { weight: 800, font: EN, spacing: 4 });
    g.fillStyle = '#e8483f'; g.fillRect(52, 118, w - 104, 4);
    txt(g, '関係者以外立入禁止', 256, 158, 44, '#c9342c', { weight: 800, spacing: 2 });
    txt(g, 'AMAYADORI MART ／ あまやどりマート', 256, 200, 19, '#8a7a5c', { weight: 700, spacing: 1 });
  }, { clamp: true });
}

function autoDoorTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.beginPath(); g.arc(256, 256, 246, 0, TAU); g.fillStyle = 'rgba(12,94,86,0.94)'; g.fill();
    g.beginPath(); g.arc(256, 256, 224, 0, TAU); g.fillStyle = '#fffdf4'; g.fill();
    g.strokeStyle = '#0e6a64'; g.lineWidth = 8; g.beginPath(); g.arc(256, 256, 214, 0, TAU); g.stroke();
    // 左右箭头
    g.fillStyle = '#f08a3c';
    g.beginPath(); g.moveTo(62, 256); g.lineTo(112, 222); g.lineTo(112, 244); g.lineTo(146, 244); g.lineTo(146, 268); g.lineTo(112, 268); g.lineTo(112, 290); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(450, 256); g.lineTo(400, 222); g.lineTo(400, 244); g.lineTo(366, 244); g.lineTo(366, 268); g.lineTo(400, 268); g.lineTo(400, 290); g.closePath(); g.fill();
    txt(g, '自動ドア', 256, 214, 86, '#0e6a64', { weight: 800, spacing: 2 });
    txt(g, 'AUTOMATIC DOOR', 256, 292, 30, '#0e6a64', { weight: 800, font: EN, spacing: 4 });
    txt(g, 'ゆっくり お通りください', 256, 356, 30, '#7a6a50', { weight: 700 });
    // 小脚印
    g.fillStyle = '#f08a3c';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(256 + s * 24, 412, 12, 18, s * 0.2, 0, TAU); g.fill(); g.beginPath(); g.ellipse(256 + s * 24, 438, 9, 9, 0, 0, TAU); g.fill(); }
  }, { clamp: true });
}

function cautionTex() {
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    fillRR(g, 6, 6, w - 12, h - 12, 24, '#ffd23f');
    g.save(); roundRect(g, 6, 6, w - 12, h - 12, 24); g.clip();
    g.fillStyle = '#2a2a2a';
    for (let i = -8; i < 20; i++) { g.beginPath(); g.moveTo(i * 44, 0); g.lineTo(i * 44 + 20, 0); g.lineTo(i * 44 - 14, 28); g.lineTo(i * 44 - 34, 28); g.closePath(); g.fill(); g.beginPath(); g.moveTo(i * 44, 228); g.lineTo(i * 44 + 20, 228); g.lineTo(i * 44 - 14, 256); g.lineTo(i * 44 - 34, 256); g.closePath(); g.fill(); }
    g.restore();
    fillRR(g, 30, 40, w - 60, h - 80, 16, '#ffd23f', '#2a2a2a', 5);
    // 滑倒小人
    g.save(); g.translate(94, 128);
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(8, -44, 18, 0, TAU); g.fill();
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 13; g.lineCap = 'round';
    g.beginPath(); g.moveTo(2, -22); g.lineTo(-10, 16); g.lineTo(-34, 44); g.stroke();
    g.beginPath(); g.moveTo(-8, 12); g.lineTo(24, 22); g.lineTo(40, 8); g.stroke();
    g.beginPath(); g.moveTo(-2, -18); g.lineTo(-34, -30); g.stroke();
    g.beginPath(); g.moveTo(-2, -18); g.lineTo(30, -34); g.stroke();
    g.restore();
    txt(g, '足元注意', 316, 106, 82, '#1e1e1e', { weight: 800, spacing: 2 });
    txt(g, 'CAUTION  WET FLOOR', 316, 164, 27, '#3a3a3a', { weight: 800, font: EN, spacing: 4 });
    txt(g, '雨の日は すべりやすくなっています', 316, 198, 21, '#4a4a4a', { weight: 700 });
  }, { clamp: true });
}

function footTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // 一圈虚线圆角框
    g.save(); g.setLineDash([22, 16]); g.strokeStyle = 'rgba(14,106,100,0.85)'; g.lineWidth = 10; roundRect(g, 22, 22, w - 44, h - 44, 70); g.stroke(); g.restore();
    const foot = (x, y, rot, color) => {
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = color;
      g.beginPath(); g.ellipse(0, -30, 34, 56, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(0, 46, 26, 30, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-10, -40, 8, 20, 0, 0, TAU); g.fill();
      g.restore();
    };
    foot(178, 178, -0.14, '#1f9a8c');
    foot(338, 196, 0.14, '#f08a3c');
    txt(g, 'こちらで', 256, 372, 56, '#0e6a64', { weight: 800, spacing: 4 });
    txt(g, 'お待ちください', 256, 438, 46, '#0e6a64', { weight: 800, spacing: 2 });
  }, { clamp: true });
}

function arrowTex() {
  return canvasTex(560, 200, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    fillRR(g, 8, 24, 470, 152, 76, '#0e6a64', '#fffdf4', 8);
    g.beginPath(); g.moveTo(462, 100); g.lineTo(548, 100); g.lineTo(514, 58); g.lineTo(514, 82); g.lineTo(462, 82); g.lineTo(462, 118); g.lineTo(514, 118); g.lineTo(514, 142); g.closePath(); g.fillStyle = '#f08a3c'; g.fill(); g.strokeStyle = '#fffdf4'; g.lineWidth = 5; g.stroke();
    txt(g, 'レジ', 150, 100, 78, '#fffdf4', { weight: 800, spacing: 6 });
    txt(g, 'REGISTER', 350, 88, 28, '#ffe6b8', { weight: 800, font: EN, spacing: 3 });
    txt(g, 'こちらへ', 350, 122, 28, '#ffe6b8', { weight: 700, spacing: 2 });
  }, { clamp: true });
}

// ---------------- 收银台前板 / 端头 / 设备屏幕等小纹理 ----------------
function counterFrontTex() {
  return canvasTex(1024, 760, (g, w, h) => {
    g.fillStyle = '#f6eedb'; g.fillRect(0, 0, w, h);
    // 顶部青绿品牌带
    g.fillStyle = lin(g, 0, 0, 0, 210, [[0, '#12817a'], [1, '#0b5a55']]); g.fillRect(0, 0, w, 210);
    g.fillStyle = '#f08a3c'; g.fillRect(0, 210, w, 16);
    // 装饰小圆
    for (let i = 0; i < 30; i++) { g.fillStyle = i % 3 === 0 ? 'rgba(255,209,102,0.75)' : 'rgba(255,247,230,0.28)'; g.beginPath(); g.arc(26 + i * 34, 28, 5, 0, TAU); g.fill(); }
    txt(g, 'あまやどりマート', 52, 100, 70, '#fff7e6', { align: 'left', weight: 800, spacing: 4 });
    txt(g, 'AMAYADORI MART', 56, 166, 30, '#ffe6b8', { align: 'left', weight: 800, font: EN, spacing: 6 });
    drawIcon(g, 'bento', 920, 104, 42, '#fff7e6');
    // 中部奶油区：レジ
    txt(g, 'レジ', 140, 420, 176, '#0e6a64', { weight: 800, spacing: 8 });
    txt(g, 'REGISTER', 500, 352, 56, '#0e6a64', { weight: 800, font: EN, spacing: 6, align: 'left' });
    txt(g, 'お会計は こちら', 504, 438, 50, '#c9541f', { weight: 800, spacing: 3, align: 'left' });
    // 咖啡图标 + 说明
    g.save(); g.translate(862, 440); g.beginPath(); g.arc(0, 0, 88, 0, TAU); g.fillStyle = '#ffe6c2'; g.fill(); g.strokeStyle = '#f08a3c'; g.lineWidth = 8; g.stroke(); drawIcon(g, 'coffee', 0, 4, 44, '#7a4a2e'); g.restore();
    // 橙色条 + 底部
    g.fillStyle = '#f08a3c'; g.fillRect(0, 592, w, 20);
    g.fillStyle = '#0e6a64'; g.fillRect(0, 612, w, 148);
    txt(g, 'いつも ありがとうございます  ／  雨の日も あまやどり', 512, 686, 40, '#fff7e6', { weight: 700, spacing: 3 });
    // 轻微磨损/高光
    g.fillStyle = lin(g, 0, 0, w, 0, [[0, 'rgba(255,255,255,0.16)'], [0.3, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.08)']]); g.fillRect(0, 0, w, h);
  }, { clamp: true });
}

function counterEndTex() {
  return canvasTex(512, 552, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#12817a'], [1, '#0b5a55']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#f08a3c'; g.fillRect(0, 0, w, 14);
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? 'rgba(255,247,230,0.3)' : 'rgba(255,209,102,0.75)'; g.beginPath(); g.arc(28 + i * 36, 40, 5, 0, TAU); g.fill(); }
    txt(g, 'レジ', 256, 180, 150, '#fff7e6', { weight: 800, spacing: 10 });
    txt(g, 'REGISTER', 256, 290, 42, '#ffe6b8', { weight: 800, font: EN, spacing: 8 });
    g.fillStyle = '#f08a3c'; g.fillRect(90, 330, w - 180, 8);
    // 咖啡 & 热食圆标
    for (const [i, ic] of ['coffee', 'hot', 'oden'].entries()) {
      const x = 136 + i * 120;
      g.beginPath(); g.arc(x, 400, 42, 0, TAU); g.fillStyle = 'rgba(255,247,230,0.16)'; g.fill();
      g.strokeStyle = 'rgba(255,247,230,0.7)'; g.lineWidth = 4; g.stroke();
      drawIcon(g, ic, x, 402, 22, '#fff7e6');
    }
    txt(g, 'あまやどりマート', 256, 488, 34, '#fff7e6', { weight: 800, spacing: 5 });
    txt(g, 'AMAYADORI MART', 256, 526, 20, '#ffe6b8', { weight: 700, font: EN, spacing: 4 });
  }, { clamp: true });
}

function coffeePanelTex() {
  return canvasTex(512, 300, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#4a3126'], [1, '#2e1d16']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c99a62'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    txt(g, 'AMAYADORI', 36, 52, 26, '#ffd9a2', { align: 'left', weight: 800, font: EN, spacing: 4 });
    txt(g, 'COFFEE', 36, 96, 58, '#fff4df', { align: 'left', weight: 800, font: EN, spacing: 4 });
    drawIcon(g, 'coffee', 442, 72, 34, '#ffd9a2');
    // 两个价格块
    fillRR(g, 34, 138, 200, 62, 12, '#ffd166');
    txt(g, 'HOT', 62, 170, 28, '#4a2c18', { weight: 800, font: EN });
    txt(g, '120円', 168, 170, 34, '#4a2c18', { weight: 800 });
    fillRR(g, 252, 138, 200, 62, 12, '#f08a3c');
    txt(g, 'ICE', 280, 170, 28, '#fff9ec', { weight: 800, font: EN });
    txt(g, '150円', 386, 170, 34, '#fff9ec', { weight: 800 });
    // 按钮
    const btn = [['R', '#e8483f'], ['L', '#f5c542'], ['S', '#5bc0eb'], ['M', '#37c98b']];
    btn.forEach((b, i) => { const x = 40 + i * 111; fillRR(g, x, 222, 94, 50, 12, b[1]); g.beginPath(); g.arc(x + 28, 247, 15, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill(); txt(g, b[0], x + 62, 248, 28, i === 1 ? '#5a3a1e' : '#ffffff', { weight: 800, font: EN }); });
    txt(g, 'セルフ式 ／ カップは左のスタックから', 256, 286, 15, 'rgba(255,244,223,0.7)', { weight: 700 });
  }, { clamp: true });
}

function coffeeSignTex() {
  return canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#fff9ea'], [1, '#ffe9c2']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a4a2e'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
    g.strokeStyle = '#c9541f'; g.lineWidth = 4; g.strokeRect(10, 18, w - 20, h - 36);
    drawIcon(g, 'coffee', 68, h / 2 + 2, 30, '#7a4a2e');
    txt(g, 'COFFEE', 232, h / 2 - 4, 70, '#5a3418', { weight: 800, font: EN, spacing: 4 });
    fillRR(g, 400, 42, 88, 76, 14, '#e8483f');
    txt(g, '120', 444, 74, 42, '#fff7e6', { weight: 800, font: EN });
    txt(g, '円', 444, 104, 22, '#fff7e6', { weight: 800 });
  }, { clamp: true });
}

function posTex() {
  return canvasTex(512, 360, (g, w, h) => {
    g.fillStyle = '#0c2b33'; g.fillRect(0, 0, w, h);
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#164a54'], [0.5, '#0c2b33'], [1, '#08232a']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b9a8c'; g.fillRect(0, 0, w, 46);
    txt(g, 'AMAYADORI POS', 20, 24, 22, '#eafff9', { align: 'left', weight: 800, font: EN, spacing: 3 });
    txt(g, 'レジ 1', w - 20, 24, 22, '#eafff9', { align: 'right', weight: 700 });
    txt(g, '合計', 30, 96, 34, '#8fe3d8', { align: 'left', weight: 700 });
    txt(g, '¥1,280', 480, 146, 82, '#fff7d6', { align: 'right', weight: 800, font: EN });
    g.fillStyle = 'rgba(143,227,216,0.25)'; g.fillRect(28, 190, w - 56, 2);
    txt(g, 'からあげ（5個）', 30, 224, 24, '#c9eee7', { align: 'left', weight: 700 });
    txt(g, '¥220', 480, 224, 24, '#fff7d6', { align: 'right', weight: 700, font: EN });
    txt(g, 'コーヒー HOT', 30, 260, 24, '#c9eee7', { align: 'left', weight: 700 });
    txt(g, '¥120', 480, 260, 24, '#fff7d6', { align: 'right', weight: 700, font: EN });
    txt(g, 'おでん 3点', 30, 296, 24, '#c9eee7', { align: 'left', weight: 700 });
    txt(g, '¥300', 480, 296, 24, '#fff7d6', { align: 'right', weight: 700, font: EN });
    for (let i = 0; i < 4; i++) { fillRR(g, 28 + i * 116, 322, 104, 24, 8, ['#f08a3c', '#2b9a8c', '#f5c542', '#e8483f'][i]); }
  }, { clamp: true });
}

function hotSignTex() {
  return canvasTex(768, 180, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, 0, [[0, '#d9482f'], [1, '#b2321f']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd166'; g.fillRect(0, h - 12, w, 12); g.fillRect(0, 0, w, 8);
    burst(g, 62, h / 2, 44, 32, 12, '#ffd166');
    drawIcon(g, 'hot', 62, h / 2 + 2, 20, '#8a2a14');
    txt(g, 'HOT SNACK', 128, h / 2 - 6, 64, '#fff7e6', { align: 'left', weight: 800, font: EN, spacing: 3 });
    txt(g, 'からあげ・コロッケ・肉まん', 132, h / 2 + 46, 23, '#ffe0a8', { align: 'left', weight: 700, spacing: 2 });
    fillRR(g, 606, 42, 136, 96, 18, '#fff7e6');
    txt(g, '揚げたて', 674, 74, 28, '#c9342c', { weight: 800 });
    txt(g, '220円〜', 674, 112, 28, '#c9342c', { weight: 800 });
  }, { clamp: true });
}

function odenSignTex() {
  return canvasTex(512, 200, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#d9482f'], [1, '#b32f1f']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd166'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
    g.strokeStyle = 'rgba(255,247,230,0.6)'; g.lineWidth = 4; g.strokeRect(14, 20, w - 28, h - 40);
    // 小锅图案
    g.save(); g.translate(84, 104);
    drawIcon(g, 'oden', 0, 0, 34, '#fff7e6');
    g.restore();
    txt(g, 'おでん', 280, 94, 96, '#fff7e6', { weight: 800, spacing: 8, stroke: '#8a2414', strokeWidth: 10 });
    txt(g, 'ODEN  ／  あったか ひとやすみ', 280, 160, 24, '#ffe0a8', { weight: 700, font: JP, spacing: 3 });
    dots(g, [[456, 42], [476, 60], [456, 78]], 5, '#ffe0a8');
  }, { clamp: true });
}

function categoryTex(kind) {
  const a = kind === 'A'
    ? { t: 'お菓子', s: 'SNACKS & SWEETS', bg: ['#ef5a4e', '#c9342c'], ac: '#ffd166', icon: 'snack' }
    : { t: 'カップめん・日用品', s: 'NOODLES & DAILY', bg: ['#12817a', '#0b5a55'], ac: '#ffd166', icon: 'reg' };
  return canvasTex(512, 208, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, h, [[0, a.bg[0]], [1, a.bg[1]]]); g.fillRect(0, 0, w, h);
    g.save(); g.globalAlpha = 0.12; g.fillStyle = '#ffffff'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 60, h); g.lineTo(i * 60 + 24, h); g.lineTo(i * 60 + 62, 0); g.lineTo(i * 60 + 38, 0); g.closePath(); g.fill(); } g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14);
    drawIcon(g, a.icon, 62, h / 2, 30, '#fff7e6');
    const size = a.t.length > 6 ? 48 : 76;
    txt(g, a.t, 280, 86, size, '#fff7e6', { weight: 800, spacing: 2, stroke: rgba(a.bg[1], 0.9), strokeWidth: 6 });
    txt(g, a.s, 280, 158, 24, a.ac, { weight: 800, font: EN, spacing: 4 });
  }, { clamp: true });
}

function promoPopTex(kind) {
  const pal = kind === 'A'
    ? { bg: '#fff3c4', ink: '#c9342c', ac: '#e8483f', badge: '新発売', l1: 'からあげ味', l2: 'スナック', price: '138円' }
    : { bg: '#e2f6ef', ink: '#0b5a55', ac: '#f08a3c', badge: 'おすすめ', l1: 'カップめん', l2: '2個でお得', price: '198円' };
  return canvasTex(384, 260, (g, w, h) => {
    g.fillStyle = pal.bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = pal.ink; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    burst(g, 86, 76, 66, 48, 12, pal.ac);
    g.save(); g.translate(86, 74); g.rotate(-0.14); txt(g, pal.badge, 0, 0, pal.badge.length > 3 ? 26 : 32, '#fff7e6', { weight: 800 }); g.restore();
    txt(g, pal.l1, 246, 70, 44, pal.ink, { weight: 800, spacing: 2 });
    txt(g, pal.l2, 246, 122, 40, pal.ink, { weight: 800, spacing: 2 });
    g.fillStyle = pal.ac; g.fillRect(34, 164, w - 68, 5);
    txt(g, pal.price, 264, 200, 58, '#d9482f', { weight: 800, font: EN });
    txt(g, 'AMAYADORI', 74, 220, 16, pal.ink, { weight: 800, font: EN, spacing: 2 });
    drawIcon(g, kind === 'A' ? 'snack' : 'oden', 48, 196, 20, pal.ink);
  }, { clamp: true });
}

function buntingTex() {
  return canvasTex(1024, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,247,230,0.8)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 10); g.quadraticCurveTo(w / 2, 34, w, 10); g.stroke();
    const cols = ['#f08a3c', '#ffd166', '#2b9a8c', '#ff8fb1', '#e8483f', '#5bc0eb'];
    for (let i = 0; i < 12; i++) {
      const x = 24 + i * 84;
      const y0 = 12 + Math.sin((i + 0.5) / 12 * Math.PI) * 22;
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 62, y0); g.lineTo(x + 31, y0 + 58); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(x + 6, y0 + 2); g.lineTo(x + 24, y0 + 2); g.lineTo(x + 31, y0 + 40); g.closePath(); g.fill();
    }
  }, { clamp: true });
}

// ---------------- 室内补丁：冰柜贴纸 / 立牌 / 地垫 / 杂志牌 / 蒸汽 ----------------
function iceStickerTex() {
  return canvasTex(512, 360, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    fillRR(g, 8, 8, w - 16, h - 16, 40, '#e9f8ff', '#3b8fb5', 10);
    g.save(); roundRect(g, 8, 8, w - 16, h - 16, 40); g.clip();
    g.fillStyle = lin(g, 0, 0, 0, 108, [[0, '#4fb6e4'], [1, '#2f8fbd']]); g.fillRect(0, 0, w, 108);
    g.restore();
    txt(g, 'ICE CREAM', 256, 56, 46, '#ffffff', { weight: 800, font: EN, spacing: 6 });
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(66, 186); g.rotate(i * Math.PI / 3); g.strokeStyle = '#5bc0eb'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.stroke(); g.restore();
    }
    txt(g, 'アイス', 262, 186, 108, '#146a96', { weight: 800, spacing: 6, stroke: '#ffffff', strokeWidth: 12 });
    txt(g, 'つめた〜い ごほうび', 256, 270, 32, '#3b8fb5', { weight: 700, spacing: 3 });
    fillRR(g, 138, 298, 236, 46, 23, '#ff8fb1');
    txt(g, '100円〜 各種', 256, 322, 28, '#fffdf4', { weight: 800 });
  }, { clamp: true });
}

function standeeTex() {
  return canvasTex(400, 600, (g, w, h) => {
    g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0e6a64'; g.fillRect(0, 0, w, 132);
    g.fillStyle = '#f08a3c'; g.fillRect(0, 132, w, 14);
    txt(g, 'お会計は', 200, 54, 48, '#fff7e6', { weight: 800, spacing: 6 });
    txt(g, 'こちら', 200, 102, 42, '#ffd166', { weight: 800, spacing: 8 });
    g.save(); g.translate(200, 300);
    g.fillStyle = '#f08a3c'; g.strokeStyle = '#c9541f'; g.lineWidth = 7; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-108, -24); g.lineTo(42, -24); g.lineTo(42, -72); g.lineTo(128, 0); g.lineTo(42, 72); g.lineTo(42, 24); g.lineTo(-108, 24); g.closePath(); g.fill(); g.stroke();
    g.restore();
    txt(g, 'レジ', 200, 462, 92, '#0e6a64', { weight: 800, spacing: 10 });
    txt(g, 'REGISTER', 200, 530, 26, '#7a6a50', { weight: 800, font: EN, spacing: 6 });
    g.fillStyle = '#f08a3c'; g.fillRect(60, 566, w - 120, 8);
  }, { clamp: true });
}

function magHeaderTex() {
  return canvasTex(512, 180, (g, w, h) => {
    g.fillStyle = '#0e6a64'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f08a3c'; g.fillRect(0, h - 16, w, 16);
    g.strokeStyle = 'rgba(255,247,230,0.55)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 34);
    txt(g, '雑誌・コミック', 256, 68, 62, '#fff7e6', { weight: 800, spacing: 4 });
    txt(g, 'MAGAZINES  &  BOOKS', 256, 126, 26, '#ffd166', { weight: 800, font: EN, spacing: 5 });
  }, { clamp: true });
}

function matTex() {
  return canvasTex(512, 256, (g, w, h) => {
    fillRR(g, 4, 4, w - 8, h - 8, 26, '#0d4d4a', '#f08a3c', 10);
    g.strokeStyle = 'rgba(255,247,230,0.45)'; g.lineWidth = 4; g.setLineDash([14, 10]); roundRect(g, 26, 26, w - 52, h - 52, 16); g.stroke(); g.setLineDash([]);
    txt(g, 'WELCOME', 256, 96, 78, '#fff7e6', { weight: 800, font: EN, spacing: 8 });
    txt(g, 'いらっしゃいませ  ／  あまやどりマート', 256, 180, 32, '#ffd166', { weight: 700, spacing: 3 });
  }, { clamp: true });
}

function steamTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,250,240,0.9)'); gr.addColorStop(0.45, 'rgba(255,246,232,0.4)'); gr.addColorStop(1, 'rgba(255,246,232,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function bottleGeo() {
  const pts = [[0, 0], [0.40, 0], [0.5, 0.06], [0.5, 0.58], [0.36, 0.76], [0.31, 0.82], [0.31, 0.91], [0.35, 0.92], [0.35, 1.0], [0, 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 10);
}
function onigiriGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.quadraticCurveTo(0.44, 0.5, 0, 1); s.quadraticCurveTo(-0.44, 0.5, -0.5, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -0.5);
  return geo;
}

function magHeaderTex2() {
  return canvasTex(512, 180, (g, w, h) => {
    fillRR(g, 0, 0, w, h, 0, '#fff7e6', '#0e6a64', 10);
    g.fillStyle = '#f08a3c'; g.fillRect(0, h - 26, w, 26);
    txt(g, '新刊入荷', 256, 66, 74, '#0e6a64', { weight: 800, spacing: 8 });
    txt(g, 'NEW ARRIVALS  ／  雨の日も読書日和', 256, 128, 27, '#c9541f', { weight: 700, spacing: 2 });
  }, { clamp: true });
}

function clockTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.beginPath(); g.arc(128, 128, 122, 0, Math.PI * 2); g.fillStyle = '#0e6a64'; g.fill();
  g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.fillStyle = '#fffaf0'; g.fill();
  g.strokeStyle = '#1c2a2c';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 9 : 5;
    g.beginPath(); g.moveTo(128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82); g.lineTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.stroke();
  }
  g.strokeStyle = '#1c2a2c'; g.lineCap = 'round';
  g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 40, 128 - 42); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 56, 128 - 46); g.stroke();
  g.strokeStyle = '#f08a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 18, 128 + 74); g.stroke();
  g.fillStyle = '#f08a3c'; g.beginPath(); g.arc(128, 128, 10, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function bentoBannerTex() {
  return canvasTex(960, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#e6782e'); gr.addColorStop(1, '#f0903e');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,247,230,0.16)'; g.fillRect(0, 0, w, 26);
    g.fillStyle = '#fff7e6'; g.fillRect(0, h - 22, w, 10);
    // 图标：饭团
    g.beginPath(); g.arc(106, 120, 74, 0, Math.PI * 2); g.fillStyle = '#fff7e6'; g.fill();
    g.beginPath(); g.moveTo(106, 72); g.quadraticCurveTo(152, 142, 158, 166); g.lineTo(54, 166); g.quadraticCurveTo(60, 142, 106, 72); g.closePath(); g.fillStyle = '#fffaf0'; g.fill();
    g.fillStyle = '#1c2a2c'; g.fillRect(78, 134, 56, 36);
    txt(g, 'お弁当・おにぎり', 212, 108, 76, '#fffaf0', { weight: 800, align: 'left', spacing: 2, stroke: '#b1501a', strokeWidth: 8 });
    txt(g, 'BENTO  &  ONIGIRI  ／  DELI', 216, 190, 36, '#ffe6a8', { weight: 800, align: 'left', font: EN, spacing: 5 });
    txt(g, 'できたて', 884, 70, 32, '#fffaf0', { weight: 800, spacing: 3 });
    txt(g, 'あまやどり', 884, 112, 28, '#ffe6a8', { weight: 700, spacing: 2 });
  }, { clamp: true });
}

export function buildInterior(ctx) {
  const g = new THREE.Group();
  g.name = 'interior';
  ctx.root.add(g);
  ctx.refs.interior = g;
  const rnd = mulberry32(20261215);

  // ===================== 材质与快捷函数 =====================
  const M = {
    teal: toon(0x0e6a64), tealD: toon(0x0a4f4c), tealM: toon(0x14615d), tealL: toon(0x2b9a8c),
    orange: toon(0xf08a3c), orangeD: toon(0xd96f25),
    cream: toon(0xf6efe0), cream2: toon(0xe6dbc4), white: toon(0xfbf8f0),
    wood: toon(0xc99a63), woodL: toon(0xe6cda4), woodD: toon(0x9a6c40),
    dark: toon(0x2c383e), dark2: toon(0x1c252b), steel: toon(0xc8d2d6), steelD: toon(0x8c9aa0),
    red: toon(0xe8483f), yellow: toon(0xf5c542),
  };
  const B = (mat, w, h, d, x, y, z, o) => addBox(g, w, h, d, mat, x, y, z, o);
  const PL = (mat, w, h, x, y, z, o) => addPlane(g, w, h, mat, x, y, z, o);
  const CY_ = (mat, r, h, x, y, z, o) => addCyl(g, r, h, mat, x, y, z, o);
  const SP = (mat, r, x, y, z, o) => addSphere(g, r, mat, x, y, z, o);

  // ===================== 实例收集器 =====================
  const lists = { box: [], cyl: [], cup: [], bot: [], tri: [], sph: [], glass: [], lit: [] };
  const P = (t, c, x, y, z, sx, sy, sz, o) => lists[t].push({ c, x, y, z, sx, sy, sz, rx: (o && o.rx) || 0, ry: (o && o.ry) || 0, rz: (o && o.rz) || 0 });
  const iBox = (c, x, y, z, w, h, d, o) => P('box', c, x, y, z, w, h, d, o);
  const iCyl = (c, x, y, z, d, h, o) => P('cyl', c, x, y, z, d, h, d, o);
  const iCup = (c, x, y, z, d, h, o) => P('cup', c, x, y, z, d, h, d, o);
  const iBot = (c, x, y, z, d, h, o) => P('bot', c, x, y, z, d, h, d, o);
  const iSph = (c, x, y, z, d, h, o) => P('sph', c, x, y, z, d, h || d, d, o);
  const iTri = (c, x, y, z, w, h, d, o) => P('tri', c, x, y, z, w, h, d, o);
  const iGlass = (x, y, z, w, h, d) => lists.glass.push({ x, y, z, w, h, d });
  const iLit = (c, x, y, z, w, h, d) => lists.lit.push({ c, x, y, z, sx: w, sy: h, sz: d });
  const pal = (arr) => arr[Math.floor(rnd() * arr.length)];

  // ===================== 1. 地板 / 内墙 / 天花 =====================
  PL(toon(0xffffff, { map: floorTex() }), IW, ID, CX, FY, CZ, { flat: true });
  PL(toon(0xffffff, { map: wallTex(4.84) }), IW - 0.01, IH, CX, FY + IH / 2, Z0 + 0.014);
  PL(toon(0xffffff, { map: wallTex(3.22) }), ID, IH, X0 + 0.014, FY + IH / 2, CZ, { ry: Math.PI / 2 });
  PL(toon(0xffffff, { map: wallTex(3.22) }), ID, IH, X1 - 0.014, FY + IH / 2, CZ, { ry: -Math.PI / 2 });
  PL(basic(0xffffff, { map: ceilTex() }), IW, ID, CX, CY - 0.008, CZ, { rx: Math.PI / 2 });

  // 地板暖光光斑
  for (const [px, pz, sz, op] of [[-1.7, -0.85, 1.8, 0.18], [0.25, -0.72, 2.1, 0.2], [1.45, -1.3, 1.5, 0.18], [-1.95, -1.62, 1.3, 0.16], [-1.9, 0.02, 1.2, 0.16], [-0.3, -1.62, 1.7, 0.14]]) {
    addLightPool(g, px, FY + 0.005, pz, sz, sz * 0.8, 0xffdfae, op, { renderOrder: 3 });
  }

  // ===================== 2. 天花灯板 / 吊挂分区灯箱 =====================
  const panelPos = [[-1.86, -2.24], [-1.86, -0.86], [-0.18, -2.24], [-0.18, -0.86], [1.46, -2.12], [1.46, -0.72]];
  for (const [px, pz] of panelPos) {
    PL(basic(0xfff7e6), 0.84, 0.36, px, CY - 0.024, pz, { rx: Math.PI / 2 });
    B(toon(0xded4bf), 0.92, 0.02, 0.44, px, CY - 0.018, pz, { outline: false });
    addGlow(g, px, CY - 0.14, pz, 1.2, 0xffe2b4, 0.22);
  }

  const hangSigns = [
    { x: -1.86, z: -2.22, w: 0.86, h: 0.30, tex: wideBannerTex({ bg: [[0, '#0f8078'], [1, '#0a5753']], ink: '#fff8e8', iconBg: '#ffd166', icon: 'drink', title: 'ドリンク', titleSize: 70, sub: 'COLD DRINKS', subInk: '#ffe6b8', subSize: 36, accent: '#f08a3c' }) },
    { x: -0.18, z: -2.22, w: 0.86, h: 0.30, tex: wideBannerTex({ bg: [[0, '#f08a3c'], [1, '#d96f25']], ink: '#fffaf0', iconBg: '#fff8e8', icon: 'bento', title: 'お弁当', titleSize: 70, sub: 'BENTO & ONIGIRI', subInk: '#fff1d6', subSize: 38, accent: '#ffd166' }) },
    { x: -0.98, z: -1.72, w: 0.80, h: 0.28, tex: wideBannerTex({ bg: [[0, '#fff8e8'], [1, '#ffeccb']], ink: '#8a4f22', iconBg: '#ffd166', icon: 'snack', title: 'お菓子', titleSize: 70, sub: 'SNACK & SWEETS', subInk: '#b06a35', subSize: 36, accent: '#2b9a8c', edge: '#e0a25e' }) },
    { x: 1.48, z: -1.46, w: 0.80, h: 0.28, tex: wideBannerTex({ bg: [[0, '#123f3c'], [1, '#0a2c2a']], ink: '#fff4d8', iconBg: '#ffd166', icon: 'reg', title: 'レジ', titleSize: 80, sub: 'REGISTER', subInk: '#ffe6b8', subSize: 42, accent: '#f08a3c' }) },
  ];
  for (const s of hangSigns) {
    PL(basic(0xffffff, { map: s.tex }), s.w, s.h, s.x, 2.40, s.z);
    B(toon(0x1f5a55), s.w + 0.035, s.h + 0.035, 0.024, s.x, 2.40, s.z - 0.016, { threshold: 30 });
    CY_(M.steelD, 0.006, 0.24, s.x - s.w * 0.36, 2.70, s.z - 0.01, { seg: 6 });
    CY_(M.steelD, 0.006, 0.24, s.x + s.w * 0.36, 2.70, s.z - 0.01, { seg: 6 });
  }
  // 窗顶小吊旗
  PL(basic(0xffffff, { map: buntingTex(), transparent: true, depthWrite: false, alphaTest: 0.05 }), 2.3, 0.21, -1.38, 2.62, 0.28, { renderOrder: 5 });

  // ===================== 3. 背墙左：4 门饮料冷柜 =====================
  {
    const x0 = -2.68, x1 = -0.38, cx = (x0 + x1) / 2, w = x1 - x0; // 2.30
    B(M.tealD, w, 2.08, 0.09, cx, 1.22, -2.835);                 // 背体
    B(M.tealD, w, 0.26, 0.50, cx, 0.31, -2.63);                  // 底墩 y0.18..0.44
    B(M.teal, w, 0.20, 0.50, cx, 2.16, -2.63);                   // 上檐 y2.06..2.26
    B(M.tealD, 0.05, 1.62, 0.50, x0 + 0.025, 1.25, -2.63);       // 左侧
    B(M.tealD, 0.05, 1.62, 0.50, x1 - 0.025, 1.25, -2.63);       // 右侧
    PL(basic(0xeaf6ff), w - 0.10, 1.56, cx, 1.25, -2.786);       // 冷白背板
    B(M.orange, w + 0.02, 0.03, 0.515, cx, 2.045, -2.628);       // 橙色腰线
    B(M.teal, w + 0.03, 0.26, 0.54, cx, 2.39, -2.61);            // 顶灯箱壳 y2.26..2.52
    PL(basic(0xffffff, { map: wideBannerTex({ bg: [[0, '#0f8078'], [1, '#0a5552']], ink: '#fff8e8', iconBg: '#ffd166', icon: 'drink', title: 'ドリンク', titleSize: 70, sub: 'COLD DRINKS  ／  つめた〜い', subInk: '#ffe6b8', subSize: 36, accent: '#f08a3c' }) }), 2.16, 0.255, cx, 2.39, -2.332);
    addGlow(g, cx - 0.4, 2.38, -2.28, 1.1, 0xcbe8ff, 0.14);

    // 层板 + 灯带 + 价签条
    const shelfY = [0.48, 0.76, 1.04, 1.32, 1.60, 1.86];
    iBox(0x184c48, cx, 0.455, -2.615, 2.20, 0.05, 0.35);
    shelfY.forEach((top, si) => {
      iBox(0xdcebf0, cx, top - 0.013, -2.615, 2.20, 0.026, 0.35);
      iLit(0xf2fbff, cx, top - 0.034, -2.452, 2.17, 0.011, 0.012);
      PL(basic(0xffffff, { map: priceStripTex(10, 40 + si * 7) }), 2.17, 0.042, cx, top - 0.056, -2.4385);
    });
    // 背板竖向灯带（左右）
    iLit(0xeaf7ff, x0 + 0.062, 1.25, -2.72, 0.014, 1.52, 0.014);
    iLit(0xeaf7ff, x1 - 0.062, 1.25, -2.72, 0.014, 1.52, 0.014);

    // 门框 4 扇
    const DOOR_Y = 1.25, DOOR_H = 1.64;
    for (let i = 0; i < 4; i++) {
      const dx0 = -2.63 + i * 0.55, dxc = dx0 + 0.275;
      B(M.dark, 0.036, DOOR_H, 0.04, dx0 + 0.018, DOOR_Y, -2.335);
      B(M.dark, 0.036, DOOR_H, 0.04, dx0 + 0.532, DOOR_Y, -2.335);
      B(M.dark, 0.55, 0.046, 0.04, dxc, DOOR_Y + DOOR_H / 2 - 0.023, -2.335);
      B(M.dark, 0.55, 0.05, 0.04, dxc, DOOR_Y - DOOR_H / 2 + 0.025, -2.335);
      // 把手
      const hx = dxc + 0.215;
      iCyl('#d5dee1', hx, 1.12, -2.305, 0.024, 0.44);
      iBox('#aab6ba', hx, 1.31, -2.325, 0.022, 0.022, 0.045);
      iBox('#aab6ba', hx, 0.93, -2.325, 0.022, 0.022, 0.045);
    }
    // 玻璃（4 扇合一）
    PL(basic(0xffffff, { map: glassTex(), transparent: true, opacity: 0.85, depthWrite: false }), 2.20, 1.60, cx, 1.255, -2.372, { renderOrder: 4 });
    // 下沿通风栅
    iBox(0x123f3c, cx, 0.31, -2.372, 2.06, 0.15, 0.012);
    for (let i = 0; i < 36; i++) iBox(0x66b6a8, x0 + 0.11 + i * 0.058, 0.31, -2.362, 0.02, 0.11, 0.012);
    // 品牌小牌（底墩中央）
    PL(basic(0xffffff, { map: wideBannerTex({ bg: [[0, '#123f3c'], [1, '#0a2c2a']], ink: '#fff4d8', iconBg: '#f08a3c', icon: 'drink', title: 'あまやどり', titleSize: 58, sub: 'DRINK  STATION', subInk: '#ffe6b8', subSize: 34, accent: '#f08a3c' }) }), 0.56, 0.12, cx, 0.31, -2.355);

    // 商品
    const DR = [
      ['#7a3b24', '#f6e6c4', '#2e1a10'], ['#3d8f5e', '#f6f0d8', '#2c6d46'], ['#e6eef2', '#4a9fd8', '#3b8fd0'],
      ['#d94a3a', '#fff3e0', '#c9342c'], ['#f29a2e', '#fff6e0', '#e07f16'], ['#f4c73f', '#fff2b8', '#e5a51a'],
      ['#e86a8f', '#ffe1ea', '#d44e76'], ['#5b7fd6', '#e8f1ff', '#3f63bd'], ['#8a4f9a', '#f0e0f8', '#6b3a7c'],
      ['#f7f2e6', '#e9a23c', '#d89a45'], ['#2f8f9a', '#e0f8fb', '#1f6f7a'], ['#b83a3a', '#ffd166', '#7a1f1f'],
      ['#26262c', '#f2c94c', '#111114'], ['#7cc4a8', '#ffffff', '#3e8f74'],
    ];
    const fillDrinks = (y, z, type) => {
      let x = -2.585;
      while (x < -0.475) {
        const d = pal(DR);
        if (type === 'can') {
          const h = 0.118 + rnd() * 0.02, dia = 0.062 + rnd() * 0.008;
          iCyl(d[2], x, y + 0.005, z, dia * 0.92, 0.01);
          iCyl(d[0], x, y + h / 2 + 0.005, z, dia, h);
          iCyl(d[1], x, y + h * 0.54, z, dia + 0.003, h * 0.32);
          iCyl('#d9e1e4', x, y + h - 0.002, z, dia * 0.9, 0.01);
          x += 0.074;
        } else if (type === 'carton') {
          const w = 0.06, h = 0.145 + rnd() * 0.03, dd = 0.056;
          iBox(d[0], x, y + h / 2, z, w, h, dd);
          iBox(d[1], x, y + h * 0.42, z, w + 0.004, h * 0.3, dd + 0.004);
          iBox(d[2], x, y + h + 0.007, z, w * 0.72, 0.014, dd * 0.72);
          x += 0.072;
        } else {
          const h = 0.17 + rnd() * 0.04, dia = 0.064 + rnd() * 0.01;
          iBot(d[0], x, y, z, dia, h);
          iCyl(d[1], x, y + h * 0.52, z, dia * 1.04, h * 0.26);
          iCyl(d[2], x, y + h * 0.958, z, dia * 0.72, h * 0.078);
          x += dia + 0.011;
        }
      }
    };
    const drinkTypes = ['bottle', 'bottle', 'can', 'bottle', 'carton', 'can'];
    shelfY.forEach((top, si) => { for (const z of [-2.60, -2.50]) fillDrinks(top, z, drinkTypes[si]); });
  }

  // ===================== 4. 背墙右：便当 / 饭团开放冷柜 =====================
  {
    const cx = 0.39, w = 1.34;
    // 底座柜
    B(M.tealD, w, 0.10, 0.46, cx, 0.23, -2.65);
    B(M.cream, w, 0.42, 0.46, cx, 0.49, -2.65);                        // y 0.28..0.70
    for (const dx of [-0.32, 0.32]) {
      B(M.cream2, 0.585, 0.36, 0.022, cx + dx, 0.49, -2.412, { outline: false });
      B(M.tealL, 0.585, 0.02, 0.024, cx + dx, 0.665, -2.411, { outline: false });
      iBox('#b9c2c5', cx + dx + (dx < 0 ? 0.235 : -0.235), 0.50, -2.392, 0.016, 0.14, 0.02);
    }
    B(M.orange, w + 0.01, 0.025, 0.47, cx, 0.70, -2.648);              // 台沿
    // 内腔背板 / 侧板
    PL(basic(0xfff4de), w - 0.08, 1.02, cx, 1.21, -2.80);
    B(M.cream, 0.04, 1.04, 0.44, cx - w / 2 + 0.02, 1.22, -2.65);
    B(M.cream, 0.04, 1.04, 0.44, cx + w / 2 - 0.02, 1.22, -2.65);
    iLit(0xfff3d6, cx, 1.708, -2.66, 1.22, 0.012, 0.30);
    // 顶棚灯箱
    B(M.teal, w + 0.05, 0.26, 0.52, cx, 1.85, -2.63);                 // y 1.72..1.98
    B(M.orange, w + 0.06, 0.028, 0.53, cx, 1.735, -2.63);
    PL(basic(0xffffff, { map: bentoBannerTex() }), 0.86, 0.229, 0.19, 1.855, -2.362);
    addGlow(g, cx, 1.82, -2.30, 1.0, 0xffe0b0, 0.14);

    // 阶梯层板
    const tiers = [
      { y: 0.74, front: -2.44 },
      { y: 1.00, front: -2.46 },
      { y: 1.26, front: -2.50 },
      { y: 1.52, front: -2.54 },
    ];
    tiers.forEach((t, i) => {
      const depth = t.front + 2.80, zc = (t.front - 2.80) / 2;
      B(M.cream2, w - 0.10, 0.028, depth, cx, t.y - 0.014, zc);
      B(M.white, w - 0.10, 0.036, 0.012, cx, t.y + 0.014, t.front - 0.006, { outline: false });
      iLit(0xfff1d0, cx, t.y - 0.034, t.front - 0.012, w - 0.14, 0.012, 0.014);
      PL(basic(0xffffff, { map: priceStripTex(7, 80 + i * 11) }), w - 0.14, 0.042, cx, t.y - 0.058, t.front + 0.004);
    });

    // ---- 商品 ----
    const bentoMain = [0xc9822e, 0xd98a3a, 0xb56a2c, 0xc0722e, 0x9a5a2a, 0xd9683a];
    const bentoSide = [0x5fa04a, 0xe86a8f, 0x6fb04a, 0xf08a3c, 0x8fbf5a];
    const bentoBox = (x, y, z, main, side, tag) => {
      iBox(0x23262b, x, y + 0.018, z, 0.155, 0.036, 0.12);
      iBox(0xf8f2e2, x - 0.036, y + 0.043, z, 0.068, 0.018, 0.10);
      iBox(0x1e2824, x - 0.036, y + 0.054, z + 0.012, 0.05, 0.006, 0.05);
      iBox(main, x + 0.036, y + 0.043, z - 0.026, 0.06, 0.022, 0.045);
      iBox(side, x + 0.036, y + 0.043, z + 0.03, 0.06, 0.02, 0.04);
      iBox(0xf2c94c, x + 0.036, y + 0.046, z + 0.002, 0.024, 0.022, 0.022);
      iBox(0x5fa04a, x + 0.006, y + 0.047, z + 0.038, 0.02, 0.018, 0.024);
      iBox(0xd94a5a, x - 0.066, y + 0.048, z - 0.038, 0.014, 0.012, 0.014);
      iBox(tag, x, y + 0.02, z + 0.0615, 0.052, 0.022, 0.004);
      iGlass(x, y + 0.064, z, 0.158, 0.018, 0.122);
    };
    const oniFlav = [0xe8483f, 0xf08a3c, 0x2b9a8c, 0xf5c542, 0xe86a8f, 0x5b7fd6];
    const onigiri = (x, y, z, col) => {
      iTri(0xf8f3e6, x, y, z, 0.088, 0.088, 0.036);
      iBox(0x1d2824, x, y + 0.024, z, 0.056, 0.048, 0.041);
      iBox(col, x, y + 0.062, z, 0.034, 0.016, 0.044);
    };
    const sandwich = (x, y, z, fill) => {
      iTri(0xfdf3d8, x, y, z, 0.105, 0.10, 0.05);
      iBox(fill, x, y + 0.022, z, 0.07, 0.016, 0.054);
      iBox(0x8fbf5a, x, y + 0.036, z, 0.06, 0.01, 0.054);
      iBox(0xe8483f, x, y + 0.006, z + 0.026, 0.04, 0.014, 0.004);
    };
    const noodleCup = (x, y, z, band) => {
      iCup(0xfdf6e8, x, y, z, 0.10, 0.075);
      iCyl(band, x, y + 0.045, z, 0.103, 0.03);
      iCyl(0xfff2d2, x, y + 0.08, z, 0.106, 0.01);
      iSph(0xc9822e, x, y + 0.086, z, 0.04, 0.014);
    };
    const saladCup = (x, y, z) => {
      iCup(0xeaf6e2, x, y, z, 0.085, 0.085);
      iCyl(0x6fb04a, x, y + 0.085, z, 0.088, 0.018);
      iSph(0xe8483f, x + 0.018, y + 0.096, z + 0.01, 0.022);
      iSph(0xf5c542, x - 0.022, y + 0.096, z - 0.012, 0.02);
      iGlass(x, y + 0.10, z, 0.09, 0.02, 0.09);
    };
    const dessertCup = (x, y, z, top, band) => {
      iCup(0xfff6e2, x, y, z, 0.07, 0.07);
      iCyl(band, x, y + 0.04, z, 0.074, 0.022);
      iCyl(top, x, y + 0.072, z, 0.074, 0.018);
      iGlass(x, y + 0.086, z, 0.074, 0.014, 0.074);
    };

    // tier 0: 便当 + 饭团
    for (let i = 0; i < 8; i++) bentoBox(-0.185 + i * 0.158, 0.74, -2.60, pal(bentoMain), pal(bentoSide), pal([0xe8483f, 0xf08a3c, 0x2b9a8c, 0xf5c542]));
    for (let i = 0; i < 10; i++) onigiri(-0.21 + i * 0.125, 0.74, -2.485, oniFlav[i % oniFlav.length]);
    // tier 1: 三明治 + 饭团
    for (let i = 0; i < 6; i++) sandwich(-0.17 + i * 0.2, 1.00, -2.585, pal([0xf2c94c, 0xf08a6a, 0x8fbf5a, 0xe86a8f]));
    for (let i = 0; i < 9; i++) onigiri(-0.20 + i * 0.14, 1.00, -2.497, oniFlav[(i + 2) % oniFlav.length]);
    // tier 2: 面类 + 沙拉杯
    for (let i = 0; i < 10; i++) {
      const x = -0.17 + i * 0.118;
      if (i % 2 === 0) noodleCup(x, 1.26, -2.57, pal([0xe8483f, 0xf08a3c, 0x2b9a8c, 0xc9342c]));
      else saladCup(x, 1.26, -2.57);
    }
    // tier 3: 甜点杯
    for (let i = 0; i < 10; i++) dessertCup(-0.17 + i * 0.118, 1.52, -2.61, pal([0xf2c94c, 0xe86a8f, 0x7a4a2e, 0x8fbf5a, 0xfff3d6]), pal([0xf08a3c, 0x2b9a8c, 0xe8483f, 0xf5c542, 0xe86a8f]));
  }

  // ===================== 5. 中岛货架 A / B =====================
  const GZ0 = -2.08, GZ1 = -0.78, GLEN = GZ1 - GZ0, GCZ = (GZ0 + GZ1) / 2, GW = 0.42;
  const TIERS = [0.34, 0.58, 0.82, 1.06];
  const C_SNACK = ['#e8483f', '#f08a3c', '#f5c542', '#2b9a8c', '#5bc0eb', '#e86a8f', '#8a5fd0', '#7fc35a', '#ff8a3c', '#3f8fd0', '#d94a6a', '#f2b13c', '#58b8a8', '#c9541f', '#f7d25a'];
  const C_COOKIE = ['#8a4a2a', '#c9822e', '#e8483f', '#f5c542', '#f08a3c', '#2b9a8c', '#5bc0eb', '#e86a8f', '#f7e3bd', '#b3542e', '#d9a05a', '#6b3a7c'];
  const C_DAILY = ['#5bc0eb', '#f08a3c', '#e86a8f', '#78b84a', '#fff3d6', '#5b7fd6', '#f5c542', '#2b9a8c', '#8fd0e8', '#e8e0c8', '#d94a6a'];

  const fillBags = (cx, edge, y, colors, z0 = -2.035, z1 = -0.83, hMin = 0.185, hMax = 0.232) => {
    for (const off of [0.082, 0.155]) {
      let z = z0 + (off > 0.1 ? 0.032 : 0);
      while (z < z1 - 0.05) {
        const w = 0.09 + rnd() * 0.02, h = hMin + rnd() * (hMax - hMin);
        const c1 = pal(colors), c2 = pal(colors);
        const x = cx + edge * off, zz = z + w / 2;
        iBox(c1, x, y + h / 2, zz, 0.05, h, w);
        iBox(c2, x, y + h * 0.6, zz, 0.054, h * 0.3, w * 0.68);
        iBox('#fff3d6', x + edge * 0.002, y + h * 0.83, zz, 0.056, h * 0.1, w * 0.78);
        iBox('#fff3d6', x + edge * 0.002, y + h * 0.14, zz, 0.056, h * 0.08, w * 0.86);
        z += w + 0.008;
      }
    }
  };
  const fillBoxes = (cx, edge, y, colors, hMin = 0.13, hMax = 0.195, wMin = 0.075, wMax = 0.115) => {
    let z = -2.04;
    while (z < -0.83) {
      const w = wMin + rnd() * (wMax - wMin), h = hMin + rnd() * (hMax - hMin);
      const c1 = pal(colors), c2 = pal(colors), c3 = pal(['#fff7e6', '#ffe6a8', '#fff0c0', '#f5c542']);
      const x = cx + edge * 0.112, zz = z + w / 2;
      iBox(c1, x, y + h / 2, zz, 0.125, h, w);
      iBox(c2, x, y + h * 0.56, zz, 0.129, h * 0.34, w * 0.86);
      iBox(c3, x + edge * 0.002, y + h * 0.84, zz, 0.131, h * 0.11, w * 0.72);
      iBox(c2, x + edge * 0.002, y + h * 0.2, zz, 0.131, h * 0.06, w * 0.8);
      z += w + 0.008;
    }
  };
  const fillCups = (cx, edge, y, bands) => {
    for (const off of [0.078, 0.158]) {
      let z = -2.02 + (off > 0.1 ? 0.04 : 0);
      while (z < -0.86) {
        const dia = 0.088 + rnd() * 0.008, h = 0.095 + rnd() * 0.028;
        const c1 = pal(['#fff8ea', '#fff3dc', '#fdf2e0', '#f8f0e0']), c2 = pal(bands);
        const x = cx + edge * off, zz = z + dia / 2 + 0.005;
        iCup(c1, x, y, zz, dia, h);
        iCyl(c2, x, y + h * 0.58, zz, dia + 0.004, h * 0.34);
        iCyl('#f5e6c8', x, y + h + 0.004, zz, dia * 1.02, 0.012);
        iCyl(c2, x, y + h + 0.012, zz, dia * 0.5, 0.008);
        z += dia + 0.014;
      }
    }
  };
  const fillCandy = (cx, edge, y, colors) => {
    for (const off of [0.078, 0.152]) {
      let z = -2.035 + (off > 0.1 ? 0.022 : 0);
      while (z < -0.84) {
        const w = 0.064 + rnd() * 0.018, h = 0.085 + rnd() * 0.07;
        const c1 = pal(colors), c2 = pal(colors);
        const x = cx + edge * off, zz = z + w / 2;
        iBox(c1, x, y + h / 2, zz, 0.095, h, w);
        iBox(c2, x, y + h * 0.62, zz, 0.099, h * 0.3, w * 0.74);
        iBox('#fff7e6', x + edge * 0.002, y + h * 0.86, zz, 0.101, h * 0.1, w * 0.6);
        z += w + 0.007;
      }
    }
  };
  const fillDaily = (cx, edge, y, colors) => {
    for (const off of [0.08, 0.155]) {
      let z = -2.02 + (off > 0.1 ? 0.032 : 0);
      while (z < -0.86) {
        const dia = 0.062 + rnd() * 0.014, h = 0.135 + rnd() * 0.05;
        const c1 = pal(colors), c2 = pal(colors);
        const x = cx + edge * off, zz = z + dia / 2 + 0.004;
        iBot(c1, x, y, zz, dia, h);
        iCyl(c2, x, y + h * 0.42, zz, dia * 1.02, h * 0.32);
        iCyl('#f3f3ee', x, y + h * 0.94, zz, dia * 0.5, h * 0.09);
        z += dia + 0.018;
      }
    }
  };

  const buildGondola = (cx, kind) => {
    B(M.tealD, GW + 0.02, 0.10, GLEN + 0.03, cx, FY + 0.05, GCZ);             // 踢脚
    B(M.cream, 0.045, 1.14, GLEN - 0.01, cx, FY + 0.10 + 0.57, GCZ);          // 中脊
    for (const ez of [GZ0 - 0.016, GZ1 + 0.016]) B(M.wood, GW, 1.22, 0.032, cx, FY + 0.62, ez);
    B(M.woodL, GW + 0.035, 0.036, GLEN + 0.07, cx, FY + 1.235, GCZ);          // 顶盖
    B(M.tealD, GW + 0.04, 0.028, GLEN + 0.075, cx, FY + 1.20, GCZ, { outline: false });
    for (const ty of TIERS) {
      for (const s of [-1, 1]) {
        B(M.woodL, 0.188, 0.024, GLEN - 0.06, cx + s * 0.1175, ty - 0.012, GCZ);
        iLit(0xfff1d4, cx + s * 0.1175, ty - 0.03, GCZ, 0.17, 0.01, GLEN - 0.10);
        PL(basic(0xffffff, { map: priceStripTex(9, 120 + Math.round((ty * 100 + s * 7) + cx * 3)) }), GLEN - 0.09, 0.036, cx + s * 0.2145, ty - 0.046, GCZ, { ry: s * Math.PI / 2 });
      }
    }
    // 顶部分类立牌
    const tTex = categoryTex(kind);
    PL(basic(0xffffff, { map: tTex }), 0.44, 0.179, cx, 1.565, -0.772);
    B(M.tealD, 0.47, 0.205, 0.02, cx, 1.565, -0.786, { threshold: 30 });
    CY_(M.woodD, 0.008, 0.11, cx - 0.16, 1.485, -0.79, { seg: 6 });
    CY_(M.woodD, 0.008, 0.11, cx + 0.16, 1.485, -0.79, { seg: 6 });
    // 端头促销牌（朝前）
    PL(basic(0xffffff, { map: promoPopTex(kind) }), 0.20, 0.135, cx + 0.095, 1.01, -0.772);
    B(toon(0xfff8e8), 0.215, 0.15, 0.012, cx + 0.095, 1.01, -0.778, { outline: false });
    return { cx };
  };

  buildGondola(-1.45, 'A');
  buildGondola(-0.49, 'B');

  // 货架 A 商品（お菓子）
  {
    const cA = -1.45;
    // +x 侧（面向右侧通道）
    fillBoxes(cA, 1, TIERS[0], C_COOKIE, 0.13, 0.19, 0.078, 0.112);
    fillBags(cA, 1, TIERS[1], C_SNACK, -2.035, -0.83, 0.19, 0.235);
    fillCandy(cA, 1, TIERS[2], C_SNACK);
    fillBoxes(cA, 1, TIERS[3], C_COOKIE, 0.11, 0.17, 0.07, 0.105);
    // -x 侧（面向左侧通道）
    fillBags(cA, -1, TIERS[0], C_SNACK, -2.035, -0.83, 0.195, 0.24);
    fillBoxes(cA, -1, TIERS[1], C_COOKIE, 0.13, 0.195, 0.08, 0.115);
    fillBags(cA, -1, TIERS[2], C_SNACK, -2.035, -0.83, 0.16, 0.205);
    fillCandy(cA, -1, TIERS[3], C_COOKIE);
  }
  // 货架 B 商品（カップめん・日用品）
  {
    const cB = -0.49;
    fillCups(cB, 1, TIERS[0], ['#e8483f', '#f08a3c', '#2b9a8c', '#c9342c', '#f5c542', '#5b7fd6']);
    fillCups(cB, 1, TIERS[1], ['#e8483f', '#f5c542', '#2b9a8c', '#f08a3c', '#d94a6a']);
    fillDaily(cB, 1, TIERS[2], C_DAILY);
    fillBoxes(cB, 1, TIERS[3], C_DAILY, 0.11, 0.17, 0.07, 0.105);
    fillDaily(cB, -1, TIERS[0], C_DAILY);
    fillCups(cB, -1, TIERS[1], ['#2b9a8c', '#f08a3c', '#e8483f', '#f5c542', '#5b7fd6']);
    fillCandy(cB, -1, TIERS[2], ['#e86a8f', '#5bc0eb', '#f5c542', '#7fc35a', '#f08a3c', '#e8483f', '#8a5fd0']);
    fillBoxes(cB, -1, TIERS[3], C_DAILY, 0.11, 0.17, 0.075, 0.11);
  }

  // ===================== 6. 收银台（靠右墙，正对门口） =====================
  const CTX0 = 0.98, CTX1 = 2.02, CTZ0 = -2.36, CTZ1 = -1.62, CTY = 1.13;
  {
    const ccx = (CTX0 + CTX1) / 2, cw = CTX1 - CTX0, ccz = (CTZ0 + CTZ1) / 2, cd = CTZ1 - CTZ0;
    B(M.tealD, cw - 0.04, 0.07, cd - 0.04, ccx, 0.215, ccz);
    B(M.tealD, cw - 0.02, 0.80, cd - 0.02, ccx, 0.65, ccz);
    PL(basic(0xffffff, { map: counterFrontTex() }), cw - 0.03, 0.74, ccx, 0.67, CTZ1 + 0.006);
    PL(basic(0xffffff, { map: counterEndTex() }), cd - 0.04, 0.78, CTX0 + 0.006, 0.665, ccz, { ry: -Math.PI / 2 });
    PL(basic(0xffffff, { map: counterEndTex() }), cd - 0.04, 0.78, CTX1 - 0.006, 0.665, ccz, { ry: Math.PI / 2 });
    B(M.cream, cw + 0.02, 0.05, cd + 0.05, ccx, CTY - 0.025, ccz + 0.012);
    B(M.orange, cw + 0.004, 0.024, cd + 0.012, ccx, 1.068, ccz + 0.008, { outline: false });

    // --- 咖啡机（左端，右窗正对） ---
    {
      const mx = 1.155;
      B(M.dark, 0.26, 0.045, 0.28, mx, CTY + 0.0225, -1.90);
      B(M.steelD, 0.19, 0.012, 0.15, mx, CTY + 0.051, -1.845, { outline: false });
      B(toon(0x5a3a29), 0.23, 0.16, 0.11, mx, CTY + 0.08 + 0.045, -1.975);
      B(toon(0x5a3a29), 0.23, 0.345, 0.22, mx, CTY + 0.205 + 0.1725, -1.97);
      PL(basic(0xffffff, { map: coffeePanelTex() }), 0.205, 0.20, mx, CTY + 0.405, -1.8585);
      B(M.dark, 0.24, 0.026, 0.235, mx, CTY + 0.564, -1.968);
      CY_(toon(0x6b4a33), 0.048, 0.09, mx - 0.075, CTY + 0.622, -1.99, { seg: 14, outline: true });
      CY_(M.dark, 0.055, 0.022, mx - 0.075, CTY + 0.678, -1.99, { seg: 14 });
      CY_(M.steelD, 0.016, 0.055, mx, CTY + 0.185, -1.875, { seg: 10 });      // 出液口
      iCup('#fff8ec', mx, CTY + 0.05 + 0.052, -1.84, 0.074, 0.104);
      iCyl('#c98a52', mx, CTY + 0.05 + 0.062, -1.84, 0.077, 0.036);
      iCyl('#513426', mx, CTY + 0.05 + 0.106, -1.84, 0.078, 0.012);
      addGlow(g, mx, CTY + 0.42, -1.83, 0.36, 0xffc070, 0.28);
      // COFFEE 小灯箱
      PL(basic(0xffffff, { map: coffeeSignTex() }), 0.34, 0.106, mx, 1.885, -1.90);
      B(M.dark, 0.36, 0.125, 0.016, mx, 1.885, -1.912, { threshold: 30 });
      CY_(M.steelD, 0.006, 0.12, mx - 0.11, 1.76, -1.90, { seg: 6 });
      CY_(M.steelD, 0.006, 0.12, mx + 0.11, 1.76, -1.90, { seg: 6 });
      addGlow(g, mx, 1.885, -1.88, 0.6, 0xffd9a0, 0.2);
      // 纸杯塔 + 杯盖
      for (let i = 0; i < 6; i++) iCup('#fff6e8', 1.335, CTY + 0.05 + i * 0.019, -2.13, 0.084, 0.10);
      iCyl('#c98a52', 1.335, CTY + 0.078 + 5 * 0.019, -2.13, 0.086, 0.03);
      for (let i = 0; i < 4; i++) iCup('#fff6e8', 1.335, CTY + 0.05 + i * 0.019, -2.035, 0.084, 0.10);
      iCyl('#c98a52', 1.335, CTY + 0.078 + 3 * 0.019, -2.035, 0.086, 0.03);
      for (let i = 0; i < 5; i++) iCyl(['#513426', '#513426', '#e8dcc4'][i % 3], 1.335, CTY + 0.008 + i * 0.012, -1.93, 0.088, 0.012);
    }

    // --- 关东煮 ---
    {
      const ox = 1.59, oz = -1.99;
      B(M.dark, 0.30, 0.10, 0.32, ox, CTY + 0.05, oz);
      B(toon(0xd9dee0), 0.29, 0.115, 0.31, ox, CTY + 0.1575, oz);
      B(M.steelD, 0.31, 0.018, 0.022, ox, CTY + 0.222, oz + 0.155);
      B(M.steelD, 0.31, 0.018, 0.022, ox, CTY + 0.222, oz - 0.155);
      B(M.steelD, 0.022, 0.018, 0.31, ox - 0.146, CTY + 0.222, oz);
      B(M.steelD, 0.022, 0.018, 0.31, ox + 0.146, CTY + 0.222, oz);
      PL(toon(0xb0682c), 0.27, 0.29, ox, CTY + 0.208, oz, { flat: true });
      addGlow(g, ox, CTY + 0.25, oz, 0.36, 0xffb060, 0.2);
      B(M.steelD, 0.008, 0.10, 0.28, ox, CTY + 0.17, oz, { outline: false });
      B(M.steelD, 0.27, 0.10, 0.008, ox, CTY + 0.17, oz, { outline: false });
      // 萝卜
      iCyl('#f2dfae', ox - 0.085, CTY + 0.197, oz - 0.075, 0.07, 0.042);
      iCyl('#f5e3b6', ox - 0.045, CTY + 0.203, oz - 0.04, 0.066, 0.04);
      // 鸡蛋
      iSph('#f3e2bd', ox - 0.065, CTY + 0.212, oz - 0.115, 0.062, 0.05);
      iSph('#f6e8c8', ox + 0.04, CTY + 0.212, oz - 0.11, 0.06, 0.048);
      iSph('#f3e2bd', ox + 0.09, CTY + 0.212, oz - 0.06, 0.058, 0.048);
      // 竹轮（横放）
      iCyl('#d9a05a', ox + 0.055, CTY + 0.205, oz - 0.02, 0.034, 0.11, { rx: Math.PI / 2 });
      iCyl('#c98a46', ox - 0.02, CTY + 0.2, oz + 0.02, 0.034, 0.105, { rx: Math.PI / 2 });
      // 魔芋 / 昆布 / 半片
      iTri('#8a8072', ox - 0.085, CTY + 0.192, oz + 0.075, 0.075, 0.05, 0.04);
      iCyl('#4a5a3a', ox - 0.035, CTY + 0.205, oz + 0.07, 0.028, 0.09, { rz: 0.5 });
      iTri('#f8f0de', ox - 0.07, CTY + 0.19, oz + 0.115, 0.062, 0.045, 0.034);
      // 竹签
      iCyl('#d9c08a', ox - 0.06, CTY + 0.26, oz + 0.09, 0.007, 0.20, { rz: 0.5, rx: 0.25 });
      iCyl('#d9c08a', ox + 0.06, CTY + 0.26, oz + 0.085, 0.007, 0.20, { rz: -0.35, rx: 0.2 });
      iCyl('#d9c08a', ox + 0.09, CTY + 0.26, oz - 0.05, 0.007, 0.19, { rz: -0.2, rx: 0.3 });
      // おでん 小灯箱
      PL(basic(0xffffff, { map: odenSignTex() }), 0.33, 0.129, ox, 1.72, -2.132);
      B(M.dark, 0.35, 0.148, 0.018, ox, 1.72, -2.146, { threshold: 30 });
      CY_(M.steelD, 0.007, 0.58, ox, 1.42, -2.17, { seg: 6 });
      addGlow(g, ox, 1.72, -2.08, 0.44, 0xffc27a, 0.18);
    }

    // --- 热食保温柜（右端） ---
    {
      const hx = 1.865, hz = -1.94, hw = 0.25, hd = 0.26;
      B(M.dark, hw, 0.065, hd, hx, CTY + 0.0325, hz);
      B(M.orange, hw + 0.012, 0.022, hd + 0.012, hx, CTY + 0.068, hz, { outline: false });
      B(M.dark2, hw - 0.02, 0.33, 0.02, hx, CTY + 0.245, hz - hd / 2 + 0.014);
      iGlass(hx, CTY + 0.245, hz + hd / 2 - 0.008, hw - 0.012, 0.33, 0.008);
      iGlass(hx - hw / 2 + 0.006, CTY + 0.245, hz, 0.008, 0.33, hd - 0.02);
      iGlass(hx + hw / 2 - 0.006, CTY + 0.245, hz, 0.008, 0.33, hd - 0.02);
      iGlass(hx, CTY + 0.412, hz, hw - 0.012, 0.008, hd - 0.012);
      B(M.steelD, 0.02, 0.36, 0.02, hx - hw / 2 + 0.01, CTY + 0.255, hz + hd / 2 - 0.01);
      B(M.steelD, 0.02, 0.36, 0.02, hx + hw / 2 - 0.01, CTY + 0.255, hz + hd / 2 - 0.01);
      B(M.steelD, hw, 0.018, 0.022, hx, CTY + 0.432, hz + hd / 2 - 0.012);
      B(M.steel, hw - 0.03, 0.012, hd - 0.05, hx, CTY + 0.238, hz, { outline: false });
      iLit(0xffd28a, hx, CTY + 0.428, hz, hw - 0.05, 0.008, hd - 0.07);
      addGlow(g, hx, CTY + 0.3, hz + 0.03, 0.44, 0xffb45a, 0.36);
      // 下层：炸鸡 / 可乐饼 / 热狗
      iBox('#f5ecd8', hx - 0.06, CTY + 0.072, hz + 0.02, 0.11, 0.012, 0.10);
      iSph('#c9822e', hx - 0.085, CTY + 0.105, hz + 0.015, 0.052, 0.046);
      iSph('#b56a2c', hx - 0.055, CTY + 0.102, hz + 0.045, 0.05, 0.044);
      iSph('#d08a3a', hx - 0.075, CTY + 0.103, hz - 0.02, 0.05, 0.042);
      iSph('#d9a05a', hx + 0.03, CTY + 0.108, hz + 0.035, 0.082, 0.046);
      iSph('#c9822e', hx + 0.035, CTY + 0.108, hz - 0.025, 0.082, 0.046);
      iCyl('#f2d9a8', hx + 0.088, CTY + 0.105, hz - 0.02, 0.045, 0.11, { rx: Math.PI / 2 });
      iCyl('#c9542e', hx + 0.088, CTY + 0.115, hz - 0.02, 0.032, 0.11, { rx: Math.PI / 2 });
      // 上层：肉包 / 炸鸡
      iSph('#fbf5e8', hx - 0.055, CTY + 0.285, hz + 0.01, 0.078, 0.06);
      iSph('#f8f0de', hx - 0.045, CTY + 0.28, hz - 0.06, 0.07, 0.055);
      iSph('#c9822e', hx + 0.035, CTY + 0.28, hz + 0.02, 0.055, 0.045);
      iSph('#d08a3a', hx + 0.065, CTY + 0.278, hz - 0.035, 0.05, 0.042);
      iSph('#b56a2c', hx + 0.02, CTY + 0.278, hz - 0.045, 0.05, 0.042);
      // 小价签
      PL(basic(0xffffff, { map: promoPopTex('A') }), 0.15, 0.10, hx + 0.005, 1.585, hz + 0.02, { rx: -0.55 });
    }

    // --- 收银机 / 扫码枪 / 钱盘（右后） ---
    {
      const px = 1.90, pz = -2.265;
      B(M.cream2, 0.24, 0.14, 0.22, px, CTY + 0.07, pz + 0.02);
      B(M.dark, 0.21, 0.035, 0.20, px, CTY + 0.1575, pz + 0.02);
      const kc = ['#e8e2d2', '#f5c542', '#e8483f', '#2b9a8c'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) iBox(kc[(r + c) % 4], px - 0.064 + c * 0.032, CTY + 0.181, pz - 0.025 + r * 0.035, 0.024, 0.012, 0.026);
      B(M.dark2, 0.22, 0.25, 0.035, px, CTY + 0.36, pz - 0.04, { rx: -0.28 });
      PL(basic(0xffffff, { map: posTex() }), 0.19, 0.134, px, CTY + 0.366, pz - 0.018, { rx: -0.28 });
      addGlow(g, px, CTY + 0.37, pz, 0.44, 0x8fe3d8, 0.22);
      // 扫码枪
      B(M.dark, 0.07, 0.025, 0.09, 1.755, CTY + 0.0125, -2.265);
      B(M.dark2, 0.045, 0.10, 0.055, 1.755, CTY + 0.07, -2.265, { rx: 0.3 });
      iBox('#e8483f', 1.755, CTY + 0.122, -2.247, 0.03, 0.012, 0.012);
      // 小钱盘 + 硬币
      B(M.woodD, 0.16, 0.014, 0.11, 1.64, CTY + 0.007, -2.275);
      for (const [dx, dz, c] of [[-0.03, 0.01, '#f2c94c'], [0.02, -0.02, '#e8c24a'], [0.035, 0.02, '#d9b23a'], [-0.01, -0.03, '#c9c9c2']]) iCyl(c, 1.64 + dx, CTY + 0.02, -2.275 + dz, 0.03, 0.008);
      // 塑料袋小盒 / 托盘
      B(M.white, 0.16, 0.055, 0.11, 1.47, CTY + 0.0275, -2.28);
      B(M.tealL, 0.162, 0.016, 0.112, 1.47, CTY + 0.03, -2.28, { outline: false });
    }

    // --- 地面小立牌（收银台前左角） ---
    {
      const sx = 1.085, sz = -1.335;
      const matS = basic(0xffffff, { map: standeeTex() });
      PL(matS, 0.22, 0.33, sx, 0.37, sz + 0.03, { rx: -0.15 });
      PL(basic(0xf3ead6), 0.22, 0.33, sx, 0.37, sz - 0.03, { rx: 0.15, ry: Math.PI });
      B(M.woodD, 0.24, 0.026, 0.13, sx, 0.194, sz, { outline: false });
    }
  }

  // ===================== 7. 右墙：菜单灯箱 / 小货架 / 海报 / 挂钟 =====================
  {
    B(M.dark, 0.035, 0.30, 1.12, 2.10, 1.96, -1.18);
    PL(basic(0xffffff, { map: hotSignTex() }), 1.08, 0.253, 2.081, 1.96, -1.18, { ry: -Math.PI / 2 });
    addGlow(g, 2.03, 1.96, -1.18, 0.8, 0xffb27a, 0.14);
    // 挂墙小货架
    B(M.woodL, 0.15, 0.028, 0.62, 2.04, 1.63, -1.16);
    PL(basic(0xffffff, { map: priceStripTex(5, 301) }), 0.6, 0.036, 1.963, 1.60, -1.16, { ry: -Math.PI / 2 });
    for (let i = 0; i < 6; i++) {
      const c1 = pal(C_COOKIE), c2 = pal(C_COOKIE);
      const zz = -1.43 + i * 0.1;
      iBox(c1, 2.04, 1.715, zz, 0.11, 0.13, 0.08);
      iBox(c2, 2.04, 1.73, zz, 0.114, 0.05, 0.072);
    }
    // 右墙海报 & 挂钟
    PL(basic(0xffffff, { map: posterTex('matcha'), transparent: true, alphaTest: 0.05 }), 0.30, 0.394, 2.103, 1.25, -0.92, { ry: -Math.PI / 2 });
    PL(basic(0xffffff, { map: clockTex(), transparent: true, alphaTest: 0.05 }), 0.30, 0.30, 2.103, 2.26, -0.42, { ry: -Math.PI / 2 });
  }

  // ===================== 8. 前窗内侧杂志架 =====================
  {
    const mcx = -1.43, mw = 2.30;
    B(M.tealD, mw + 0.02, 0.30, 0.26, mcx, 0.33, 0.18);
    B(M.orange, mw + 0.025, 0.022, 0.265, mcx, 0.465, 0.18, { outline: false });
    PL(basic(0xffffff, { map: magHeaderTex() }), 0.62, 0.155, mcx, 0.325, 0.312);
    B(M.wood, mw + 0.02, 0.64, 0.03, mcx, 0.80, 0.08);
    B(M.wood, 0.03, 0.64, 0.26, -2.565, 0.80, 0.21);
    B(M.wood, 0.03, 0.64, 0.26, -0.295, 0.80, 0.21);
    B(M.woodL, mw + 0.06, 0.036, 0.29, mcx, 1.147, 0.205);
    B(M.woodL, mw - 0.04, 0.03, 0.23, mcx, 0.495, 0.20);
    B(M.woodL, mw - 0.04, 0.026, 0.24, mcx, 0.80, 0.20);
    // 两排杂志（朝外 +Z，略后仰）
    PL(basic(0xffffff, { map: magazineTex(0) }), 2.04, 0.285, mcx, 0.66, 0.238, { rx: -0.14 });
    PL(basic(0xffffff, { map: magazineTex(1) }), 2.04, 0.285, mcx, 0.966, 0.262, { rx: -0.14 });
    B(M.woodL, 2.08, 0.036, 0.026, mcx, 0.527, 0.266);
    B(M.woodL, 2.08, 0.036, 0.026, mcx, 0.837, 0.292);
    PL(basic(0xffffff, { map: priceStripTex(9, 333) }), 2.05, 0.032, mcx, 0.554, 0.281);
    PL(basic(0xffffff, { map: priceStripTex(9, 339) }), 2.05, 0.032, mcx, 0.864, 0.307);
    // 顶部小牌（立牌）+ 小盆栽
    PL(basic(0xffffff, { map: magHeaderTex2() }), 0.40, 0.14, -1.96, 1.275, 0.262, { rx: -0.09 });
    B(M.woodD, 0.42, 0.16, 0.016, -1.96, 1.272, 0.25, { rx: -0.09, threshold: 30 });
    iBox(M.dark, -1.96, 1.19, 0.24, 0.18, 0.03, 0.10);
    // 盆栽（左端）
    CY_(toon(0xd9825b), 0.05, 0.075, -2.40, 1.203, 0.205, { rTop: 0.062, outline: true, seg: 14 });
    iSph('#4f9a5a', -2.40, 1.30, 0.205, 0.13, 0.15);
    iSph('#69b36a', -2.455, 1.275, 0.19, 0.09, 0.10);
    iSph('#3f8a50', -2.35, 1.28, 0.225, 0.09, 0.10);
    iSph('#7fc37a', -2.42, 1.355, 0.20, 0.08, 0.09);
    // 盆栽（右端靠中间）
    CY_(toon(0xf08a3c), 0.042, 0.065, -0.52, 1.198, 0.21, { rTop: 0.052, outline: true, seg: 12 });
    iSph('#5aa564', -0.52, 1.285, 0.21, 0.10, 0.12);
    iSph('#7fc37a', -0.56, 1.26, 0.20, 0.07, 0.08);
    iSph('#3f8a50', -0.48, 1.265, 0.225, 0.07, 0.08);
  }

  // ===================== 9. 左墙：卧式雪糕冰柜 =====================
  {
    const fx = -2.43, fz = -0.62;
    B(M.dark, 0.50, 0.06, 0.72, fx, 0.21, fz);
    B(M.white, 0.54, 0.50, 0.76, fx, 0.49, fz);                   // y0.24..0.74
    B(M.steel, 0.56, 0.07, 0.78, fx, 0.78, fz);
    // 顶面四边框
    B(M.steel, 0.58, 0.07, 0.035, fx, 0.785, fz + 0.3825);
    B(M.steel, 0.58, 0.07, 0.035, fx, 0.785, fz - 0.3825);
    B(M.steel, 0.035, 0.07, 0.78, fx - 0.2725, 0.785, fz);
    B(M.steel, 0.035, 0.07, 0.78, fx + 0.2725, 0.785, fz);
    // 冷光内腔 + 雪糕俯视图
    PL(basic(0xffffff, { map: iceCreamTex() }), 0.50, 0.72, fx, 0.795, fz, { flat: true });
    iLit(0xdff4ff, fx - 0.24, 0.812, fz, 0.012, 0.012, 0.70);
    iLit(0xdff4ff, fx + 0.24, 0.812, fz, 0.012, 0.012, 0.70);
    // 推拉玻璃顶
    PL(basic(0xffffff, { map: glassTex(), transparent: true, opacity: 0.95, depthWrite: false }), 0.27, 0.70, fx - 0.115, 0.872, fz, { flat: true, renderOrder: 4 });
    PL(basic(0xffffff, { map: glassTex(), transparent: true, opacity: 0.95, depthWrite: false }), 0.27, 0.70, fx + 0.115, 0.878, fz, { flat: true, renderOrder: 4 });
    B(M.steelD, 0.58, 0.02, 0.022, fx, 0.872, fz + 0.385);
    B(M.steelD, 0.58, 0.02, 0.022, fx, 0.872, fz - 0.385);
    iBox('#eef4f6', fx - 0.115, 0.892, fz, 0.03, 0.022, 0.11);
    iBox('#eef4f6', fx + 0.115, 0.898, fz, 0.03, 0.022, 0.11);
    // アイス贴纸：右侧（朝通道）与前侧（朝店门）
    PL(basic(0xffffff, { map: iceStickerTex(), transparent: true, depthWrite: false }), 0.42, 0.295, fx + 0.274, 0.52, fz, { ry: Math.PI / 2, renderOrder: 4 });
    PL(basic(0xffffff, { map: iceStickerTex(), transparent: true, depthWrite: false }), 0.40, 0.28, fx, 0.52, fz + 0.383, { renderOrder: 4 });
    addGlow(g, fx, 0.94, fz, 0.55, 0xd8f0ff, 0.14);
  }

  // ===================== 10. 后墙右端：员工门 / 储物柜 / 杂物 =====================
  {
    // 员工门 x1.52..2.06, y0.18..2.14
    B(M.tealD, 0.62, 0.07, 0.07, 1.79, 2.175, -2.855);
    B(M.tealD, 0.045, 1.96, 0.07, 1.498, 1.16, -2.855);
    B(M.tealD, 0.045, 1.96, 0.07, 2.093, 1.16, -2.855);
    B(toon(0xf4ecda), 0.54, 1.96, 0.035, 1.79, 1.16, -2.86);
    B(M.steelD, 0.50, 0.20, 0.014, 1.79, 0.31, -2.836);
    // 圆窗
    CY_(M.steel, 0.10, 0.024, 1.79, 1.84, -2.836, { rx: Math.PI / 2, seg: 22, outline: true });
    CY_(basic(0xcfe4ee), 0.08, 0.028, 1.79, 1.84, -2.834, { rx: Math.PI / 2, seg: 22 });
    // 门牌 STAFF ONLY
    PL(basic(0xffffff, { map: staffPlateTex() }), 0.36, 0.1575, 1.79, 2.035, -2.833);
    addGlow(g, 1.79, 2.03, -2.80, 0.3, 0xfff0d0, 0.14);
    // 把手
    B(M.steel, 0.03, 0.18, 0.035, 1.575, 1.03, -2.825);
    B(M.steel, 0.11, 0.026, 0.03, 1.625, 1.08, -2.818);
    // 门上小挂钩牌（CLOSED/OPEN）省略

    // 储物柜 x1.18..1.46
    B(M.steel, 0.28, 1.54, 0.28, 1.32, 0.95, -2.74);
    B(M.steelD, 0.30, 0.035, 0.30, 1.32, 1.735, -2.74);
    for (let i = 0; i < 3; i++) {
      PL(basic(0xffffff, { map: lockerTex() }), 0.245, 0.48, 1.32, 0.42 + i * 0.51, -2.598);
      iBox('#7d8a8e', 1.365, 0.45 + i * 0.51, -2.585, 0.018, 0.075, 0.02);
    }
    // 柜顶纸箱
    B(toon(0xd9b98a), 0.25, 0.16, 0.24, 1.31, 1.85, -2.75);
    iBox('#ead9b8', 1.31, 1.932, -2.75, 0.048, 0.006, 0.245);
    B(toon(0xe4c79a), 0.17, 0.11, 0.18, 1.35, 1.985, -2.73, { ry: 0.18 });
    iBox('#c9542e', 1.35, 1.985 + 0.056, -2.73, 0.07, 0.004, 0.08, { ry: 0.18 });
    // 拖把桶 + 拖把（储物柜前）
    CY_(toon(0x5bc0eb), 0.075, 0.20, 1.24, 0.30, -2.51, { rTop: 0.085, outline: true, seg: 14 });
    CY_(toon(0x2b9a8c), 0.065, 0.02, 1.24, 0.405, -2.51, { seg: 14 });
    CY_(M.steelD, 0.012, 0.12, 1.24, 0.47, -2.51, { seg: 8 });
    addCylBetween(g, [1.25, 0.40, -2.51], [1.36, 1.42, -2.585], 0.012, M.woodD);
    iBox('#e8e2d2', 1.24, 0.33, -2.51, 0.09, 0.06, 0.05);
  }

  // ===================== 11. 海报 / 贴纸 / 地面贴 =====================
  {
    // 窗内下角小海报（z≈0.331，位于窗两侧边缘，不挡中央主视线）
    const wp = (kind, x, y) => PL(basic(0xffffff, { map: posterTex(kind), transparent: true, alphaTest: 0.05 }), 0.32, 0.42, x, y, 0.331);
    wp('onigiri', -2.44, 1.42);
    wp('rain', -2.44, 0.86);
    wp('karaage', 0.87, 1.42);
    wp('coffee', 0.87, 0.86);
    // 门内侧 自動ドア 圆贴
    PL(basic(0xffffff, { map: autoDoorTex(), transparent: true, alphaTest: 0.05 }), 0.25, 0.25, 1.52, 1.86, 0.330);
    // 墙面 POP
    PL(basic(0xffffff, { map: posterTex('matcha'), transparent: true, alphaTest: 0.05 }), 0.30, 0.394, -2.70, 1.60, -1.68, { ry: Math.PI / 2 });
    PL(basic(0xffffff, { map: posterTex('ice'), transparent: true, alphaTest: 0.05 }), 0.30, 0.394, -2.70, 1.56, -0.63, { ry: Math.PI / 2 });
    PL(basic(0xffffff, { map: posterTex('rain'), transparent: true, alphaTest: 0.05 }), 0.30, 0.394, 0.42, 2.62, -2.878);
    // 地面贴
    PL(basic(0xffffff, { map: matTex() }), 0.60, 0.30, 1.52, 0.187, 0.045, { flat: true, renderOrder: 4 });
    PL(basic(0xffffff, { map: cautionTex(), transparent: true, alphaTest: 0.02 }), 0.50, 0.25, 1.52, 0.188, -0.30, { flat: true, renderOrder: 4 });
    PL(basic(0xffffff, { map: arrowTex(), transparent: true, alphaTest: 0.02 }), 0.44, 0.157, 1.52, 0.188, -0.60, { flat: true, renderOrder: 4 });
    PL(basic(0xffffff, { map: footTex(), transparent: true, alphaTest: 0.02 }), 0.34, 0.34, 1.52, 0.188, -0.95, { flat: true, renderOrder: 4 });
    PL(basic(0xffffff, { map: footTex(), transparent: true, alphaTest: 0.02 }), 0.34, 0.34, 1.52, 0.188, -1.28, { flat: true, renderOrder: 4 });
    // 门内左侧：购物篮叠放
    for (let i = 0; i < 3; i++) B(i === 2 ? M.orange : toon(0xe9a23c), 0.30, 0.06, 0.22, 1.02, 0.213 + i * 0.056, 0.12, { outline: i === 2 });
    B(M.dark, 0.312, 0.016, 0.232, 1.02, 0.352, 0.12, { outline: false });
    iBox(M.dark, 1.02, 0.40, 0.20, 0.28, 0.018, 0.018);
    iBox(M.dark, 1.02, 0.40, 0.04, 0.28, 0.018, 0.018);
  }

  // ===================== 12. 关东煮蒸汽（缓慢飘动） =====================
  const steamSprites = [];
  {
    const sTex = steamTex();
    for (let i = 0; i < 4; i++) {
      const sm = new THREE.SpriteMaterial({ map: sTex, transparent: true, opacity: 0, depthWrite: false, color: 0xfffaf0 });
      const sp = new THREE.Sprite(sm);
      sp.position.set(1.54 + i * 0.035, 1.42, -1.95 - (i % 2) * 0.06);
      sp.scale.setScalar(0.16);
      sp.renderOrder = 7;
      g.add(sp);
      steamSprites.push(sp);
    }
    ctx.updaters.push((t) => {
      for (let i = 0; i < steamSprites.length; i++) {
        const sp = steamSprites[i];
        const ph = ((t * 0.24 + i * 0.27) % 1 + 1) % 1;
        sp.position.y = 1.44 + ph * 0.46;
        sp.position.x = 1.53 + i * 0.042 + Math.sin(t * 0.8 + i * 1.9) * 0.035;
        sp.position.z = -1.95 + ((i % 2) ? 0.05 : -0.02);
        const s = 0.13 + ph * 0.24;
        sp.scale.set(s, s, 1);
        sp.material.opacity = Math.sin(Math.PI * Math.min(1, ph * 1.12)) * 0.4 * (1 - ph * 0.3) + 0.015;
      }
    });
  }

  // ===================== 13. 实例化落地 =====================
  {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const makeInst = (list, geo, mat, name, order) => {
      if (!list.length) return null;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      m.name = name;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        dummy.position.set(it.x, it.y, it.z);
        dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        col.set(it.c === undefined ? '#ffffff' : it.c);
        m.setColorAt(i, col);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.frustumCulled = false;
      if (order !== undefined) m.renderOrder = order;
      g.add(m);
      return m;
    };
    const whiteToon = toon(0xffffff);
    makeInst(lists.box, new THREE.BoxGeometry(1, 1, 1), whiteToon, 'intBoxes');
    makeInst(lists.cyl, new THREE.CylinderGeometry(0.5, 0.5, 1, 12), whiteToon, 'intCyls');
    makeInst(lists.cup, new THREE.CylinderGeometry(0.5, 0.37, 1, 12), whiteToon, 'intCups');
    makeInst(lists.bot, bottleGeo(), whiteToon, 'intBottles');
    makeInst(lists.tri, onigiriGeo(), whiteToon, 'intTri');
    makeInst(lists.sph, new THREE.SphereGeometry(0.5, 10, 8), whiteToon, 'intSpheres');
    makeInst(lists.lit, new THREE.BoxGeometry(1, 1, 1), basic(0xffffff), 'intLit');
    makeInst(lists.glass.map((q) => ({ c: '#ffffff', x: q.x, y: q.y, z: q.z, sx: q.w, sy: q.h, sz: q.d })), new THREE.BoxGeometry(1, 1, 1), basic(0xffffff, { transparent: true, opacity: 0.15, depthWrite: false }), 'intGlass', 4);
  }

  // ===================== 14. 室内灯光 =====================
  const lightDefs = [
    { name: 'drinkCool', c: 0xe4f1ff, i: 4.2, d: 8, x: -1.72, y: 2.12, z: -1.95 },
    { name: 'mainWarm', c: 0xffd2a0, i: 6.4, d: 9, x: 0.30, y: 2.42, z: -1.20 },
    { name: 'counterWarm', c: 0xffcf9a, i: 4.6, d: 8, x: 1.50, y: 2.25, z: -0.85 },
    { name: 'frontWarm', c: 0xffd6a8, i: 2.8, d: 7, x: -1.95, y: 2.25, z: -0.50 },
  ];
  const lights = [];
  for (const ld of lightDefs) {
    const l = new THREE.PointLight(ld.c, ld.i, ld.d, 2);
    l.position.set(ld.x, ld.y, ld.z);
    l.name = 'intLight_' + ld.name;
    g.add(l);
    lights.push(l);
  }
  ctx.refs.interiorLights = lights;

  // 场景统计（调试用，不覆盖 window.__app）
  let meshCount = 0, triCount = 0;
  g.traverse((o) => {
    if (o.isMesh) {
      meshCount++;
      const geo = o.geometry;
      if (geo && geo.index) triCount += (geo.index.count / 3) * (o.isInstancedMesh ? o.count : 1);
      else if (geo && geo.attributes.position) triCount += (geo.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : 1);
    }
  });
  ctx.refs.interiorStats = { meshCount, triCount: Math.round(triCount), lights: lights.length };
  return g;
}
