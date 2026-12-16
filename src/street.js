// 雨夜便利店街角 —— 街角外景（邻楼 / 小巷 / 自动贩卖机 / 自行车 / 伞架 / 路灯 / 电线杆电线 / 路牌 / 护栏 / 公告栏 / 后巷 / 信号灯）
// 只负责 store.js 与 ground.js 之外的街角道具与邻楼；不建便利店本体、雨棚、招牌、门窗，也不建路面标线。
import * as THREE from 'three';
import { L, C } from './layout.js';
import { buildCatRoom } from './catroom.js';
import { buildVending3D } from './vending3d.js';
import {
  toon, basic, addBox, addCyl, addSphere, addPlane, addMesh, addOutline, addTube, addCylBetween,
  addGlow, addLightPool, addBlobShadow, addWire, canvasTex, roundRect, drawText, JP, EN, JP_BRUSH,
  glowTexture, mulberry32, clamp, lerp,
} from './core.js';

const PI = Math.PI;
const TAU = PI * 2;
const YS = 0.1215;   // 人行道顶面
const YP = 0.062;    // 停车位 / 小巷 / 后巷水泥地顶面
const YR = 0.006;    // 沥青路面

// ============================================================
// 小工具
// ============================================================
function G(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}
const colorArr = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
function css(rgb, a = 1) {
  return a === 1
    ? `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`
    : `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${a})`;
}
const rgba = (hex, a = 1) => `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${a})`;
function dot(g, x, y, r, color) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = color; g.fill(); }
function rrect(g, x, y, w, h, r, fill, stroke, lw = 2) {
  roundRect(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function fillGrad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) gr.addColorStop(p, c);
  return gr;
}
// 独立材质的发光 sprite（用于需要动画的光晕）
function makeGlow(parent, x, y, z, size, color, opacity = 0.5, aspect = 1) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false,
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size * aspect, 1);
  s.renderOrder = 6;
  parent.add(s);
  return s;
}
function blob(parent, x, z, w, d, opacity = 0.42, y = null) {
  return addBlobShadow(parent, x, y === null ? YS + 0.0018 : y, z, w, d, opacity);
}

// ============================================================
// 画布贴图：墙面 / 卷帘 / 门窗 / 霓虹
// ============================================================
function plasterTex(baseHex, seed = 1, w = 512, h = 512) {
  const base = colorArr(baseHex);
  return canvasTex(w, h, (g) => {
    const rnd = mulberry32(seed);
    g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w, y = rnd() * h, r = 24 + rnd() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const d = rnd() > 0.48 ? 1 : -1;
      gr.addColorStop(0, d > 0 ? 'rgba(255,238,228,0.09)' : 'rgba(14,10,24,0.14)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 22; i++) {
      const x = rnd() * w, top = rnd() * h * 0.35, len = h * (0.2 + rnd() * 0.5);
      const gr = g.createLinearGradient(0, top, 0, top + len);
      gr.addColorStop(0, 'rgba(16,14,28,0.26)'); gr.addColorStop(0.7, 'rgba(16,14,28,0.08)'); gr.addColorStop(1, 'rgba(16,14,28,0)');
      g.fillStyle = gr; g.fillRect(x, top, 2 + rnd() * 6, len);
    }
    g.strokeStyle = 'rgba(16,13,24,0.34)'; g.lineWidth = 1.1;
    for (let i = 0; i < 3; i++) {
      let x = rnd() * w, y = rnd() * h * 0.5;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (rnd() - 0.5) * 36; y += 12 + rnd() * 24; g.lineTo(x, y); }
      g.stroke();
    }
    const vg = g.createLinearGradient(0, h * 0.78, 0, h);
    vg.addColorStop(0, 'rgba(10,8,18,0)'); vg.addColorStop(1, 'rgba(10,8,18,0.32)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  });
}

// 旧式小方砖（1F 墨绿灰）
function tileTex(baseHex, seed = 2, w = 512, h = 512, cols = 8, rows = 12) {
  const base = colorArr(baseHex);
  return canvasTex(w, h, (g) => {
    const rnd = mulberry32(seed);
    g.fillStyle = '#1b2425'; g.fillRect(0, 0, w, h);
    const tw = w / cols, th = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = 0.82 + rnd() * 0.36;
        const moss = rnd() > 0.86 ? 1 : 0;
        const col = moss ? [base[0] * 0.7, base[1] * 1.05, base[2] * 0.7] : [base[0] * v, base[1] * v, base[2] * v];
        g.fillStyle = css(col);
        g.fillRect(c * tw + 1.5, r * th + 1.5, tw - 3, th - 3);
        // 釉面高光
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(c * tw + 3, r * th + 3, tw - 6, 3);
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(c * tw + 3, r * th + th - 6, tw - 6, 3);
      }
    }
    // 雨痕 + 污渍
    for (let i = 0; i < 16; i++) {
      const x = rnd() * w, top = rnd() * h * 0.3, len = h * (0.2 + rnd() * 0.5);
      const gr = g.createLinearGradient(0, top, 0, top + len);
      gr.addColorStop(0, 'rgba(8,10,14,0.34)'); gr.addColorStop(1, 'rgba(8,10,14,0)');
      g.fillStyle = gr; g.fillRect(x, top, 3 + rnd() * 7, len);
    }
    const vg = g.createLinearGradient(0, h * 0.7, 0, h);
    vg.addColorStop(0, 'rgba(5,8,12,0)'); vg.addColorStop(1, 'rgba(5,8,12,0.45)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  });
}

function brickTex(baseHex = 0x7a5a50, seed = 3, w = 512, h = 256, rows = 6, cols = 5) {
  const base = colorArr(baseHex);
  return canvasTex(w, h, (g) => {
    const rnd = mulberry32(seed);
    g.fillStyle = '#2a252c'; g.fillRect(0, 0, w, h);
    const bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (w / cols / 2);
      for (let c = -1; c <= cols; c++) {
        const v = 0.74 + rnd() * 0.5;
        const warm = rnd() * 18;
        g.fillStyle = css([base[0] * v + warm, base[1] * v, base[2] * v]);
        g.fillRect(c * (w / cols) + off + 2, r * bh + 2, w / cols - 4, bh - 4);
        g.fillStyle = 'rgba(255,230,210,0.07)';
        g.fillRect(c * (w / cols) + off + 2, r * bh + 2, w / cols - 4, 2.5);
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = rnd() * w, top = rnd() * h * 0.4, len = h * (0.3 + rnd() * 0.5);
      const gr = g.createLinearGradient(0, top, 0, top + len);
      gr.addColorStop(0, 'rgba(8,10,14,0.35)'); gr.addColorStop(1, 'rgba(8,10,14,0)');
      g.fillStyle = gr; g.fillRect(x, top, 4 + rnd() * 8, len);
    }
  });
}

// 邻楼 1F 卷帘门（横纹 + 旧海报 + 涂鸦 + 门牌）
function shutterTex() {
  return canvasTex(480, 880, (g, w, h) => {
    const rnd = mulberry32(71);
    for (let y = 0; y < h; y += 24) {
      const gr = g.createLinearGradient(0, y, 0, y + 24);
      gr.addColorStop(0, '#8e95a2'); gr.addColorStop(0.2, '#aeb5c1'); gr.addColorStop(0.62, '#818996'); gr.addColorStop(0.9, '#616977'); gr.addColorStop(1, '#333a47');
      g.fillStyle = gr; g.fillRect(0, y, w, 24);
    }
    // 纵向不均匀色块
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '20,24,34' : '220,228,240'},${0.04 + rnd() * 0.06})`;
      g.fillRect(rnd() * w, 0, 20 + rnd() * 70, h);
    }
    // 两侧导轨阴影
    const sg = g.createLinearGradient(0, 0, 26, 0); sg.addColorStop(0, 'rgba(6,8,14,0.7)'); sg.addColorStop(1, 'rgba(6,8,14,0)');
    g.fillStyle = sg; g.fillRect(0, 0, 26, h);
    const sg2 = g.createLinearGradient(w - 26, 0, w, 0); sg2.addColorStop(0, 'rgba(6,8,14,0)'); sg2.addColorStop(1, 'rgba(6,8,14,0.7)');
    g.fillStyle = sg2; g.fillRect(w - 26, 0, 26, h);
    // 底部锈水
    for (let i = 0; i < 12; i++) {
      const x = rnd() * w, len = 60 + rnd() * 150;
      const gr = g.createLinearGradient(0, h - len, 0, h);
      gr.addColorStop(0, 'rgba(120,72,44,0)'); gr.addColorStop(1, `rgba(120,72,44,${0.25 + rnd() * 0.25})`);
      g.fillStyle = gr; g.fillRect(x, h - len, 10 + rnd() * 24, len);
    }
    g.fillStyle = 'rgba(8,10,16,0.5)'; g.fillRect(0, h - 26, w, 26);

    // 旧海报：夏祭り（褪色 + 撕角）
    g.save();
    g.translate(86, 260); g.rotate(-0.055);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(5, 7, 168, 218);
    g.fillStyle = '#d9c8a2'; g.fillRect(0, 0, 168, 218);
    g.fillStyle = '#b64a3a'; g.fillRect(0, 0, 168, 44);
    drawText(g, '夏祭り', 84, 24, { size: 30, color: '#f8e8c8', weight: 800 });
    g.fillStyle = '#3c4f7e'; g.fillRect(14, 58, 140, 86);
    for (const [fx, fy] of [[46, 92], [104, 82], [128, 110]]) {
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; dot(g, fx + Math.cos(a) * 16, fy + Math.sin(a) * 16, 2.2, '#ffd98a'); }
    }
    drawText(g, '8月17日(土)', 84, 168, { size: 22, color: '#3a2e28', weight: 700 });
    drawText(g, '雨宿神社 境内', 84, 194, { size: 15, color: '#5a4a3c', weight: 600 });
    // 撕角
    g.fillStyle = '#8b929e';
    g.beginPath(); g.moveTo(168, 160); g.lineTo(128, 218); g.lineTo(168, 218); g.closePath(); g.fill();
    // 污渍
    g.fillStyle = 'rgba(40,30,24,0.18)';
    for (let i = 0; i < 8; i++) dot(g, rnd() * 168, rnd() * 218, 8 + rnd() * 20, 'rgba(40,30,24,0.1)');
    g.restore();

    // 白色贴纸：营业时间
    g.save(); g.translate(232, 322); g.rotate(0.035);
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(3, 4, 150, 94);
    g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 150, 94);
    g.strokeStyle = '#8a2f2a'; g.lineWidth = 3; g.strokeRect(5, 5, 140, 84);
    drawText(g, '営業時間', 75, 26, { size: 21, color: '#8a2f2a', weight: 800 });
    drawText(g, '18:00 - 24:00', 75, 52, { size: 18, color: '#3a3632', weight: 700, font: EN });
    drawText(g, '定休日 日曜', 75, 74, { size: 15, color: '#5a5048', weight: 600 });
    g.restore();

    // 小贴纸
    g.save(); g.translate(64, 604); g.rotate(-0.08);
    rrect(g, 0, 0, 132, 46, 8, '#2b5e74');
    drawText(g, '雨音商店', 66, 24, { size: 23, color: '#e9f2f2', weight: 700 });
    g.restore();

    // 粉笔涂鸦
    g.save(); g.translate(310, 660); g.rotate(-0.06);
    g.strokeStyle = 'rgba(235,238,244,0.55)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 40); g.quadraticCurveTo(30, 0, 62, 36); g.quadraticCurveTo(90, 4, 120, 40); g.stroke();
    g.beginPath(); g.moveTo(26, 62); g.quadraticCurveTo(62, 84, 98, 62); g.stroke();
    dot(g, 30, 34, 4, 'rgba(235,238,244,0.6)'); dot(g, 88, 34, 4, 'rgba(235,238,244,0.6)');
    g.restore();

    // 底部把手凹槽
    g.fillStyle = 'rgba(20,24,32,0.8)'; rrect(g, 190, 742, 100, 24, 8, 'rgba(20,24,32,0.85)');
    g.fillStyle = 'rgba(210,215,224,0.35)'; g.fillRect(198, 746, 84, 4);
  });
}

// 邻楼侧面小木门
function sideDoorTex() {
  return canvasTex(224, 560, (g, w, h) => {
    g.fillStyle = '#3a4d4c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `rgba(${i % 2 ? '255,240,220' : '10,16,20'},0.05)`;
      g.fillRect(i * 32, 0, 32, h);
    }
    // 木纹
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(12,20,22,${0.12 + Math.random() * 0.12})`; g.lineWidth = 1.2;
      g.beginPath(); const x = 8 + Math.random() * (w - 16); g.moveTo(x, 0); g.bezierCurveTo(x + 4, h * 0.3, x - 4, h * 0.6, x + 2, h); g.stroke();
    }
    // 上下门芯板
    for (const [py, ph] of [[50, 200], [292, 220]]) {
      g.strokeStyle = 'rgba(8,14,16,0.75)'; g.lineWidth = 5; g.strokeRect(30, py, w - 60, ph);
      g.strokeStyle = 'rgba(190,205,200,0.16)'; g.lineWidth = 2; g.strokeRect(35, py + 5, w - 70, ph - 10);
      g.fillStyle = 'rgba(8,14,16,0.25)'; g.fillRect(33, py + 3, w - 66, ph - 6);
    }
    // 上方小毛玻璃窗（暖光微亮）
    const wg = fillGrad(g, 0, 16, 0, 132, [[0, '#ffdda0'], [1, '#c98443']]);
    g.fillStyle = wg; g.fillRect(42, 22, w - 84, 96);
    g.strokeStyle = '#1d2b2c'; g.lineWidth = 6; g.strokeRect(42, 22, w - 84, 96);
    g.beginPath(); g.moveTo(w / 2, 22); g.lineTo(w / 2, 118); g.stroke();
    g.fillStyle = 'rgba(255,245,230,0.22)'; g.beginPath(); g.moveTo(50, 22); g.lineTo(90, 22); g.lineTo(60, 118); g.lineTo(50, 118); g.closePath(); g.fill();
    // 门把手
    g.fillStyle = '#c8a55c'; dot(g, 186, 300, 12, '#c8a55c'); dot(g, 186, 300, 6, '#6a522a');
    g.fillStyle = '#b08c48'; g.fillRect(170, 300, 28, 6);
    // 门牌
    rrect(g, 76, 350, 72, 96, 6, '#e6dcc4', '#7a5b38', 4);
    drawText(g, '雨', 112, 382, { size: 34, color: '#3c3027', weight: 800, font: JP_BRUSH });
    drawText(g, '音', 112, 420, { size: 34, color: '#3c3027', weight: 800, font: JP_BRUSH });
    // 底部水渍
    const dg = fillGrad(g, 0, h - 90, 0, h, [[0, 'rgba(6,10,12,0)'], [1, 'rgba(6,10,12,0.6)']]);
    g.fillStyle = dg; g.fillRect(0, h - 90, w, 90);
  });
}

// 2F 暖黄亮窗（室内剪影 + 半拉蕾丝窗帘 + 猫）
function window2FTex() {
  return canvasTex(512, 480, (g, w, h) => {
    const bg = fillGrad(g, 0, 0, 0, h, [[0, '#ffe8b0'], [0.55, '#ffcf7c'], [1, '#e79a4b']]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const gl = g.createRadialGradient(360, 120, 10, 360, 120, 300);
    gl.addColorStop(0, 'rgba(255,248,220,0.95)'); gl.addColorStop(0.5, 'rgba(255,220,150,0.4)'); gl.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = gl; g.fillRect(0, 0, w, h);
    // 吊灯
    g.strokeStyle = 'rgba(90,55,30,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(390, 0); g.lineTo(390, 56); g.stroke();
    g.fillStyle = '#fff3c8'; g.beginPath(); g.moveTo(360, 86); g.quadraticCurveTo(390, 50, 420, 86); g.closePath(); g.fill();
    // 窗帘（左半）
    g.fillStyle = 'rgba(255,243,220,0.88)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(205, 0); g.quadraticCurveTo(196, 280, 214, 476); g.lineTo(0, 476); g.closePath(); g.fill();
    for (let i = 0; i < 7; i++) {
      const x = 18 + i * 28;
      g.strokeStyle = 'rgba(150,110,70,' + (0.16 + 0.06 * (i % 2)) + ')'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x - 8 + i * 2, 240, x + 6, 476); g.stroke();
    }
    g.fillStyle = 'rgba(255,250,238,0.92)';
    for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(12 + i * 27, 462, 15, 0, PI); g.fill(); }
    g.strokeStyle = 'rgba(180,140,90,0.5)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(205, 0); g.quadraticCurveTo(196, 280, 214, 476); g.stroke();
    // 书架剪影
    g.fillStyle = 'rgba(120,72,40,0.55)';
    g.fillRect(420, 150, 92, 12); g.fillRect(420, 260, 92, 12); g.fillRect(420, 370, 92, 12);
    const cols = ['#b0583f', '#7d5a8a', '#4f7f7a', '#c2924a', '#5a6a9a', '#9a4f5a'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
      const bx = 426 + i * 13, bh = 40 + ((i * 37 + r * 13) % 28);
      g.fillStyle = cols[(i + r * 2) % 6]; g.globalAlpha = 0.62; g.fillRect(bx, 150 + r * 110 - bh, 10, bh); g.globalAlpha = 1;
    }
    // 窗台上的猫
    g.fillStyle = '#4a2e26';
    g.beginPath(); g.ellipse(330, 420, 62, 62, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(330, 340, 44, 40, 0, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(294, 320); g.lineTo(298, 282); g.lineTo(322, 304); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(366, 320); g.lineTo(362, 282); g.lineTo(338, 304); g.closePath(); g.fill();
    g.strokeStyle = '#4a2e26'; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath(); g.moveTo(280, 448); g.quadraticCurveTo(230, 462, 250, 478); g.stroke();
    g.fillStyle = 'rgba(255,230,150,0.95)';
    g.beginPath(); g.ellipse(314, 340, 6, 8, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(346, 340, 6, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a1a16';
    g.beginPath(); g.ellipse(314, 340, 2.4, 6, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(346, 340, 2.4, 6, 0, 0, TAU); g.fill();
    // 玻璃反光
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath(); g.moveTo(250, 0); g.lineTo(360, 0); g.lineTo(210, 480); g.lineTo(100, 480); g.closePath(); g.fill();
  });
}

// 竖挂霓虹牌：スナック 雨音
function neonSignTex() {
  return canvasTex(256, 880, (g, w, h) => {
    const bg = fillGrad(g, 0, 0, w, h, [[0, '#22102e'], [0.5, '#190e26'], [1, '#2a0f2b']]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // 雨滴底纹
    for (let i = 0; i < 22; i++) {
      const x = 16 + (i * 53) % 224, y = 30 + (i * 97) % 820;
      g.strokeStyle = 'rgba(120,200,255,0.10)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 14); g.stroke();
    }
    const neon = (draw, color, width = 6, blur = 16, core = '#fff0f8') => {
      g.save();
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.shadowColor = color; g.shadowBlur = blur * 2;
      g.strokeStyle = color; g.lineWidth = width; draw();
      g.shadowBlur = blur; g.strokeStyle = color; g.lineWidth = width; draw();
      g.shadowBlur = 0; g.strokeStyle = core; g.lineWidth = Math.max(1.5, width * 0.36); draw();
      g.restore();
    };
    // 外框霓虹
    neon(() => { roundRect(g, 18, 18, w - 36, h - 36, 26); g.stroke(); }, '#ff4fa0', 7, 16);
    neon(() => { roundRect(g, 30, 30, w - 60, h - 60, 18); g.stroke(); }, '#ff9ad0', 2.5, 8, '#ffe6f4');
    // 顶部 SNACK
    g.save(); g.shadowColor = '#7fe6ff'; g.shadowBlur = 14;
    drawText(g, 'S N A C K', w / 2, 84, { size: 25, color: '#9ff0ff', weight: 700, font: EN });
    g.restore();
    // スナック（竖排）
    const chars = ['ス', 'ナ', 'ッ', 'ク'];
    chars.forEach((ch, i) => {
      g.save(); g.shadowColor = '#ff6ab5'; g.shadowBlur = 18;
      drawText(g, ch, w / 2, 152 + i * 62, { size: 54, color: '#ffd0e8', weight: 700 });
      g.shadowBlur = 0; drawText(g, ch, w / 2, 152 + i * 62, { size: 54, color: '#ffeaf4', weight: 700 });
      g.restore();
    });
    // 圆环 + 雨音
    g.save();
    g.shadowColor = '#ff4fa0'; g.shadowBlur = 22; g.strokeStyle = '#ff5fa8'; g.lineWidth = 5;
    g.beginPath(); g.arc(w / 2, 574, 96, 0, TAU); g.stroke();
    g.shadowBlur = 8; g.strokeStyle = '#ffc0de'; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, 574, 96, 0, TAU); g.stroke();
    g.restore();
    g.save();
    g.shadowColor = '#ff2f8d'; g.shadowBlur = 34;
    drawText(g, '雨', w / 2, 540, { size: 112, color: '#ff5fa8', weight: 800, font: JP_BRUSH });
    drawText(g, '音', w / 2, 646, { size: 112, color: '#ff5fa8', weight: 800, font: JP_BRUSH });
    g.shadowBlur = 8;
    drawText(g, '雨', w / 2, 540, { size: 112, color: '#fff0f6', weight: 800, font: JP_BRUSH });
    drawText(g, '音', w / 2, 646, { size: 112, color: '#fff0f6', weight: 800, font: JP_BRUSH });
    g.restore();
    // 底部 OPEN + 2F
    g.save(); g.shadowColor = '#7fe6ff'; g.shadowBlur = 16;
    drawText(g, 'O P E N', w / 2, 780, { size: 30, color: '#a8f2ff', weight: 700, font: EN });
    g.restore();
    g.save(); g.shadowColor = '#ffb36b'; g.shadowBlur = 10;
    drawText(g, '2F  ·  18:00-24:00', w / 2, 826, { size: 17, color: '#ffd9a8', weight: 600, font: EN });
    g.restore();
  });
}

// 空调外机正面格栅
let _ventTex = null;
function ventGrilleTex() {
  if (_ventTex) return _ventTex;
  _ventTex = canvasTex(256, 192, (g, w, h) => {
    const bg = fillGrad(g, 0, 0, 0, h, [[0, '#d5d9e0'], [1, '#a9b0bc']]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7c8492'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    // 风扇圆
    g.fillStyle = '#30343e'; g.beginPath(); g.arc(92, 96, 74, 0, TAU); g.fill();
    g.fillStyle = '#414754'; g.beginPath(); g.arc(92, 96, 66, 0, TAU); g.fill();
    g.strokeStyle = '#1c1f26'; g.lineWidth = 5;
    for (let r = 14; r <= 62; r += 12) { g.beginPath(); g.arc(92, 96, r, 0, TAU); g.stroke(); }
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      g.beginPath(); g.moveTo(92, 96); g.lineTo(92 + Math.cos(a) * 64, 96 + Math.sin(a) * 64); g.stroke();
    }
    g.fillStyle = '#9098a8'; g.beginPath(); g.arc(92, 96, 12, 0, TAU); g.fill();
    g.strokeStyle = '#7b8392'; g.lineWidth = 3; g.beginPath(); g.arc(92, 96, 74, 0, TAU); g.stroke();
    // 右侧铭牌 & 百叶
    rrect(g, 186, 30, 52, 32, 4, '#3d4452');
    drawText(g, '雨音', 212, 47, { size: 19, color: '#cfd6e2', weight: 700 });
    g.fillStyle = '#8a91a0';
    for (let i = 0; i < 5; i++) g.fillRect(182, 84 + i * 14, 58, 5);
    g.fillStyle = 'rgba(120,70,40,0.28)'; g.fillRect(0, h - 18, w, 18);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(90,60,40,0.2)'; g.fillRect(30 + i * 46, 150 + (i % 2) * 8, 5, 40); }
  });
  return _ventTex;
}

// 小木牌：雨音商店
function woodSignTex() {
  return canvasTex(512, 128, (g, w, h) => {
    const bg = fillGrad(g, 0, 0, 0, h, [[0, '#6e4f33'], [1, '#4a3322']]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      g.strokeStyle = `rgba(20,12,8,${0.1 + (i % 4) * 0.04})`; g.lineWidth = 2;
      const y = 8 + i * 4.8; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 3, w * 0.6, y - 3, w, y + 1); g.stroke();
    }
    g.strokeStyle = 'rgba(230,200,150,0.22)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    drawText(g, '雨音商店', w / 2, h / 2 + 3, { size: 56, color: '#e9d3a4', weight: 700, font: JP_BRUSH, spacing: 10 });
    drawText(g, '酒・たばこ・雑貨', 90, 28, { size: 17, color: '#c4a678', weight: 600 });
    drawText(g, '創業 昭和38年', w - 96, h - 26, { size: 15, color: '#bfa172', weight: 600 });
  });
}

// 侧面旧窗（暗，带雨痕）
function dimWindowTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const bg = fillGrad(g, 0, 0, w, h, [[0, '#33405a'], [1, '#1b2436']]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,150,190,0.10)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(110, 0); g.lineTo(40, 256); g.lineTo(0, 256); g.lineTo(0, 120); g.closePath(); g.fill();
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(10,14,24,0.28)'; g.fillRect(20 + i * 28, 0, 3 + (i % 3) * 2, 90 + (i * 37) % 130); }
  });
}

// ============================================================
// 画布贴图：公告栏海报（统一 300×400 坐标系）
// ============================================================
function drawPoster(g, kind, x, y, w, h) {
  g.save();
  g.translate(x, y); g.scale(w / 300, h / 400);
  g.beginPath(); g.rect(0, 0, 300, 400); g.clip();
  if (kind === 'matsuri') {
    g.fillStyle = fillGrad(g, 0, 0, 0, 400, [[0, '#2b3b6e'], [1, '#1a2446']]); g.fillRect(0, 0, 300, 400);
    const fw = (cx, cy, r, cols) => {
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * TAU, rr = r * (0.55 + (i % 3) * 0.24);
        dot(g, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 3.1, cols[i % cols.length]);
      }
    };
    fw(232, 74, 46, ['#ffd27a', '#ff8a66', '#ffe9b0']); fw(64, 108, 34, ['#8fe6ff', '#ffd27a', '#ff9fd0']); fw(150, 44, 22, ['#ffd27a', '#ff9fd0']);
    for (const [lx, ly] of [[38, 44], [264, 152]]) {
      g.fillStyle = '#e0503e'; g.beginPath(); g.ellipse(lx, ly, 13, 18, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffd27a'; g.fillRect(lx - 8, ly - 20, 16, 4); g.fillRect(lx - 8, ly + 16, 16, 4);
    }
    drawText(g, '第42回 雨宿神社', 150, 52, { size: 20, color: '#ffe9c0', weight: 600 });
    drawText(g, '夏祭り', 150, 130, { size: 74, color: '#ffe28a', weight: 800, stroke: '#7a2c1f', strokeWidth: 8, shadow: 'rgba(255,120,80,0.65)', shadowBlur: 18 });
    g.fillStyle = '#e8583f'; roundRect(g, 108, 180, 84, 112, 20); g.fill();
    g.strokeStyle = '#ffd58a'; g.lineWidth = 3;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(114, 180 + i * 21); g.lineTo(186, 180 + i * 21); g.stroke(); }
    g.fillStyle = '#2a2030'; g.fillRect(112, 172, 76, 10); g.fillRect(112, 290, 76, 10);
    drawText(g, '祭', 150, 238, { size: 58, color: '#fff3d0', weight: 800 });
    drawText(g, '8月17日(土) 18:00〜21:00', 150, 328, { size: 21, color: '#fff5e2', weight: 700 });
    drawText(g, '盆踊り・夜店・花火', 150, 360, { size: 19, color: '#ffd9a0', weight: 600 });
    g.fillStyle = '#e8583f'; g.fillRect(0, 380, 300, 20);
    drawText(g, '雨宿神社 境内', 150, 390, { size: 13, color: '#fff2dc', weight: 600 });
  } else if (kind === 'bousai') {
    g.fillStyle = '#f5ecd8'; g.fillRect(0, 0, 300, 400);
    g.fillStyle = '#e07a45'; g.fillRect(0, 0, 300, 92);
    drawText(g, '雨宿町内会', 150, 26, { size: 16, color: '#ffe8d4', weight: 600, spacing: 4 });
    drawText(g, '防災訓練', 150, 62, { size: 46, color: '#fff6e6', weight: 800, spacing: 6 });
    // 扩音器
    g.save(); g.translate(60, 150);
    g.fillStyle = '#f0b43c'; g.beginPath(); g.moveTo(0, 12); g.lineTo(52, -8); g.lineTo(52, 44); g.lineTo(0, 24); g.closePath(); g.fill();
    g.fillStyle = '#3a3a44'; g.fillRect(50, -12, 10, 60); rrect(g, 10, 24, 18, 32, 5, '#3a3a44');
    g.strokeStyle = '#d98a2b'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(72 + i * 10, 18, 14 + i * 9, -0.6, 0.6); g.stroke(); }
    g.restore();
    drawText(g, '9月1日(日)', 208, 146, { size: 32, color: '#2a2a35', weight: 800 });
    drawText(g, '9:00〜11:30', 208, 184, { size: 23, color: '#b8542b', weight: 700, font: EN });
    g.fillStyle = '#2a2a35'; g.fillRect(36, 222, 228, 3);
    drawText(g, '雨宿小学校 校庭', 150, 252, { size: 24, color: '#2a2a35', weight: 700 });
    drawText(g, '消火器体験・炊き出し・安否確認', 150, 292, { size: 17, color: '#5a5348', weight: 600 });
    rrect(g, 46, 318, 208, 42, 10, '#2a2a35');
    drawText(g, '参加無料・どなたでも', 150, 340, { size: 19, color: '#ffe1c4', weight: 700 });
    drawText(g, '雨宿町内会', 150, 386, { size: 13, color: '#7a6a58', weight: 600 });
  } else if (kind === 'cat') {
    g.fillStyle = fillGrad(g, 0, 0, 0, 400, [[0, '#fbf2c9'], [1, '#f0e0a8']]); g.fillRect(0, 0, 300, 400);
    g.fillStyle = '#3d3327'; g.fillRect(0, 0, 300, 74);
    drawText(g, '迷い猫', 150, 38, { size: 44, color: '#ffe9a8', weight: 800, spacing: 10 });
    // 猫头
    g.save(); g.translate(150, 164);
    g.fillStyle = '#c99b62';
    g.beginPath(); g.moveTo(-60, -20); g.lineTo(-70, -72); g.lineTo(-24, -46); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(60, -20); g.lineTo(70, -72); g.lineTo(24, -46); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(0, 0, 62, 52, 0, 0, TAU); g.fill();
    g.fillStyle = '#e9c58f'; g.beginPath(); g.ellipse(0, 18, 30, 24, 0, 0, TAU); g.fill();
    g.fillStyle = '#3a2a1c'; g.beginPath(); g.ellipse(-25, -8, 8, 10, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(25, -8, 8, 10, 0, 0, TAU); g.fill();
    g.fillStyle = '#e08a86'; g.beginPath(); g.moveTo(-7, 10); g.lineTo(7, 10); g.lineTo(0, 19); g.closePath(); g.fill();
    g.strokeStyle = '#6a4a2c'; g.lineWidth = 2.5; g.lineCap = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 20, 22); g.lineTo(s * 58, 16); g.stroke(); g.beginPath(); g.moveTo(s * 20, 28); g.lineTo(s * 58, 34); g.stroke(); }
    g.strokeStyle = '#8a5a2c'; g.lineWidth = 6;
    for (const [dx, dy] of [[-22, -36], [0, -42], [22, -36]]) { g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx + 8, dy + 18); g.stroke(); }
    g.restore();
    drawText(g, 'さがしています', 150, 250, { size: 25, color: '#7a3a22', weight: 800, spacing: 2 });
    drawText(g, '名前：あめ（茶トラ・オス）', 150, 290, { size: 19, color: '#3a3228', weight: 700 });
    drawText(g, '雨宿3丁目付近でいなくなりました', 150, 322, { size: 16, color: '#4a4036', weight: 600 });
    rrect(g, 30, 342, 240, 40, 8, '#3d3327');
    drawText(g, 'お心当たりは 雨宿町内会まで', 150, 362, { size: 16, color: '#f6e7b8', weight: 600 });
  } else if (kind === 'recycle') {
    g.fillStyle = fillGrad(g, 0, 0, 0, 400, [[0, '#eaf3e6'], [1, '#d6e8d8']]); g.fillRect(0, 0, 300, 400);
    g.fillStyle = '#3d7d58'; g.fillRect(0, 0, 300, 80);
    drawText(g, '資源ごみの日', 150, 42, { size: 42, color: '#f0f8e8', weight: 800, spacing: 3 });
    // 循环标志
    g.save(); g.translate(150, 142);
    g.strokeStyle = '#3d8a5c'; g.lineWidth = 11; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a0 = -PI / 2 + i * TAU / 3 + 0.18, a1 = a0 + TAU / 3 - 0.42;
      g.beginPath(); g.arc(0, 0, 34, a0, a1); g.stroke();
      g.fillStyle = '#3d8a5c'; const ax = Math.cos(a1) * 34, ay = Math.sin(a1) * 34;
      g.beginPath(); g.moveTo(ax + Math.cos(a1 + 0.35) * 15, ay + Math.sin(a1 + 0.35) * 15); g.lineTo(ax + Math.cos(a1 + 1.9) * 12, ay + Math.sin(a1 + 1.9) * 12); g.lineTo(ax + Math.cos(a1 - 1.2) * 12, ay + Math.sin(a1 - 1.2) * 12); g.closePath(); g.fill();
    }
    g.restore();
    // 瓶罐小图
    g.fillStyle = '#3d8a5c'; rrect(g, 38, 194, 30, 56, 6, '#3d8a5c'); g.fillStyle = '#eaf3e6'; g.fillRect(44, 214, 18, 18);
    rrect(g, 82, 192, 40, 58, 5, '#d97a3a'); g.fillStyle = '#f0d6b8'; g.fillRect(88, 210, 28, 20);
    g.fillStyle = '#4b7fb0'; g.beginPath(); g.ellipse(172, 222, 22, 28, 0, 0, TAU); g.fill();
    g.fillStyle = '#3d7d58'; g.fillRect(228, 198, 34, 50);
    g.fillStyle = '#eaf3e6'; g.fillRect(234, 212, 22, 16);
    drawText(g, '毎週 水曜日', 150, 282, { size: 31, color: '#2f5e44', weight: 800 });
    drawText(g, '朝8時までに 決められた場所へ', 150, 316, { size: 16, color: '#3f5548', weight: 600 });
    drawText(g, '新聞・雑誌／段ボール／缶・びん／ペットボトル', 150, 350, { size: 13.5, color: '#4e6458', weight: 600 });
    g.fillStyle = '#3d7d58'; g.fillRect(0, 376, 300, 24);
    drawText(g, '雨宿町内会 環境部', 150, 388, { size: 13, color: '#eef7e6', weight: 600 });
  } else if (kind === 'sale') {
    g.fillStyle = fillGrad(g, 0, 0, 300, 400, [[0, '#2f7fa8'], [1, '#1f4f7a']]); g.fillRect(0, 0, 300, 400);
    // 雨滴
    for (let i = 0; i < 26; i++) {
      const x = 12 + (i * 47) % 280, y = 16 + (i * 79) % 360;
      g.strokeStyle = 'rgba(190,235,255,0.34)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 16); g.stroke();
    }
    // 伞
    g.save(); g.translate(150, 128);
    g.fillStyle = '#ffd35c'; g.beginPath(); g.arc(0, 0, 78, PI, 0); g.closePath(); g.fill();
    g.fillStyle = '#f0a63a';
    for (const dx of [-52, -18, 18, 52]) { g.beginPath(); g.arc(dx, 0, 17, PI, 0); g.closePath(); g.fill(); }
    g.strokeStyle = '#ffe9a8'; g.lineWidth = 4; for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * 78, -Math.cos(a) * 78); g.stroke(); }
    g.strokeStyle = '#e8dcc0'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 74); g.quadraticCurveTo(0, 92, -16, 90); g.stroke();
    g.restore();
    drawText(g, '雨の日セール', 150, 258, { size: 48, color: '#ffe37a', weight: 800, stroke: '#123a5a', strokeWidth: 7, spacing: 2 });
    drawText(g, '雨宿商店街 参加店', 150, 302, { size: 18, color: '#d8f2ff', weight: 600, spacing: 2 });
    rrect(g, 58, 322, 184, 46, 23, '#ffe37a');
    drawText(g, '雨の日は 10%OFF', 150, 346, { size: 23, color: '#1e3f5e', weight: 800, font: JP });
    drawText(g, '傘をお持ちの方 先着で粗品進呈', 150, 386, { size: 13, color: '#b8e2f5', weight: 600 });
  } else if (kind === 'clean') {
    g.fillStyle = fillGrad(g, 0, 0, 0, 400, [[0, '#2f6f66'], [1, '#1e4a45']]); g.fillRect(0, 0, 300, 400);
    g.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 8; i++) g.fillRect(0, 100 + i * 36, 300, 14);
    drawText(g, '町内清掃', 150, 44, { size: 46, color: '#f2edc8', weight: 800, spacing: 8 });
    g.fillStyle = '#f0d27a'; g.fillRect(60, 76, 180, 4);
    // 扫帚
    g.save(); g.translate(150, 176); g.rotate(-0.32);
    g.fillStyle = '#d8b477'; g.fillRect(-5, -82, 10, 118);
    g.fillStyle = '#e8cf8e'; g.beginPath(); g.moveTo(-6, 34); g.lineTo(-44, 96); g.lineTo(44, 96); g.lineTo(6, 34); g.closePath(); g.fill();
    g.strokeStyle = '#b89a58'; g.lineWidth = 3; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 4, 42); g.lineTo(i * 13, 94); g.stroke(); }
    g.fillStyle = '#b0453c'; g.fillRect(-8, 24, 16, 16);
    g.restore();
    drawText(g, '10月6日(日) 7:30 集合', 150, 300, { size: 25, color: '#ffe9a8', weight: 800 });
    drawText(g, '雨宿公園 東口', 150, 336, { size: 21, color: '#e8f4e8', weight: 700 });
    rrect(g, 48, 354, 204, 32, 16, 'rgba(255,255,255,0.12)');
    drawText(g, '軍手・火ばさみ・ゴミ袋 持参', 150, 371, { size: 15, color: '#dfeee2', weight: 600 });
  }
  g.restore();
}
function posterTex(kind, w = 256, h = 340) {
  return canvasTex(w, h, (g) => drawPoster(g, kind, 0, 0, w, h));
}

// ============================================================
// 邻楼（左侧）：旧两层小楼 + 霓虹竖牌 + 卷帘门 + 暖窗 + 空调/管线 + 屋顶
// ============================================================
function buildNeighbor(ctx, root) {
  const g = G(root, 0, 0, 0);
  g.name = 'neighbor';
  const N = { x0: -6.0, x1: -4.4, z0: -5.2, z1: -0.4, top: 4.87, base: 0.06 };
  const cx = (N.x0 + N.x1) / 2, cz = (N.z0 + N.z1) / 2;
  const W = N.x1 - N.x0, D = N.z1 - N.z0, H = N.top - N.base;

  const wallMauve = 0x6f6274;
  const cTrim = 0x33303d, cTrim2 = 0x4a4556, cWood = 0x5c4330, cBrick = 0x7b5b51;
  const trimMat = toon(cTrim);
  const woodMat = toon(cWood);

  // --- 主体（暗色体块 + 四面贴图）
  // v3：不再用整块实心盒——在 2F 正面挖出猫房空腔（x -5.86..-4.58, y 3.02..4.14, z -1.70..-0.40），
  //     用 5 块墙板围出房间（左/右/上/下/后），正面窗洞由 alpha 镂空的 2F 墙贴图开出。
  {
    const blockMat = toon(0x3a3342);
    addBox(g, W, 2.96, D, blockMat, cx, N.base + 1.48, cz);            // 0.06..3.02 1F 主体
    addBox(g, W, 0.73, D, blockMat, cx, 4.505, cz);                    // 4.14..4.87 上部
    addBox(g, 0.14, 1.12, D, blockMat, -5.93, 3.58, cz);               // 左墙板 -6.0..-5.86
    addBox(g, 0.18, 1.12, D, blockMat, -4.49, 3.58, cz);               // 右墙板 -4.58..-4.40
    addBox(g, 1.28, 1.12, 3.50, blockMat, -5.22, 3.58, -3.45);         // 后部 3.02..4.14, z -5.2..-1.70
  }
  // 2F 灰紫泥墙贴图
  const plasterA = plasterTex(0x79697f, 11, 512, 512);
  const plasterB = plasterTex(0x6f6176, 23, 512, 512);
  const tileA = tileTex(0x41554f, 5, 512, 512, 8, 12);
  const tileB = tileTex(0x3c4f4b, 17, 512, 512, 8, 12);
  /** 面片：front 朝 +Z；side 朝 +X；back 朝 -Z；left 朝 -X */
  const facePlane = (w, h, tex, x, y, z, ry) => addPlane(g, w, h, toon(0xffffff, { map: tex }), x, y, z, { ry });
  // 正面（+Z, z = -0.4）
  // 2F：alpha 镂空出窗洞（窗框内 x -5.72..-4.74, y 3.11..4.01），后面就是 3D 猫房
  {
    const holeA = canvasTex(512, 512, (gg, w2, h2) => {
      gg.fillStyle = '#ffffff'; gg.fillRect(0, 0, w2, h2);
      gg.fillStyle = '#000000'; gg.fillRect(96, 206, 301, 198);
    });
    const fwMat = toon(0xffffff, { map: plasterA });
    fwMat.alphaMap = holeA; fwMat.alphaTest = 0.5;
    addPlane(g, W, 2.2, fwMat, cx, N.base + H - 1.1, N.z1 + 0.004, 0);       // 2F y 2.67..4.87（窗洞处镂空）
  }
  facePlane(W, 2.48, tileA, cx, 0.06 + 1.24, N.z1 + 0.004, 0);             // 1F y .06..2.54
  // 右侧（+X, x = -4.4）小巷侧
  facePlane(D, 2.2, plasterB, N.x1 + 0.004, N.base + H - 1.1, cz, PI / 2);
  facePlane(D, 2.48, tileB, N.x1 + 0.004, 0.06 + 1.24, cz, PI / 2);
  // 背面（-Z, z = -5.2）
  facePlane(W, 2.2, plasterB, cx, N.base + H - 1.1, N.z0 - 0.004, PI);
  facePlane(W, 2.48, tileB, cx, 0.06 + 1.24, N.z0 - 0.004, PI);

  // --- 石质基座 + 1F 腰线
  addBox(g, W + 0.06, 0.24, D + 0.06, toon(0x2f2d3a), cx, N.base + 0.12, cz, { outline: { color: 0x0c0e15, threshold: 36 } });
  addBox(g, W + 0.05, 0.09, D + 0.05, trimMat, cx, 2.585, cz, { outline: false });
  addBox(g, W + 0.09, 0.07, 0.3, toon(0x3b3646), cx, 2.49, N.z1 + 0.1, { outline: { color: 0x11131b, threshold: 40 } }); // 1F 小檐口
  // 檐口下小梁
  for (const bx of [-5.75, -5.2, -4.65]) addBox(g, 0.07, 0.09, 0.24, toon(0x2e2a38), bx, 2.4, N.z1 + 0.08, { outline: false });
  // 檐口上小瓦楞
  const eaveTex = canvasTex(512, 64, (gg, w, h) => {
    gg.fillStyle = '#3a3645'; gg.fillRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) {
      const gr = gg.createLinearGradient(i * 15, 0, i * 15 + 15, 0);
      gr.addColorStop(0, '#2a2734'); gr.addColorStop(0.45, '#565064'); gr.addColorStop(0.6, '#3d3948'); gr.addColorStop(1, '#262330');
      gg.fillStyle = gr; gg.fillRect(i * 15, 0, 15, h);
    }
    gg.fillStyle = 'rgba(255,255,255,0.08)'; gg.fillRect(0, 0, w, 3);
  });
  addPlane(g, W + 0.12, 0.24, toon(0xffffff, { map: eaveTex }), cx, 2.575, N.z1 + 0.175, { rx: -0.42 });

  // --- 女儿墙 / 檐口 / 压顶
  addBox(g, W + 0.1, 0.2, D + 0.1, toon(0x3e3949), cx, 4.7, cz, { outline: { color: 0x0e1018, threshold: 36 } });
  addBox(g, W + 0.16, 0.09, D + 0.16, toon(0x8a8497), cx, 4.86, cz, { outline: { color: 0x14161f, threshold: 36 } });
  addBox(g, W - 0.14, 0.06, D - 0.14, toon(0x2b2836), cx, 4.82, cz, { outline: false }); // 屋面
  // 墙转角砖柱（正面两侧 + 巷侧前角）
  for (const [px, pz, pw, pd] of [[-5.9, -0.42, 0.2, 0.1], [-4.52, -0.42, 0.2, 0.1]]) {
    addBox(g, pw, 2.34, pd, toon(0xffffff, { map: brickTex(0x7b5b51, 5 + Math.round(px * 10), 128, 256, 8, 3) }), px, 2.46, pz, { outline: { color: 0x1b1418, threshold: 36, soft: true } });
  }
  addBox(g, 0.1, 2.34, 0.2, toon(0xffffff, { map: brickTex(0x7b5b51, 7, 128, 256, 8, 3) }), N.x1 + 0.01, 2.46, N.z1 - 0.1, { outline: { color: 0x1b1418, threshold: 36, soft: true } });

  // --- 1F 卷帘门（x -5.86..-4.88, y 0.30..2.06）
  const shX = -5.37, shW = 0.98, shY0 = 0.3, shH = 1.76;
  addPlane(g, shW, shH, toon(0xffffff, { map: shutterTex(), emissive: 0x15161c, emissiveIntensity: 0.55 }), shX, shY0 + shH / 2, N.z1 + 0.022, { renderOrder: 1 });
  // 卷帘盒、导轨、底梁
  addBox(g, shW + 0.08, 0.15, 0.16, toon(0x4b4f5d), shX, shY0 + shH + 0.075, N.z1 + 0.06, { outline: { color: 0x12151d, threshold: 36 } });
  for (const sx of [shX - shW / 2 - 0.025, shX + shW / 2 + 0.025]) addBox(g, 0.05, shH + 0.04, 0.08, toon(0x3c404c), sx, shY0 + shH / 2, N.z1 + 0.035, { outline: false });
  addBox(g, shW + 0.04, 0.05, 0.08, toon(0x2a2d38), shX, shY0 - 0.005, N.z1 + 0.045, { outline: false });

  // 卷帘盒上的小木招牌「雨音商店」
  addBox(g, 0.86, 0.19, 0.05, woodMat, -5.36, 2.265, N.z1 + 0.03, { outline: { color: 0x1a110b, threshold: 36 } });
  addPlane(g, 0.82, 0.17, toon(0xffffff, { map: woodSignTex(), emissive: 0x1a120a, emissiveIntensity: 0.5 }), -5.36, 2.265, N.z1 + 0.058, { renderOrder: 1 });

  // --- 1F 侧门（x -4.82..-4.48, y 0.30..2.06）
  const drX = -4.65, drW = 0.34, drH = 1.76;
  addBox(g, drW + 0.08, drH + 0.07, 0.05, trimMat, drX, 0.3 + drH / 2 + 0.01, N.z1 + 0.02, { outline: false });
  addPlane(g, drW, drH, toon(0xffffff, { map: sideDoorTex(), emissive: 0x171814, emissiveIntensity: 0.5 }), drX, 0.3 + drH / 2, N.z1 + 0.05, { renderOrder: 1 });
  addBox(g, 0.44, 0.09, 0.28, toon(0x74798a), drX, 0.105, N.z1 + 0.14, { outline: { color: 0x1c202b, threshold: 38 } }); // 小台阶
  addBox(g, 0.46, 0.04, 0.3, toon(0x9aa0b0), drX, 0.168, N.z1 + 0.14, { outline: false });

  // 小壁灯（侧门上方）
  {
    const lx = drX, ly = 2.22, lz = N.z1 + 0.06;
    addBox(g, 0.06, 0.06, 0.16, toon(0x2c2f3a), lx, ly + 0.08, lz + 0.06, { outline: false });
    addBox(g, 0.13, 0.05, 0.12, toon(0x3a3d48), lx, ly + 0.12, lz + 0.16, { outline: false });
    addSphere(g, 0.052, basic(0xffe2b0), lx, ly + 0.055, lz + 0.16, { seg: 10, seg2: 8 });
    addGlow(g, lx, ly + 0.03, lz + 0.2, 0.72, 0xffc47e, 0.5);
    addLightPool(g, lx, YS + 0.006, 0.12, 1.1, 0.9, 0xffbe78, 0.24);
  }

  // --- 2F 暖黄亮窗（x -5.72..-4.74, y 3.10..4.0）
  {
    const wx = -5.23, wy = 3.56, ww = 0.98, wh = 0.9;
    // 外框
    addBox(g, ww + 0.16, 0.09, 0.11, toon(0x4a3a32), wx, wy + wh / 2 + 0.045, N.z1 + 0.04, { outline: { color: 0x15110f, threshold: 36 } });
    addBox(g, ww + 0.16, 0.07, 0.11, toon(0x4a3a32), wx, wy - wh / 2 - 0.035, N.z1 + 0.04, { outline: false });
    for (const sx of [wx - ww / 2 - 0.04, wx + ww / 2 + 0.04]) addBox(g, 0.075, wh + 0.1, 0.11, toon(0x4a3a32), sx, wy, N.z1 + 0.04, { outline: false });
    // 窗台
    addBox(g, ww + 0.26, 0.055, 0.2, toon(0x8b8296), wx, wy - wh / 2 - 0.09, N.z1 + 0.1, { outline: { color: 0x1b1a24, threshold: 38 } });
    // v3：窗内是真实 3D 猫房（地板 / 墙 / 家具 / 吊灯 / 3D 猫在房间里走动）+ 真玻璃
    buildCatRoom(ctx, g);
    // 窗棂
    addBox(g, 0.024, wh, 0.04, toon(0x4a3a32), wx + 0.09, wy, N.z1 + 0.075, { outline: false });
    addBox(g, ww, 0.024, 0.04, toon(0x4a3a32), wx, wy + wh * 0.1, N.z1 + 0.075, { outline: false });
    // 小铁艺花架栏杆
    const railMat = toon(0x2a2c35);
    for (const sx of [wx - 0.5, wx - 0.25, wx, wx + 0.25, wx + 0.5]) addBox(g, 0.022, 0.26, 0.022, railMat, sx, wy - wh / 2 - 0.04 + 0.13, N.z1 + 0.2, { outline: false });
    addBox(g, ww + 0.08, 0.028, 0.03, railMat, wx, wy - wh / 2 + 0.23, N.z1 + 0.2, { outline: false });
    addBox(g, ww + 0.08, 0.024, 0.028, railMat, wx, wy - wh / 2 + 0.09, N.z1 + 0.2, { outline: false });
    // 花盆
    const potMat = toon(0x9a5b40), leafMat = toon(0x3f7a55), leafMat2 = toon(0x55986a), bloomMat = toon(0xf09aa8);
    for (const [px, s] of [[wx - 0.42, 0.9], [wx + 0.49, 0.98]]) {
      addCyl(g, 0.075 * s, 0.13 * s, potMat, px, wy - wh / 2 + 0.02, N.z1 + 0.21, { rTop: 0.095 * s, seg: 10 });
      addSphere(g, 0.1 * s, leafMat, px, wy - wh / 2 + 0.16, N.z1 + 0.21, { seg: 8, seg2: 6, scale: [1, 0.8, 0.9] });
      addSphere(g, 0.075 * s, leafMat2, px + 0.07 * s, wy - wh / 2 + 0.2, N.z1 + 0.2, { seg: 8, seg2: 6 });
      if (px > wx) { for (const [ox, oy] of [[-0.04, 0.05], [0.05, 0.02], [0.0, -0.02]]) addSphere(g, 0.032, bloomMat, px + ox, wy - wh / 2 + 0.22 + oy, N.z1 + 0.25, { seg: 6, seg2: 5 }); }
    }
  }

  // --- 2F 正面空调外机（窗下偏左）
  {
    const ax = -5.68, ay = 2.9, az = N.z1 + 0.14;
    addBox(g, 0.56, 0.4, 0.24, toon(0xc4c9d2), ax, ay, az, { outline: { color: 0x232735, threshold: 36 } });
    addPlane(g, 0.54, 0.38, toon(0xffffff, { map: ventGrilleTex() }), ax, ay, az + 0.122, { renderOrder: 2 });
    // 支架
    for (const sx of [ax - 0.2, ax + 0.2]) {
      addBox(g, 0.035, 0.035, 0.34, toon(0x5d6472), sx, ay - 0.225, az - 0.04, { outline: false });
      addBox(g, 0.035, 0.26, 0.035, toon(0x5d6472), sx, ay - 0.36, az - 0.16, { outline: false });
      addCylBetween(g, [sx, ay - 0.22, az - 0.18], [sx, ay - 0.44, az + 0.02], 0.018, toon(0x5d6472), { seg: 6 });
    }
    // 排水管（沿墙往下）
    addTube(g, [[ax + 0.24, ay - 0.14, az - 0.02], [ax + 0.36, ay - 0.3, az - 0.12], [ax + 0.42, ay - 0.9, az - 0.16], [ax + 0.42, 2.62, az - 0.16]], 0.016, toon(0x8a909c), { seg: 16, radial: 5 });
  }

  // --- 竖挂霓虹招牌「スナック 雨音」：邻楼右墙靠前角，挑出巷口上方，朝 ±Z
  const neonRefs = {};
  {
    const sx = -4.08, sy = 3.5, sz = -0.2, sw = 0.52, sh = 1.8;
    // 支架（从墙 -4.4 挑出）
    for (const by of [sy + 0.72, sy - 0.72]) {
      addBox(g, 0.42, 0.045, 0.05, toon(0x262832), -4.21, by, sz + 0.02, { outline: false });
      addCylBetween(g, [-4.38, by - 0.24, sz + 0.02], [-4.1, by, sz + 0.02], 0.016, toon(0x262832), { seg: 6 });
    }
    // 灯箱体
    addBox(g, sw + 0.05, sh + 0.05, 0.085, toon(0x1c1327), sx, sy, sz, { outline: { color: 0x08060c, threshold: 34 } });
    const faceMat = basic(0xffffff, { map: neonSignTex() });
    faceMat.color.multiplyScalar(2.1);
    const faceMat2 = basic(0xe8d8e4, { map: neonSignTex() });
    faceMat2.color.multiplyScalar(1.7);
    addPlane(g, sw, sh, faceMat, sx, sy, sz + 0.045, { renderOrder: 2 });
    addPlane(g, sw, sh, faceMat2, sx, sy, sz - 0.045, { ry: PI, renderOrder: 2 });
    // 灯箱上下的吊环/小铁件
    addBox(g, 0.06, 0.06, 0.04, toon(0x262832), sx, sy + sh / 2 + 0.06, sz, { outline: false });
    // 光晕（独立材质，供闪烁动画）
    neonRefs.g1 = makeGlow(g, sx, sy + 0.1, sz + 0.16, 2.6, 0xff4fa0, 0.3);
    neonRefs.g2 = makeGlow(g, sx, sy - 0.05, sz + 0.2, 1.1, 0xff9ad2, 0.4);
    neonRefs.mat = faceMat;
    // 粉色点光，染一点巷口
    const nl = new THREE.PointLight(0xff4fa0, 2.6, 3.4, 2);
    nl.position.set(-3.86, 3.42, 0.1);
    g.add(nl);
    neonRefs.light = nl;
  }

  // --- 右侧墙（x=-4.4 朝 +X）：空调、电表、海报、管线、暗窗、旧货架、木梯
  const RX = N.x1;
  const acMat = toon(0xbcc2cc);
  const bracket = toon(0x555b68);
  // 2F 侧墙空调（z≈-3.5）
  {
    const az = -3.5, ay = 3.12;
    addBox(g, 0.24, 0.42, 0.62, acMat, RX + 0.14, ay, az, { outline: { color: 0x232735, threshold: 36 } });
    addPlane(g, 0.6, 0.4, toon(0xffffff, { map: ventGrilleTex() }), RX + 0.262, ay, az, { ry: PI / 2, renderOrder: 2 });
    for (const dz of [-0.22, 0.22]) {
      addBox(g, 0.32, 0.035, 0.035, bracket, RX + 0.17, ay - 0.235, az + dz, { outline: false });
      addBox(g, 0.035, 0.3, 0.035, bracket, RX + 0.02, ay - 0.38, az + dz, { outline: false });
      addCylBetween(g, [RX + 0.02, ay - 0.24, az + dz], [RX + 0.32, ay - 0.46, az + dz], 0.016, bracket, { seg: 6 });
    }
    addTube(g, [[RX + 0.2, ay - 0.2, az + 0.28], [RX + 0.1, ay - 0.45, az + 0.38], [RX + 0.06, 1.25, az + 0.46], [RX + 0.06, 0.2, az + 0.46]], 0.018, toon(0x8e95a1), { seg: 22, radial: 5 });
  }
  // 巷内地面空调（z≈-1.62，靠邻楼墙）
  {
    const az = -1.62, ay = 0.44;
    addBox(g, 0.22, 0.42, 0.62, acMat, RX + 0.13, ay, az, { outline: { color: 0x232735, threshold: 36 } });
    addPlane(g, 0.6, 0.4, toon(0xffffff, { map: ventGrilleTex() }), RX + 0.242, ay, az, { ry: PI / 2, renderOrder: 2 });
    for (const dz of [-0.24, 0.24]) addBox(g, 0.24, 0.11, 0.12, toon(0x6a6f7c), RX + 0.13, 0.115, az + dz, { outline: false });
    addTube(g, [[RX + 0.16, 0.3, az + 0.3], [RX + 0.08, 0.2, az + 0.36], [RX + 0.06, 0.12, az + 0.42]], 0.018, toon(0x8e95a1), { seg: 10, radial: 5 });
  }
  // 电表箱 ×2 + 管线（靠前角 z≈-0.95）
  {
    const mx = RX + 0.06;
    addBox(g, 0.12, 0.36, 0.26, toon(0x9aa1ad), mx, 1.92, -0.94, { outline: { color: 0x232735, threshold: 36 } });
    addBox(g, 0.015, 0.13, 0.16, basic(0xbfdfe8), mx + 0.065, 1.98, -0.94, { outline: false });
    addBox(g, 0.015, 0.05, 0.18, toon(0x3e4552), mx + 0.066, 1.86, -0.94, { outline: false });
    addBox(g, 0.12, 0.28, 0.2, toon(0x8d94a1), mx + 0.005, 1.42, -0.93, { outline: { color: 0x232735, threshold: 36 } });
    addCylBetween(g, [mx - 0.02, 2.1, -0.92], [mx - 0.02, 4.5, -0.92], 0.022, toon(0x8b929e), { seg: 8 });
    addCylBetween(g, [mx - 0.02, 0.3, -0.98], [mx + 0.0, 1.28, -0.98], 0.026, toon(0x777e8b), { seg: 8 });
    addCylBetween(g, [RX + 0.04, 1.78, -2.2], [RX + 0.04, 1.78, -1.05], 0.024, toon(0x7b8290), { seg: 8 });
    addCylBetween(g, [RX + 0.045, 2.18, -4.5], [RX + 0.045, 2.18, -2.2], 0.022, toon(0x7b8290), { seg: 8 });
    for (const zz of [-2.0, -3.0, -3.9]) addBox(g, 0.09, 0.05, 0.06, toon(0x3c4250), RX + 0.035, 2.18, zz, { outline: false });
  }
  // 落水管（巷侧后角 + 正面左角）
  addCyl(g, 0.036, 4.6, toon(0x7d8491), RX + 0.05, 2.36, N.z0 + 0.1, { seg: 10, outline: true });
  addCyl(g, 0.036, 4.25, toon(0x6d7481), N.x0 + 0.08, 2.3, N.z1 + 0.055, { seg: 10, outline: true });
  for (const yy of [0.6, 1.7, 2.9, 4.1]) addBox(g, 0.11, 0.035, 0.11, toon(0x3d434f), RX + 0.05, yy, N.z0 + 0.1, { outline: false });
  for (const yy of [0.5, 1.7, 3.0, 4.2]) addBox(g, 0.12, 0.035, 0.11, toon(0x3d434f), N.x0 + 0.08, yy, N.z1 + 0.055, { outline: false });

  // 侧墙旧海报 / 告示（朝 +X，巷内可见）
  const oldPoster1 = posterTex('cat', 256, 340);
  const oldPoster2 = posterTex('recycle', 256, 340);
  const oldPoster3 = posterTex('clean', 256, 340);
  addPlane(g, 0.3, 0.4, toon(0xffffff, { map: oldPoster1, emissive: 0x1c1810, emissiveIntensity: 0.4 }), RX + 0.012, 2.02, -2.16, { ry: PI / 2 });
  addPlane(g, 0.62, 0.5, toon(0xffffff, { map: posterTex('bousai', 340, 440), emissive: 0x1c1810, emissiveIntensity: 0.35 }), RX + 0.012, 1.7, -2.94, { ry: PI / 2 });
  addPlane(g, 0.34, 0.44, toon(0xffffff, { map: oldPoster2, emissive: 0x14180f, emissiveIntensity: 0.35 }), RX + 0.012, 1.5, -4.1, { ry: PI / 2, rz: 0.05 });
  // 墙上小贴纸
  addPlane(g, 0.26, 0.2, basic(0xffffff, { map: canvasTex(256, 200, (gg, w2, h2) => {
    rrect(gg, 4, 4, w2 - 8, h2 - 8, 16, '#e6dfc8', '#8a3d33', 8);
    drawText(gg, '貼紙厳禁', w2 / 2, 70, { size: 52, color: '#8a3d33', weight: 800 });
    drawText(gg, '雨宿町内会', w2 / 2, 138, { size: 32, color: '#5a4a3c', weight: 600 });
  }), transparent: true }), RX + 0.013, 1.36, -1.18, { ry: PI / 2 });

  // 侧墙 2F 暗窗（z≈-4.55）
  {
    const wz = -4.55, wy = 3.5;
    addPlane(g, 0.66, 0.62, basic(0xffffff, { map: dimWindowTex() }), RX + 0.012, wy, wz, { ry: PI / 2 });
    for (const [ox, oy, ww, hh] of [[0, 0.34, 0.78, 0.06], [0, -0.34, 0.78, 0.06], [-0.37, 0, 0.06, 0.72], [0.37, 0, 0.06, 0.72], [0, 0, 0.035, 0.64], [0, 0.02, 0.68, 0.035]]) {
      addBox(g, 0.05, hh, ww, toon(0x4a3c36), RX + 0.03, wy + oy, wz + ox, { outline: false });
    }
    addBox(g, 0.12, 0.05, 0.84, toon(0x8b8294), RX + 0.05, wy - 0.39, wz, { outline: { color: 0x1b1a24, threshold: 38 } });
  }

  // 侧墙旧木架（z -2.62..-2.2，y 0.7..1.5）
  {
    const z0 = -2.74, z1 = -2.16, x = RX + 0.1;
    for (const yy of [0.78, 1.28]) {
      addBox(g, 0.22, 0.045, z1 - z0, woodMat, x, yy, (z0 + z1) / 2, { outline: { color: 0x1a110b, threshold: 36 } });
      for (const zz of [z0 + 0.06, z1 - 0.06]) addCylBetween(g, [RX + 0.01, yy - 0.2, zz], [RX + 0.19, yy - 0.02, zz], 0.018, woodMat, { seg: 6 });
    }
    // 架上的旧瓶箱 / 花盆 / 铁罐
    addBox(g, 0.19, 0.16, 0.34, toon(0x4e7f6b), x - 0.01, 0.88, -2.48, { outline: { color: 0x132019, threshold: 36 } });
    addCyl(g, 0.07, 0.11, toon(0x8d5a44), x, 1.36, -2.63, { rTop: 0.085, seg: 10 });
    addSphere(g, 0.085, toon(0x4c8658), x, 1.47, -2.63, { seg: 8, seg2: 6 });
    addCyl(g, 0.055, 0.2, toon(0x8b93a0), x + 0.01, 1.41, -2.68, { seg: 10 });
    addCyl(g, 0.055, 0.17, toon(0x6f7b88), x + 0.01, 1.4, -2.72, { seg: 10 });
  }

  // 巷尾木梯（斜靠邻楼侧墙）
  {
    const lg = G(g, RX + 0.0, 0, -4.42);
    lg.rotation.z = 0.2; lg.rotation.x = 0.0;
    // 用两条竖杆 + 6 根横档（局部：沿 y 向上，向 +X 倾）
    for (const dz of [-0.19, 0.19]) addBox(lg, 0.055, 2.75, 0.05, woodMat, 0.09, 1.4, dz, { outline: { color: 0x1a110b, threshold: 36 } });
    for (let i = 0; i < 7; i++) addCyl(lg, 0.022, 0.44, woodMat, 0.09, 0.26 + i * 0.36, 0, { rx: PI / 2, seg: 8 });
  }

  // --- 屋顶：水箱 + 天线 + 杂物（远处天际线）
  {
    const ry = 4.84;
    // 水箱
    const tx = -5.36, tz = -4.15;
    for (const [ox, oz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) addCyl(g, 0.028, 0.5, toon(0x50576a), tx + ox, ry + 0.25, tz + oz, { seg: 8 });
    addCyl(g, 0.36, 0.06, toon(0x555c6c), tx, ry + 0.52, tz, { seg: 16 });
    addCyl(g, 0.33, 0.6, toon(0x8891a2), tx, ry + 0.85, tz, { seg: 16, outline: true });
    addCyl(g, 0.345, 0.07, toon(0x6a7386), tx, ry + 1.18, tz, { seg: 16 });
    addCyl(g, 0.1, 0.07, toon(0x545b6b), tx, ry + 1.25, tz, { seg: 12 });
    addCyl(g, 0.335, 0.035, toon(0x5b6375), tx, ry + 0.72, tz, { seg: 16 });
    // 天线
    const ax = -5.62, az = -1.1;
    addCyl(g, 0.022, 1.5, toon(0x4a4f5e), ax, ry + 0.75, az, { seg: 6 });
    for (const [yy, len] of [[1.15, 0.8], [1.32, 0.62], [0.9, 0.5]]) addCyl(g, 0.012, len, toon(0x4a4f5e), ax, ry + yy, az, { rx: PI / 2, seg: 5 });
    for (const dz of [-0.2, 0.0, 0.2]) addCyl(g, 0.01, 0.3, toon(0x4a4f5e), ax, ry + 1.32, az + dz, { rx: PI / 2, seg: 5 });
    // 屋顶杂物
    addBox(g, 0.46, 0.3, 0.34, toon(0x5b7d72), -4.86, ry + 0.15, -2.42, { outline: { color: 0x121b1a, threshold: 36 } });
    addBox(g, 0.46, 0.3, 0.34, toon(0x8a6a3f), -4.86, ry + 0.45, -2.42, { outline: { color: 0x221910, threshold: 36 } });
    addCyl(g, 0.15, 0.26, toon(0x6b7284), -4.66, ry + 0.13, -1.82, { seg: 10 });
  }

  // --- 邻楼正面：巷口一侧的旧伞倚墙 + 小盆栽
  {
    // 旧伞（藏青）倚在卷帘门右侧墙根
    const ug = G(g, -4.87, 0.17, -0.31, 0);
    ug.rotation.z = 0.2;
    addCyl(ug, 0.035, 0.72, toon(0x2c3e5c), 0, 0.4, 0, { rTop: 0.02, seg: 8 });
    addTube(ug, [[0, 0.76, 0], [0, 0.84, 0], [0.04, 0.88, 0], [0.08, 0.84, 0]], 0.014, toon(0x7a5a3c), { seg: 10, radial: 5 });
    addCyl(ug, 0.012, 0.56, toon(0x8e96a5), 0, 0.84, 0, { seg: 6 });
  }
  {
    // 邻楼前小盆栽（石阶旁）
    addCyl(g, 0.14, 0.24, toon(0x8a5b45), -5.9, 0.2, -0.22, { rTop: 0.17, seg: 10, outline: true });
    addSphere(g, 0.2, toon(0x3c7550), -5.9, 0.46, -0.22, { seg: 9, seg2: 7, scale: [1, 0.85, 1] });
    addSphere(g, 0.14, toon(0x548c60), -5.82, 0.56, -0.2, { seg: 8, seg2: 6 });
    addSphere(g, 0.12, toon(0x437e56), -5.98, 0.54, -0.24, { seg: 8, seg2: 6 });
  }

  return { g, neonRefs, N };
}

// ============================================================
// 自动贩卖机贴图
// ============================================================
function vendingDisplayTex() {
  return canvasTex(720, 720, (g, w, h) => {
    g.fillStyle = fillGrad(g, 0, 0, 0, h, [[0, '#f4fcff'], [0.5, '#e2f6fd'], [1, '#c9eaf6']]);
    g.fillRect(0, 0, w, h);
    for (const cy of [160, 362, 584]) {
      const gl = g.createRadialGradient(360, cy, 10, 360, cy, 330);
      gl.addColorStop(0, 'rgba(255,255,255,0.85)'); gl.addColorStop(0.6, 'rgba(190,240,255,0.35)'); gl.addColorStop(1, 'rgba(160,225,250,0)');
      g.fillStyle = gl; g.fillRect(0, cy - 150, w, 300);
    }
    g.fillStyle = fillGrad(g, 0, 0, w, 0, [[0, '#0c86af'], [0.5, '#1bb0cd'], [1, '#0d7aa4']]);
    g.fillRect(0, 0, w, 54);
    drawText(g, 'DRINK', 26, 29, { size: 34, color: '#ffffff', weight: 800, font: EN, align: 'left', stroke: '#075a7c', strokeWidth: 3 });
    for (const [sx, sy, sr] of [[196, 27, 13], [238, 27, 8]]) {
      g.strokeStyle = 'rgba(220,250,255,0.9)'; g.lineWidth = 2.4;
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * sr, sy + Math.sin(a) * sr); g.stroke(); }
    }
    drawText(g, 'あまやどり飲料', w - 22, 28, { size: 20, color: '#e4faff', weight: 600, align: 'right' });

    const can = (cx, bottom, cw, ch, c1, c2, label, labelBg, labelCol = '#ffffff') => {
      const x = cx - cw / 2, y = bottom - ch;
      g.fillStyle = 'rgba(30,60,80,0.2)'; g.beginPath(); g.ellipse(cx, bottom + 2, cw * 0.46, 4, 0, 0, TAU); g.fill();
      const bg = g.createLinearGradient(x, 0, x + cw, 0);
      bg.addColorStop(0, c1); bg.addColorStop(0.34, c2); bg.addColorStop(0.68, c1); bg.addColorStop(1, 'rgba(0,0,0,0.3)');
      g.fillStyle = bg; roundRect(g, x, y, cw, ch, Math.min(cw * 0.26, 9)); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(cx, y + 4, cw * 0.4, 3.2, 0, 0, TAU); g.fill();
      g.fillStyle = labelBg; g.fillRect(x + 2, y + ch * 0.3, cw - 4, ch * 0.42);
      drawText(g, label, cx, y + ch * 0.51, { size: Math.min(cw * 0.42, 13), color: labelCol, weight: 700 });
      g.fillStyle = 'rgba(255,255,255,0.26)'; g.fillRect(x + cw * 0.16, y + 9, Math.max(2.5, cw * 0.11), ch - 18);
    };
    const bottle = (cx, bottom, cw, ch, c1, c2, label, labelBg, labelCol, cap) => {
      const x = cx - cw / 2, y = bottom - ch;
      g.fillStyle = 'rgba(30,60,80,0.2)'; g.beginPath(); g.ellipse(cx, bottom + 2, cw * 0.46, 4, 0, 0, TAU); g.fill();
      const bg = g.createLinearGradient(x, 0, x + cw, 0);
      bg.addColorStop(0, c1); bg.addColorStop(0.32, c2); bg.addColorStop(0.65, c1); bg.addColorStop(1, 'rgba(0,0,0,0.28)');
      g.fillStyle = bg;
      roundRect(g, x + cw * 0.08, y + 6, cw * 0.84, ch - 8, 8); g.fill();
      g.fillStyle = cap; g.beginPath(); g.ellipse(cx, y + 5, cw * 0.24, 4, 0, 0, TAU); g.fill();
      g.fillStyle = labelBg; g.fillRect(x + cw * 0.1, y + ch * 0.38, cw * 0.8, ch * 0.34);
      drawText(g, label, cx, y + ch * 0.57, { size: Math.min(cw * 0.40, 13), color: labelCol, weight: 700 });
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + cw * 0.22, y + 16, Math.max(2.5, cw * 0.1), ch - 30);
    };

    const prices = (row, xs, vals, led) => {
      xs.forEach((cx, i) => {
        rrect(g, cx - 28, row, 56, 23, 6, '#ffffff', '#9fb4c2', 1.5);
        drawText(g, '¥' + vals[i % vals.length], cx - 4, row + 12, { size: 15, color: '#213847', weight: 700, font: EN });
        dot(g, cx + 20, row + 14, 5, led); dot(g, cx + 20, row + 13, 3, 'rgba(255,255,255,0.75)');
      });
    };

    // 第 1 排：冷罐
    const xs1 = [62, 138, 214, 290, 366, 442, 518, 594, 670];
    const cols1 = [
      ['#2fbfae', '#b8f4e8', '緑茶', '#12796f'], ['#f7b23b', '#ffe4a6', '麦茶', '#8a4f12'],
      ['#8fd6f0', '#e6f8ff', '天然水', '#236f9c'], ['#e65d50', '#ffc0b4', 'コーラ', '#8f241c'],
      ['#f3e9cf', '#fffaf0', 'ラテ', '#7a5a2e', '#5a3a1e'], ['#9fd15a', '#e8ffc0', 'サイダー', '#3f7020'],
      ['#f59a4f', '#ffe0b8', 'みかん', '#9a4a12'], ['#8e7ad6', '#d9cffb', 'ぶどう', '#453282'],
      ['#f59ac0', '#ffe0ee', 'もも', '#9a3a62'],
    ];
    xs1.forEach((cx, i) => {
      const c = cols1[i];
      can(cx, 200, 58, 112, c[0], c[1], c[2], c[3], c[4] || '#ffffff');
    });
    prices(214, xs1, [130, 130, 110, 130, 150, 130, 140, 140, 130], '#5fe6ff');
    g.fillStyle = '#12799e'; roundRect(g, 22, 250, 676, 32, 8); g.fill();
    g.strokeStyle = '#d6f6ff'; g.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.moveTo(44, 266); g.lineTo(44 + Math.cos(a) * 9, 266 + Math.sin(a) * 9); g.stroke(); }
    drawText(g, 'つめた〜い', 64, 266, { size: 21, color: '#eafcff', weight: 700, align: 'left' });
    drawText(g, 'COLD DRINKS', w - 24, 266, { size: 17, color: '#9fe4f5', weight: 700, font: EN, align: 'right', spacing: 2 });

    // 第 2 排：冷瓶
    const xs2 = [74, 156, 238, 320, 402, 484, 566, 648];
    const cols2 = [
      ['#7fc8e8', '#e3f8ff', '天然水', '#2a7fa8', '#2b8ec2'], ['#7ccf9c', '#d8ffe8', '緑茶', '#1e7a56', '#2f8f66'],
      ['#f6a23f', '#ffe2b0', 'オレンジ', '#9a4a12', '#e07a2a'], ['#d8b98a', '#fff1d8', 'ミルクティ', '#7a5632', '#f0e4cc'],
      ['#6fb5f5', '#dceeff', 'スポーツ', '#1c5c9a', '#2f7fc4'], ['#f2df57', '#fff9c8', 'レモン', '#7a6a12', '#f5e04a'],
      ['#f7a6b8', '#ffe4ea', 'もも', '#9a4058', '#e98aa4'], ['#a6784f', '#e6d0b6', '烏龍茶', '#4a2e1c', '#7a5632'],
    ];
    xs2.forEach((cx, i) => {
      const c = cols2[i];
      bottle(cx, 444, 56, 152, c[0], c[1], c[2], c[3], '#ffffff', c[4]);
    });
    prices(456, xs2, [150, 150, 160, 160, 170, 150, 160, 160], '#5fe6ff');
    g.fillStyle = '#12799e'; roundRect(g, 22, 492, 676, 32, 8); g.fill();
    g.strokeStyle = '#d6f6ff'; g.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.moveTo(44, 508); g.lineTo(44 + Math.cos(a) * 9, 508 + Math.sin(a) * 9); g.stroke(); }
    drawText(g, 'つめた〜い', 64, 508, { size: 21, color: '#eafcff', weight: 700, align: 'left' });
    drawText(g, 'PET BOTTLES', w - 24, 508, { size: 17, color: '#9fe4f5', weight: 700, font: EN, align: 'right', spacing: 2 });

    // 第 3 排：热饮
    const xs3 = [62, 138, 214, 290, 366, 442, 518, 594, 670];
    const cols3 = [
      ['#c9473f', '#ffb3a6', 'ココア', '#6e1c18'], ['#7a5236', '#d9b894', 'コーヒー', '#3c2414'],
      ['#e8b84e', '#fff0b8', 'コーン', '#7a5512'], ['#c94d4d', '#ffc2b8', 'おしるこ', '#6e1a1a'],
      ['#b98762', '#efd8c0', 'ミルク', '#5a3a22'], ['#7f9b45', '#e2f2b8', '抹茶', '#3e4f1c'],
      ['#eab04a', '#ffe6ac', 'はちみつ', '#7a4f14'], ['#c0473f', '#ffb9a8', 'しょうが', '#6e1c16'],
      ['#d9a13c', '#ffecb8', 'レモン', '#7a5512'],
    ];
    xs3.forEach((cx, i) => {
      const c = cols3[i];
      can(cx, 640, 58, 108, c[0], c[1], c[2], c[3], '#ffffff');
    });
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 3; g.lineCap = 'round';
    for (const hx of [104, 480, 628]) { g.beginPath(); g.moveTo(hx, 514); g.bezierCurveTo(hx - 8, 504, hx + 8, 498, hx, 488); g.stroke(); }
    prices(646, xs3, [130, 130, 130, 140, 130, 140, 140, 130, 130], '#ffb36b');
    g.fillStyle = '#b23b32'; roundRect(g, 22, 680, 676, 32, 8); g.fill();
    drawText(g, 'あったか〜い', 40, 696, { size: 21, color: '#fff2e2', weight: 700, align: 'left' });
    drawText(g, 'HOT DRINKS', w - 24, 696, { size: 17, color: '#ffc9ac', weight: 700, font: EN, align: 'right', spacing: 2 });
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath(); g.moveTo(90, 0); g.lineTo(230, 0); g.lineTo(60, 720); g.lineTo(-80, 720); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(330, 0); g.lineTo(380, 0); g.lineTo(210, 720); g.lineTo(160, 720); g.closePath(); g.fill();
  });
}
function vendingHeaderTex() {
  return canvasTex(640, 180, (g, w, h) => {
    g.fillStyle = fillGrad(g, 0, 0, w, h, [[0, '#0b7ea5'], [0.45, '#17b1cf'], [1, '#0c759c']]);
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 5;
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, 132 + k * 18 + Math.sin(x / 42 + k) * 7); g.stroke(); }
    for (const [dx, dy, s] of [[20, 44, 1], [616, 130, 0.8], [282, 26, 0.7]]) {
      g.fillStyle = 'rgba(200,245,255,0.55)'; g.beginPath(); g.moveTo(dx, dy); g.bezierCurveTo(dx + 9 * s, dy + 14 * s, dx + 6 * s, dy + 22 * s, dx, dy + 22 * s); g.bezierCurveTo(dx - 6 * s, dy + 22 * s, dx - 9 * s, dy + 14 * s, dx, dy); g.fill();
    }
    drawText(g, 'DRINK', 52, 82, { size: 92, color: '#ffffff', weight: 800, font: EN, align: 'left', stroke: '#075a7c', strokeWidth: 10, shadow: 'rgba(0,40,60,0.45)', shadowBlur: 10 });
    g.fillStyle = '#ffd25e'; roundRect(g, 378, 36, 104, 34, 17); g.fill();
    drawText(g, 'つめた〜い', 430, 53, { size: 19, color: '#3c2a0a', weight: 800 });
    drawText(g, 'あまやどり飲料', w - 26, 100, { size: 32, color: '#eafcff', weight: 700, align: 'right' });
    drawText(g, 'COLD & HOT  ·  AMAYADORI BEVERAGE', w - 26, 140, { size: 17, color: '#aeeaf7', weight: 700, font: EN, align: 'right', spacing: 1 });
  });
}
function vendingSideTex() {
  return canvasTex(280, 360, (g, w, h) => {
    rrect(g, 6, 6, w - 12, h - 12, 18, '#f3f1e6', '#1c9cbc', 7);
    g.fillStyle = '#1889ab'; roundRect(g, 16, 16, w - 32, 66, 12); g.fill();
    drawText(g, 'あまやどり飲料', w / 2, 50, { size: 26, color: '#ffffff', weight: 700 });
    g.fillStyle = '#25a8c4'; g.beginPath(); g.moveTo(w / 2 - 10, 108); g.bezierCurveTo(w / 2 + 30, 130, w / 2 + 20, 182, w / 2 - 10, 182); g.bezierCurveTo(w / 2 - 40, 182, w / 2 - 50, 130, w / 2 - 10, 108); g.fill();
    g.fillStyle = '#eafcff'; g.beginPath(); g.ellipse(w / 2 - 14, 150, 6, 12, 0.4, 0, TAU); g.fill();
    drawText(g, '雨の日も、ひとやすみ。', w / 2, 222, { size: 22, color: '#223c4a', weight: 700 });
    drawText(g, '100円〜  /  つめた〜い・あったか〜い', w / 2, 262, { size: 15, color: '#4a6472', weight: 600 });
    rrect(g, 28, 290, w - 56, 42, 10, '#1a8e60');
    drawText(g, '空き缶・ペットボトルは回収へ', w / 2, 311, { size: 17, color: '#eafcf2', weight: 700 });
  });
}
function coinPanelTex() {
  return canvasTex(240, 360, (g, w, h) => {
    g.fillStyle = '#3f4856'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2c3440'; g.fillRect(0, 0, w, 8);
    rrect(g, 56, 34, 128, 26, 5, '#11161d', '#8a94a4', 4);
    g.fillStyle = '#f0c34a'; g.beginPath(); g.ellipse(120, 47, 12, 4, 0, 0, TAU); g.fill();
    drawText(g, 'COIN', 120, 84, { size: 19, color: '#c9d2de', weight: 700, font: EN, spacing: 4 });
    rrect(g, 92, 104, 56, 44, 8, '#8d98a8');
    rrect(g, 104, 114, 32, 24, 5, '#3b444f');
    drawText(g, '返却', 120, 164, { size: 16, color: '#b6c0cc', weight: 600 });
    rrect(g, 34, 190, 172, 58, 10, '#1e242d', '#6a7686', 3);
    rrect(g, 48, 206, 144, 8, 4, '#0d1116');
    g.fillStyle = '#39b8d6'; roundRect(g, 48, 222, 60, 18, 5); g.fill();
    drawText(g, 'IC', 78, 231, { size: 15, color: '#04222b', weight: 800, font: EN });
    drawText(g, '¥100 / ¥500', 150, 232, { size: 15, color: '#9fb0c0', weight: 700, font: EN });
    rrect(g, 48, 270, 144, 42, 8, '#0c1a20', '#39b8d6', 3);
    drawText(g, '¥ 130', 120, 292, { size: 26, color: '#59f0ff', weight: 700, font: EN });
    drawText(g, 'おつり', 120, 334, { size: 16, color: '#aeb8c6', weight: 600 });
  });
}
function pickupTex() {
  return canvasTex(300, 160, (g, w, h) => {
    g.fillStyle = '#0a0f14'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(0,0,0,0.8)'); gr.addColorStop(0.55, 'rgba(40,60,72,0.5)'); gr.addColorStop(1, 'rgba(120,160,176,0.3)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8e99a8';
    for (let i = 0; i < 5; i++) g.fillRect(14 + i * 56, 10, 48, 7);
  });
}

// 回收桶 / 分类垃圾桶贴图
function recycleLabelTex(kind) {
  return canvasTex(230, 500, (g, w, h) => {
    const col = kind === 'can' ? '#2f8a5c' : '#2e79b0';
    const col2 = kind === 'can' ? '#7fc79c' : '#7fbbe6';
    g.fillStyle = fillGrad(g, 0, 0, 0, h, [[0, '#f2eee0'], [1, '#ddd7c4']]);
    g.fillRect(0, 0, w, h);
    g.fillStyle = col; roundRect(g, 8, 8, w - 16, 78, 12); g.fill();
    drawText(g, 'リサイクル', w / 2, 46, { size: 25, color: '#ffffff', weight: 800, spacing: 2 });
    if (kind === 'can') {
      rrect(g, 72, 118, 86, 120, 12, col2);
      g.fillStyle = '#f6f4e8'; g.fillRect(72, 158, 86, 40);
      drawText(g, 'CAN', 115, 180, { size: 21, color: col, weight: 800, font: EN });
      g.fillStyle = '#9aa4ac'; g.beginPath(); g.ellipse(115, 120, 39, 9, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(82, 130, 10, 96);
      drawText(g, 'あきかん', w / 2, 286, { size: 34, color: col, weight: 800 });
      drawText(g, 'CAN', w / 2, 318, { size: 20, color: '#5a6a60', weight: 700, font: EN, spacing: 4 });
      drawText(g, 'のみ終わったら', w / 2, 372, { size: 18, color: '#4a4a42', weight: 600 });
      drawText(g, 'ここへ', w / 2, 400, { size: 18, color: '#4a4a42', weight: 600 });
      g.strokeStyle = col; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(115, 426); g.lineTo(115, 452); g.moveTo(103, 440); g.lineTo(115, 453); g.lineTo(127, 440); g.stroke();
    } else {
      rrect(g, 86, 120, 58, 110, 14, col2);
      g.fillStyle = '#f6f4e8'; g.fillRect(86, 160, 58, 38);
      g.fillStyle = '#2e79b0'; g.fillRect(100, 100, 30, 24); g.fillStyle = '#7a8a94'; g.fillRect(102, 96, 26, 8);
      drawText(g, 'PET', 115, 183, { size: 18, color: '#2e79b0', weight: 800, font: EN });
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(93, 130, 8, 90);
      drawText(g, 'ペット', w / 2, 274, { size: 32, color: col, weight: 800 });
      drawText(g, 'ボトル', w / 2, 312, { size: 32, color: col, weight: 800 });
      drawText(g, 'ラベルをはがして', w / 2, 364, { size: 17, color: '#4a4a42', weight: 600 });
      drawText(g, 'つぶして入れてね', w / 2, 392, { size: 17, color: '#4a4a42', weight: 600 });
      g.strokeStyle = col; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(115, 420); g.lineTo(115, 448); g.moveTo(103, 436); g.lineTo(115, 449); g.lineTo(127, 436); g.stroke();
    }
    g.fillStyle = 'rgba(60,50,36,0.14)'; g.fillRect(0, h - 46, w, 46);
    drawText(g, '雨宿町 環境部', w / 2, h - 20, { size: 15, color: '#4c463c', weight: 600 });
  });
}
function cuteBinTex() {
  return canvasTex(480, 440, (g, w, h) => {
    rrect(g, 0, 0, w, h, 26, '#f0ebda');
    rrect(g, 12, 12, 228, h - 98, 20, '#2c8f8a');
    rrect(g, 240, 12, 228, h - 98, 20, '#e9813d');
    g.fillStyle = '#eaf8f4'; rrect(g, 52, 92, 46, 116, 12);
    g.fillStyle = '#bfe6de'; g.fillRect(70, 68, 18, 30); g.fillStyle = '#7fc8bf'; g.fillRect(68, 62, 22, 10);
    g.fillStyle = '#2c8f8a'; g.fillRect(52, 130, 46, 28);
    g.fillStyle = '#eaf8f4'; rrect(g, 120, 104, 84, 105, 12);
    g.fillStyle = '#9ad6cc'; g.beginPath(); g.ellipse(162, 104, 42, 9, 0, 0, TAU); g.fill();
    g.fillStyle = '#2c8f8a'; g.fillRect(130, 138, 64, 30);
    drawText(g, 'かん', 88, 262, { size: 32, color: '#ffffff', weight: 800 });
    drawText(g, 'びん', 186, 262, { size: 32, color: '#ffffff', weight: 800 });
    drawText(g, 'びん・かん', 126, 306, { size: 24, color: '#d8f6f0', weight: 700 });
    g.fillStyle = '#fff1e0'; g.beginPath(); g.moveTo(300, 228); g.quadraticCurveTo(278, 150, 322, 104); g.quadraticCurveTo(366, 138, 404, 108); g.quadraticCurveTo(438, 160, 414, 228); g.closePath(); g.fill();
    g.fillStyle = '#e9813d'; g.beginPath(); g.moveTo(356, 160); g.quadraticCurveTo(384, 186, 372, 208); g.quadraticCurveTo(344, 212, 330, 190); g.quadraticCurveTo(344, 184, 356, 160); g.fill();
    drawText(g, 'もえる', 354, 264, { size: 34, color: '#ffffff', weight: 800 });
    drawText(g, 'ごみ', 354, 304, { size: 32, color: '#ffe4cc', weight: 800 });
    g.fillStyle = '#33454c'; roundRect(g, 12, h - 78, w - 24, 64, 16); g.fill();
    drawText(g, '雨宿町 ごみ分別  〜  きれいな街のために  〜', w / 2, h - 46, { size: 21, color: '#f0ead6', weight: 600 });
  });
}
function basketTex() {
  return canvasTex(192, 192, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(130,140,152,0.16)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c8ced8'; g.lineWidth = 5;
    for (let i = 0; i <= 6; i++) { const p = i * 32 + 0.5; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
    g.strokeStyle = '#e6eaf0'; g.lineWidth = 7; g.strokeRect(3.5, 3.5, w - 7, h - 7);
    g.strokeStyle = '#3c4552'; g.lineWidth = 3.4; g.strokeRect(1, 1, w - 2, h - 2);
  });
}
function plaidTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#263a52'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(210,225,245,0.34)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 12, 0, 6, h); g.fillRect(0, i * 32 + 12, w, 6); }
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 32 + 24, 0, 2, h); g.fillRect(0, i * 32 + 24, w, 2); }
  });
}

// ============================================================
// 自动贩卖机 + 回收桶 + 可爱分类垃圾桶
// ============================================================
function buildVending(parent) {
  const g = G(parent, 0, 0, 0);
  g.name = 'vending';
  const zC = -1.72, zW = 0.96, z1 = zC + zW / 2;
  const bodyMat = toon(0xeef1ef);
  addBox(g, 0.6, 0.09, zW - 0.04, toon(0x3a4350), 2.56, YS + 0.045, zC, { outline: { color: 0x0e131a, threshold: 36 } });
  addBox(g, 0.63, 1.8, zW, bodyMat, 2.575, YS + 0.09 + 0.9, zC, { outline: { color: 0x18222b, threshold: 34 } });
  addBox(g, 0.68, 0.055, zW + 0.04, toon(0x2d9fbb), 2.595, YS + 1.915, zC, { outline: { color: 0x0e2a33, threshold: 36 } });
  addBox(g, 0.48, 0.3, zW - 0.06, toon(0x0f6f91), 2.64, YS + 2.1, zC, { outline: { color: 0x082834, threshold: 34 } });
  addPlane(g, zW - 0.1, 0.265, basic(0xffffff, { map: vendingHeaderTex() }), 2.884, YS + 2.1, zC, { ry: PI / 2, renderOrder: 2 });
  addBox(g, 0.5, 0.03, zW - 0.02, toon(0xbfe9f2), 2.63, YS + 2.26, zC, { outline: false });

  addBox(g, 0.03, 0.95, 0.88, toon(0x1e2a33), 2.9, YS + 1.36, zC, { outline: false });
  addPlane(g, 0.83, 0.9, basic(0xffffff, { map: vendingDisplayTex() }), 2.922, YS + 1.36, zC, { ry: PI / 2, renderOrder: 3 });
  for (const [dy, dh] of [[0.445, 0.045], [-0.445, 0.045]]) addBox(g, 0.045, dh, 0.9, toon(0xc7d2da), 2.925, YS + 1.36 + dy, zC, { outline: false });
  for (const dz of [-0.44, 0.44]) addBox(g, 0.045, 0.93, 0.045, toon(0xc7d2da), 2.925, YS + 1.36, zC + dz, { outline: false });
  const sheen = canvasTex(128, 512, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2);
    gg.fillStyle = 'rgba(255,255,255,0.16)';
    gg.beginPath(); gg.moveTo(30, 0); gg.lineTo(78, 0); gg.lineTo(10, h2); gg.lineTo(-38, h2); gg.closePath(); gg.fill();
    gg.fillStyle = 'rgba(255,255,255,0.1)';
    gg.beginPath(); gg.moveTo(92, 0); gg.lineTo(108, 0); gg.lineTo(40, h2); gg.lineTo(24, h2); gg.closePath(); gg.fill();
  });
  addPlane(g, 0.8, 0.86, basic(0xffffff, { map: sheen, transparent: true, depthWrite: false }), 2.94, YS + 1.36, zC, { ry: PI / 2, renderOrder: 4 });

  addPlane(g, 0.09, 0.26, toon(0xffffff, { map: coinPanelTex() }), 2.895, YS + 0.72, z1 - 0.09, { ry: PI / 2 });
  addBox(g, 0.034, 0.22, 0.46, toon(0x1a2129), 2.9, YS + 0.38, zC - 0.04, { outline: { color: 0x06090d, threshold: 30 } });
  addPlane(g, 0.42, 0.2, basic(0xffffff, { map: pickupTex() }), 2.92, YS + 0.385, zC - 0.04, { ry: PI / 2, renderOrder: 2 });
  addBox(g, 0.045, 0.03, 0.46, toon(0xcdd6de), 2.92, YS + 0.505, zC - 0.04, { outline: false });
  addPlane(g, 0.3, 0.055, basic(0xffffff, { map: canvasTex(300, 60, (gg, w2, h2) => { gg.clearRect(0, 0, w2, h2); drawText(gg, '取 出 口', w2 / 2, 30, { size: 36, color: '#dce8ee', weight: 700 }); }), transparent: true }), 2.925, YS + 0.55, zC - 0.04, { ry: PI / 2, renderOrder: 2 });
  addPlane(g, 0.44, 0.105, toon(0xffffff, { map: canvasTex(440, 110, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2);
    gg.fillStyle = '#1889ab'; roundRect(gg, 0, 10, w2, 80, 16); gg.fill();
    drawText(gg, 'あまやどり飲料', w2 / 2, 52, { size: 44, color: '#f0fcff', weight: 700 });
  }), transparent: true }), 2.905, YS + 0.67, zC - 0.35, { ry: PI / 2 });
  addPlane(g, 0.52, 0.66, toon(0xffffff, { map: vendingSideTex(), emissive: 0x1a1c1e, emissiveIntensity: 0.6 }), 2.575, YS + 0.95, z1 + 0.004, { renderOrder: 2 });
  for (let i = 0; i < 5; i++) addBox(g, 0.3, 0.022, 0.012, toon(0x5c6b78), 2.58, YS + 0.22 + i * 0.05, z1 + 0.006, { outline: false });
  addBox(g, 0.5, 0.03, zW - 0.18, toon(0xeff7f8), 2.66, YS + 2.285, zC, { outline: { color: 0x1b3940, threshold: 36 } });

  addGlow(g, 3.02, YS + 1.42, zC, 1.9, 0xcfeaff, 0.3, { aspect: 1.05 });
  addGlow(g, 2.98, YS + 2.1, zC, 1.1, 0xbfeaff, 0.32, { aspect: 0.7 });
  addGlow(g, 2.97, YS + 1.36, zC, 2.6, 0xcfe8ff, 0.16);
  const pl = new THREE.PointLight(0xd2e9ff, 2.2, 2.7, 2);
  pl.position.set(3.06, YS + 1.5, zC + 0.1);
  g.add(pl);
  addLightPool(g, 3.08, YS + 0.006, zC, 1.85, 2.5, 0xcfe9ff, 0.24);
  addLightPool(g, 3.02, YS + 0.007, zC + 0.6, 1.2, 1.3, 0xdff2ff, 0.12);
  blob(g, 2.58, zC, 1.05, 1.35, 0.52);
  return g;
}

function buildRecycleBins(parent) {
  const g = G(parent, 0, 0, 0);
  const cx = 2.5;
  [[-1.0, 'can', 0x2f8a5c], [-0.69, 'pet', 0x2e79b0]].forEach(([zc, kind, col]) => {
    addBox(g, 0.23, 0.64, 0.27, toon(0xece7d7), cx, YS + 0.05 + 0.32, zc, { outline: { color: 0x181c26, threshold: 36 } });
    addBox(g, 0.25, 0.05, 0.29, toon(0x3c4552), cx, YS + 0.025, zc, { outline: false });
    addBox(g, 0.26, 0.15, 0.30, toon(col), cx, YS + 0.69 + 0.075, zc, { outline: { color: 0x10201c, threshold: 36 } });
    addBox(g, 0.28, 0.035, 0.32, toon(col), cx, YS + 0.845, zc, { outline: false });
    addPlane(g, 0.245, 0.56, toon(0xffffff, { map: recycleLabelTex(kind), emissive: 0x1c1a14, emissiveIntensity: 0.55 }), cx + 0.12, YS + 0.37, zc, { ry: PI / 2, renderOrder: 2 });
    addPlane(g, 0.16, 0.062, basic(0x0d1218), cx + 0.132, YS + 0.745, zc, { ry: PI / 2 });
    addBox(g, 0.02, 0.012, 0.18, toon(0xdfe5e8), cx + 0.137, YS + 0.785, zc, { outline: false });
    blob(g, cx + 0.02, zc, 0.42, 0.42, 0.48);
  });
  addBox(g, 0.02, 0.15, 0.56, toon(0x27424f), 2.27, YS + 1.05, -0.845, { outline: { color: 0x0c161c, threshold: 34 } });
  addPlane(g, 0.53, 0.125, toon(0xffffff, { map: canvasTex(530, 125, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2); gg.fillStyle = '#27424f'; roundRect(gg, 0, 0, w2, h2, 10); gg.fill();
    drawText(gg, 'リサイクル  BOX', w2 / 2, h2 / 2 + 2, { size: 52, color: '#bfe6e0', weight: 700 });
  }), emissive: 0x17241f, emissiveIntensity: 0.6 }), 2.282, YS + 1.05, -0.845, { ry: PI / 2 });
  addCyl(g, 0.018, 1.02, toon(0x6f7a86), 2.275, YS + 0.51, -0.845, { seg: 8 });
  return g;
}

function buildCuteBin(parent) {
  const g = G(parent, 0, 0, 0);
  const cx = 2.44, cz = 0.64;
  addBox(g, 0.44, 0.05, 0.3, toon(0x2c4b4b), cx, YS + 0.025, cz, { outline: { color: 0x0c1616, threshold: 36 } });
  addBox(g, 0.42, 0.44, 0.28, toon(0xeee9d8), cx, YS + 0.05 + 0.22, cz, { outline: { color: 0x1b2229, threshold: 34 } });
  addPlane(g, 0.4, 0.36, toon(0xffffff, { map: cuteBinTex(), emissive: 0x17181a, emissiveIntensity: 0.6 }), cx, YS + 0.29, cz + 0.142, { renderOrder: 2 });
  addBox(g, 0.2, 0.1, 0.3, toon(0x2c8f8a), cx - 0.105, YS + 0.54, cz, { outline: { color: 0x0c1f1e, threshold: 34 } });
  addBox(g, 0.2, 0.1, 0.3, toon(0xe9813d), cx + 0.105, YS + 0.54, cz, { outline: { color: 0x2a170c, threshold: 34 } });
  addBox(g, 0.19, 0.022, 0.26, toon(0x1a2228), cx - 0.105, YS + 0.598, cz + 0.012, { outline: false });
  addBox(g, 0.19, 0.022, 0.26, toon(0x1a2228), cx + 0.105, YS + 0.598, cz + 0.012, { outline: false });
  addPlane(g, 0.2, 0.05, basic(0xffffff, { map: canvasTex(260, 64, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2); gg.fillStyle = '#f7f1df'; roundRect(gg, 2, 2, w2 - 4, h2 - 4, 10); gg.fill();
    drawText(gg, '雨宿町 分別', w2 / 2, h2 / 2 + 1, { size: 34, color: '#36524a', weight: 700 });
  }), transparent: true }), cx, YS + 0.673, cz + 0.15, { renderOrder: 3 });
  blob(g, cx + 0.02, cz + 0.02, 0.58, 0.46, 0.48);
  return g;
}

// ============================================================
// 雨伞架（4 把伞）
// ============================================================
function buildUmbrellaStand(parent) {
  const g = G(parent, 0.92, YS, 0.68);
  g.name = 'umbrella-stand';
  const metal = toon(0x7d8595), dark = toon(0x39404c), lite = toon(0xaab3c2);
  addBox(g, 0.36, 0.035, 0.23, dark, 0, 0.02, 0, { outline: { color: 0x11141b, threshold: 36 } });
  addBox(g, 0.385, 0.045, 0.03, metal, 0, 0.05, 0.115, { outline: false });
  addBox(g, 0.385, 0.045, 0.03, metal, 0, 0.05, -0.115, { outline: false });
  addBox(g, 0.03, 0.045, 0.24, metal, 0.18, 0.05, 0, { outline: false });
  addBox(g, 0.03, 0.045, 0.24, metal, -0.18, 0.05, 0, { outline: false });
  for (const sx of [-0.175, 0.175]) for (const sz of [-0.105, 0.105]) addBox(g, 0.022, 0.55, 0.022, metal, sx, 0.325, sz, { outline: false });
  addBox(g, 0.4, 0.028, 0.028, metal, 0, 0.60, 0.105, { outline: false });
  addBox(g, 0.4, 0.028, 0.028, metal, 0, 0.60, -0.105, { outline: false });
  addBox(g, 0.028, 0.028, 0.23, metal, -0.175, 0.60, 0, { outline: false });
  addBox(g, 0.028, 0.028, 0.23, metal, 0.175, 0.60, 0, { outline: false });
  addBox(g, 0.38, 0.02, 0.022, lite, 0, 0.35, 0.105, { outline: false });
  addBox(g, 0.022, 0.02, 0.23, lite, -0.175, 0.35, 0, { outline: false });
  addBox(g, 0.022, 0.02, 0.23, lite, 0.175, 0.35, 0, { outline: false });
  addPlane(g, 0.15, 0.075, basic(0xffffff, { map: canvasTex(200, 100, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2); gg.fillStyle = '#f4eedb'; roundRect(gg, 3, 3, w2 - 6, h2 - 6, 26); gg.fill();
    gg.strokeStyle = '#3c7480'; gg.lineWidth = 6; roundRect(gg, 3, 3, w2 - 6, h2 - 6, 26); gg.stroke();
    drawText(gg, 'かさ', w2 / 2, h2 / 2 + 4, { size: 50, color: '#2d5c68', weight: 800 });
  }), transparent: true }), 0, 0.47, 0.128, { renderOrder: 3 });

  const plaid = plaidTex();
  const handles = { white: toon(0xf1f3f2), blue: toon(0x8fcbe8), wood: toon(0x7a5536), dark: toon(0x39322c) };
  const umb = (x, z, tiltX, tiltZ, canopyMat, handle, opts = {}) => {
    const u = G(g, x, 0.055, z);
    u.rotation.x = tiltX; u.rotation.z = tiltZ;
    addCyl(u, 0.058, 0.56, canopyMat, 0, 0.37, 0, { rTop: 0.016, seg: 10, outline: !!opts.outline });
    addCyl(u, 0.03, 0.09, canopyMat, 0, 0.685, 0, { rTop: 0.014, seg: 8 });
    addCyl(u, 0.012, 0.075, toon(0xc9ced6), 0, 0.058, 0, { rTop: 0.006, seg: 6 });
    addCyl(u, 0.0085, 0.42, toon(0xbfc6d0), 0, 0.82, 0, { seg: 6 });
    addTube(u, [[0, 1.0, 0], [0, 1.055, 0], [0.022, 1.085, 0], [0.052, 1.08, 0], [0.066, 1.05, 0], [0.064, 1.02, 0]], 0.013, handle, { seg: 12, radial: 6 });
    addCyl(u, 0.05, 0.035, toon(0xe9edf2), 0, 0.52, 0, { seg: 10 });
    if (opts.ribs) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + 0.3;
        addCylBetween(u, [Math.cos(a) * 0.054, 0.63, Math.sin(a) * 0.054], [Math.cos(a) * 0.017, 0.12, Math.sin(a) * 0.017], 0.0026, toon(0xdde4ea), { seg: 8 });
      }
    }
    return u;
  };
  const clearMat = basic(0xd7e4f2, { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  umb(-0.125, 0.012, 0.05, 0.075, clearMat, handles.white, { ribs: true });
  umb(-0.04, -0.018, -0.055, 0.02, toon(0xd9534f), handles.wood, { outline: true });
  umb(0.045, 0.022, 0.035, -0.06, clearMat, handles.blue, { ribs: true });
  umb(0.128, -0.01, -0.04, -0.07, toon(0xffffff, { map: plaid }), handles.dark, { outline: true });
  addGlow(g, 0, 0.64, 0.02, 0.65, 0xcfe2ff, 0.2);
  blob(g, 0.92, 0.69, 0.62, 0.46, 0.5);
  return g;
}

// ============================================================
// 自行车（日式买菜车）× 2
// ============================================================
function buildBike(parent, o) {
  const g = G(parent, o.x, YS, o.z, o.ry);
  g.rotation.x = o.lean || 0;
  g.name = o.name || 'bike';
  const frameMat = toon(o.color), metal = toon(0xb9c1cc), dark = toon(0x262a32), tire = toon(0x20232b);
  const leather = toon(0x4f3728);
  const R = 0.312;
  const wheel = (wx) => {
    const wg = G(g, wx, R, 0);
    wg.add(new THREE.Mesh(new THREE.TorusGeometry(0.287, 0.026, 7, 26), tire));
    const tor2 = new THREE.Mesh(new THREE.TorusGeometry(0.258, 0.0105, 6, 26), metal);
    tor2.position.z = 0.004; wg.add(tor2);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + (wx > 0 ? 0.2 : 0);
      addCylBetween(wg, [0, 0, 0.006], [Math.cos(a) * 0.252, Math.sin(a) * 0.252, (i % 2 ? 0.016 : -0.016)], 0.0032, toon(0xc9d0da), { seg: 6 });
    }
    addCyl(wg, 0.026, 0.07, dark, 0, 0, 0, { rx: PI / 2, seg: 10 });
    return wg;
  };
  wheel(0.52); wheel(-0.52);
  const fender = (wx, a0, arc, mat) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.016, 5, 16, arc), mat);
    m.position.set(wx, R, 0); m.rotation.z = a0; g.add(m);
    addCylBetween(g, [wx, R, 0.024], [wx + Math.cos(a0 + arc * 0.5) * 0.305, R + Math.sin(a0 + arc * 0.5) * 0.305, 0.018], 0.004, metal, { seg: 6 });
  };
  fender(0.52, 0.55, 2.2, frameMat);
  fender(-0.52, 0.62, 2.55, frameMat);

  addCylBetween(g, [-0.15, 0.78, 0], [0.40, 0.74, 0], 0.019, frameMat, { seg: 10 });
  addTube(g, [[0.02, 0.30, 0], [0.14, 0.37, 0], [0.27, 0.49, 0], [0.37, 0.63, 0], [0.40, 0.74, 0]], 0.022, frameMat, { seg: 20, radial: 8 });
  addCylBetween(g, [0.02, 0.30, 0], [-0.17, 0.90, 0], 0.021, frameMat, { seg: 10 });
  addCylBetween(g, [-0.17, 0.86, 0.0], [-0.19, 1.0, 0.0], 0.013, metal, { seg: 8 });
  addCylBetween(g, [0.385, 0.8, 0], [0.425, 1.07, 0], 0.024, frameMat, { seg: 10 });
  for (const z of [-0.045, 0.045]) addCylBetween(g, [0.43, 0.72, z * 0.4], [0.52, R, z], 0.014, frameMat, { seg: 8 });
  addBox(g, 0.05, 0.1, 0.13, frameMat, 0.435, 0.72, 0, { outline: false });
  for (const z of [-0.052, 0.052]) {
    addCylBetween(g, [0.02, 0.30, z * 0.7], [-0.52, R, z], 0.012, frameMat, { seg: 8 });
    addCylBetween(g, [-0.15, 0.80, z * 0.5], [-0.52, R, z], 0.011, frameMat, { seg: 8 });
  }
  addBox(g, 0.56, 0.115, 0.03, frameMat, -0.21, 0.345, 0.066, { outline: { color: o.outline || 0x14171d, threshold: 36, soft: true } });
  addBox(g, 0.2, 0.05, 0.034, frameMat, 0.02, 0.31, 0.07, { outline: false });
  addCyl(g, 0.032, 0.09, dark, 0.02, 0.30, 0, { rx: PI / 2, seg: 10 });
  addCylBetween(g, [0.02, 0.30, 0.07], [0.09, 0.20, 0.09], 0.010, metal, { seg: 6 });
  addBox(g, 0.10, 0.024, 0.065, dark, 0.095, 0.19, 0.105, { outline: false });
  addBox(g, 0.10, 0.024, 0.065, dark, -0.05, 0.41, -0.07, { outline: false });
  addBox(g, 0.24, 0.055, 0.15, leather, -0.205, 1.035, 0, { outline: { color: 0x120c08, threshold: 36, soft: true } });
  addBox(g, 0.15, 0.05, 0.085, leather, -0.085, 1.03, 0, { outline: false });
  addCylBetween(g, [0.425, 1.05, 0], [0.395, 1.16, 0], 0.014, metal, { seg: 8 });
  addTube(g, [[0.28, 1.205, -0.285], [0.35, 1.185, -0.2], [0.40, 1.165, -0.1], [0.405, 1.16, 0], [0.40, 1.165, 0.1], [0.35, 1.185, 0.2], [0.28, 1.205, 0.285]], 0.0125, metal, { seg: 24, radial: 7 });
  for (const z of [-0.27, 0.27]) {
    addCylBetween(g, [0.292, 1.2, z - 0.055], [0.268, 1.207, z + 0.055], 0.019, leather, { seg: 8 });
    addCylBetween(g, [0.30, 1.17, z * 0.72], [0.26, 1.05, z * 0.62], 0.005, dark, { seg: 6 });
  }
  addSphere(g, 0.032, toon(0xd7dde5), 0.33, 1.215, 0.19, { seg: 10, seg2: 8 });
  addCyl(g, 0.02, 0.012, dark, 0.33, 1.187, 0.19, { seg: 8 });
  addCyl(g, 0.038, 0.09, toon(0xc2c9d3), 0.46, 0.62, 0.055, { rx: PI / 2, seg: 10 });
  addCyl(g, 0.03, 0.012, basic(0xfff0c4), 0.46, 0.62, 0.104, { rx: PI / 2, seg: 10 });
  {
    const bk = G(g, 0.70, 0.93, 0);
    bk.rotation.z = 0.09;
    const bm = toon(0xffffff, { map: basketTex(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: false });
    addPlane(bk, 0.27, 0.235, bm, 0.135, 0, 0, { ry: PI / 2 });
    addPlane(bk, 0.27, 0.235, bm, -0.135, 0, 0, { ry: -PI / 2 });
    addPlane(bk, 0.27, 0.235, bm, 0, 0, 0.135, { ry: 0 });
    addPlane(bk, 0.27, 0.235, bm, 0, 0, -0.135, { ry: PI });
    addPlane(bk, 0.27, 0.27, bm, 0, -0.118, 0, { flat: true });
    for (const dz of [-0.135, 0.135]) addCyl(bk, 0.0085, 0.28, toon(0xdde3ea), 0, 0.12, dz, { rz: PI / 2, seg: 6 });
    for (const dx of [-0.135, 0.135]) addCyl(bk, 0.0085, 0.28, toon(0xdde3ea), dx, 0.12, 0, { rx: PI / 2, seg: 6 });
    for (const dz of [-0.08, 0.08]) addCylBetween(g, [0.46, 0.72, dz], [0.56, 0.82, dz], 0.007, metal, { seg: 6 });
    if (o.bag) {
      addBox(bk, 0.17, 0.18, 0.15, toon(0xd9c9a4), -0.01, 0.04, 0.0, { ry: 0.2, outline: { color: 0x3a3024, threshold: 38, soft: true } });
      addBox(bk, 0.09, 0.09, 0.09, toon(0x6f9a58), 0.03, 0.13, -0.04, { outline: false });
      addSphere(bk, 0.05, toon(0xc2553d), -0.035, 0.15, 0.03, { seg: 7, seg2: 6 });
    }
  }
  {
    addBox(g, 0.44, 0.022, 0.15, metal, -0.56, 0.755, 0, { outline: { color: 0x1a1d24, threshold: 38, soft: true } });
    for (const z of [-0.07, 0.07]) {
      addCylBetween(g, [-0.78, 0.75, z], [-0.34, 0.75, z], 0.009, metal, { seg: 6 });
      addCylBetween(g, [-0.74, 0.75, z], [-0.53, R + 0.02, z], 0.007, metal, { seg: 6 });
    }
    for (const xx of [-0.76, -0.56, -0.36]) addCyl(g, 0.007, 0.145, metal, xx, 0.752, 0, { rx: PI / 2, seg: 6 });
    addBox(g, 0.03, 0.05, 0.07, basic(0xff4a3a), -0.795, 0.69, 0, { outline: false });
    addGlow(g, -0.815, 0.69, 0, 0.2, 0xff5040, 0.38);
    addBox(g, 0.035, 0.035, 0.085, toon(0xe8e2d2), -0.772, 0.77, 0.0, { outline: false });
    if (o.crate) {
      addBox(g, 0.3, 0.16, 0.24, toon(o.crate), -0.56, 0.85, 0, { outline: { color: 0x132019, threshold: 36 } });
      addBox(g, 0.26, 0.02, 0.2, toon(0x20352c), -0.56, 0.935, 0, { outline: false });
    }
  }
  addCylBetween(g, [-0.32, 0.3, 0.055], [-0.38, 0.015, 0.24], 0.011, metal, { seg: 8 });
  addBox(g, 0.06, 0.018, 0.06, dark, -0.385, 0.012, 0.25, { outline: false });
  addCylBetween(g, [-0.12, 0.78, 0.0], [-0.12, 0.74, 0.0], 0.02, toon(0xd6a33c), { seg: 8 });
  return g;
}
function buildBikes(parent) {
  buildBike(parent, { name: 'bike-cream', x: -4.72, z: 2.22, ry: -1.22, lean: 0.06, color: 0xe9e1ce, color2: 0x6fa3b8, bag: true, outline: 0x1a1c22 });
  blob(parent, -4.72, 2.22, 1.15, 1.7, 0.5, YP + 0.002);
  buildBike(parent, { name: 'bike-green', x: 2.92, z: -4.18, ry: -1.48, lean: -0.05, color: 0x2d5a4a, color2: 0x3a3f48, crate: 0x9a6a3c });
  blob(parent, 2.92, -4.18, 0.85, 1.65, 0.5);
  return null;
}

// ============================================================
// 公告栏（雨宿町内会 掲示板）
// ============================================================
function noticeBoardTex() {
  return canvasTex(950, 1100, (g, w, h) => {
    g.fillStyle = '#a97d52'; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(404);
    for (let i = 0; i < 1600; i++) dot(g, rnd() * w, rnd() * h, 1 + rnd() * 3.2, rnd() > 0.5 ? 'rgba(70,44,22,0.13)' : 'rgba(235,205,160,0.12)');
    for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(60,38,20,0.05)'; g.fillRect(rnd() * w, rnd() * h, 60 + rnd() * 120, 40 + rnd() * 90); }
    const vg = g.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, 760);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,10,4,0.36)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#274f47'; roundRect(g, 16, 14, w - 32, 86, 16); g.fill();
    g.strokeStyle = '#dcc48e'; g.lineWidth = 2.5; roundRect(g, 24, 22, w - 48, 70, 10); g.stroke();
    drawText(g, '雨宿町内会 掲示板', 44, 60, { size: 46, color: '#f4ecd4', weight: 800, align: 'left', spacing: 2 });
    drawText(g, 'AMAYADORI-CHO', w - 44, 62, { size: 22, color: '#c7dccd', weight: 700, font: EN, align: 'right', spacing: 2 });
    const kinds = ['matsuri', 'bousai', 'cat', 'sale', 'recycle', 'clean'];
    const xs = [26, 330, 634], ys = [116, 532], pw = 286, ph = 386;
    kinds.forEach((k, i) => {
      const x = xs[i % 3], y = ys[Math.floor(i / 3)];
      g.fillStyle = 'rgba(20,12,6,0.32)'; g.fillRect(x + 6, y + 8, pw + 8, ph + 8);
      g.fillStyle = '#f6f2e6'; g.fillRect(x - 4, y - 4, pw + 8, ph + 8);
      drawPoster(g, k, x, y, pw, ph);
      g.strokeStyle = 'rgba(30,24,18,0.35)'; g.lineWidth = 2; g.strokeRect(x, y, pw, ph);
      for (const [px, py, c] of [[x + 16, y + 14, '#e2574a'], [x + pw - 16, y + 14, '#f2c14e'], [x + 16, y + ph - 14, '#4e9c8c']]) {
        dot(g, px + 2, py + 2, 8, 'rgba(0,0,0,0.35)'); dot(g, px, py, 8, c); dot(g, px - 2, py - 2, 3, 'rgba(255,255,255,0.55)');
      }
    });
    g.fillStyle = 'rgba(20,12,6,0.32)'; g.fillRect(36, 938, 420, 120);
    roundRect(g, 30, 930, 420, 120, 4); g.fillStyle = '#f3edd8'; g.fill();
    g.fillStyle = '#b54a3e'; g.fillRect(30, 930, 12, 120);
    drawText(g, '秋の交通安全運動', 62, 966, { size: 30, color: '#3a3128', weight: 800, align: 'left' });
    drawText(g, '9月21日(月)〜30日(水)  「とまって、みて、わたろう」', 62, 1006, { size: 18, color: '#5a5044', weight: 600, align: 'left' });
    drawText(g, '雨宿町内会・雨宿警察署', 62, 1034, { size: 15, color: '#7a6e5e', weight: 600, align: 'left' });
    g.fillStyle = 'rgba(20,12,6,0.32)'; g.fillRect(496, 938, 420, 120);
    roundRect(g, 490, 930, 420, 120, 4); g.fillStyle = '#e9f1ea'; g.fill();
    g.fillStyle = '#3d7d58'; g.fillRect(490, 930, 12, 120);
    drawText(g, '9月の町内会だより', 522, 966, { size: 30, color: '#2f5a44', weight: 800, align: 'left' });
    drawText(g, '・防災訓練 9/1(日) ・資源ごみ 毎週水曜', 522, 1006, { size: 18, color: '#40564a', weight: 600, align: 'left' });
    drawText(g, '・夜間の見回りにご協力ください', 522, 1034, { size: 16, color: '#5a6e62', weight: 600, align: 'left' });
    g.save(); g.translate(824, 1010); g.rotate(0.08);
    rrect(g, -34, -26, 68, 54, 8, '#f0c14e', '#7a5a1c', 3);
    drawText(g, '雨天', 0, -8, { size: 18, color: '#4a3410', weight: 800 });
    drawText(g, '注意', 0, 12, { size: 18, color: '#4a3410', weight: 800 });
    g.restore();
  });
}
function buildNoticeBoard(parent) {
  const g = G(parent, -2.55, YS, 2.95, 0.12);
  g.name = 'notice-board';
  const wood = toon(0x6a4c33), woodD = toon(0x4a3524), woodL = toon(0x84613f);
  for (const sx of [-0.46, 0.46]) {
    addBox(g, 0.19, 0.055, 0.24, toon(0x6c7280), sx, 0.028, 0, { outline: { color: 0x161a22, threshold: 36 } });
    addBox(g, 0.075, 0.52, 0.075, wood, sx, 0.26, -0.01, { outline: { color: 0x1a110b, threshold: 36 } });
  }
  addBox(g, 1.06, 1.22, 0.05, woodD, 0, 1.05, -0.035, { outline: { color: 0x160f0a, threshold: 36 } });
  addPlane(g, 1.0, 1.158, toon(0xffffff, { map: noticeBoardTex(), emissive: 0x1f1a12, emissiveIntensity: 0.75 }), 0, 1.05, -0.006, { renderOrder: 2 });
  addBox(g, 1.16, 0.07, 0.085, wood, 0, 1.685, 0.005, { outline: { color: 0x160f0a, threshold: 36 } });
  addBox(g, 1.16, 0.07, 0.085, wood, 0, 0.425, 0.005, { outline: { color: 0x160f0a, threshold: 36 } });
  for (const sx of [-0.545, 0.545]) addBox(g, 0.07, 1.2, 0.085, wood, sx, 1.055, 0.005, { outline: { color: 0x160f0a, threshold: 36 } });
  for (const sx of [-0.46, 0.46]) addBox(g, 0.045, 0.36, 0.045, woodL, sx, 0.46, -0.075, { rx: 0.5, outline: false });
  addBox(g, 1.26, 0.045, 0.3, woodD, 0, 1.74, 0.03, { rx: 0.1, outline: { color: 0x120c08, threshold: 36 } });
  addBox(g, 1.3, 0.035, 0.06, wood, 0, 1.775, 0.0, { outline: false });
  addBox(g, 0.9, 0.028, 0.035, basic(0xffeac2), 0, 1.7, 0.136, { outline: false });
  addGlow(g, 0, 1.69, 0.24, 1.5, 0xffd79a, 0.3, { aspect: 0.5 });
  addGlow(g, 0, 1.18, 0.15, 1.9, 0xffdca6, 0.12);
  addLightPool(g, -2.52, YS + 0.007, 3.28, 1.8, 1.1, 0xffd39a, 0.2);
  addPlane(g, 1.0, 1.158, basic(0xcfe8ff, { transparent: true, opacity: 0.08, depthWrite: false }), 0, 1.05, 0.062, { renderOrder: 4 });
  const sheen = canvasTex(128, 256, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2);
    gg.fillStyle = 'rgba(255,255,255,0.18)';
    gg.beginPath(); gg.moveTo(34, 0); gg.lineTo(62, 0); gg.lineTo(8, h2); gg.lineTo(-20, h2); gg.closePath(); gg.fill();
    gg.fillStyle = 'rgba(255,255,255,0.1)';
    gg.beginPath(); gg.moveTo(96, 0); gg.lineTo(112, 0); gg.lineTo(50, h2); gg.lineTo(34, h2); gg.closePath(); gg.fill();
  });
  addPlane(g, 0.98, 1.14, basic(0xffffff, { map: sheen, transparent: true, depthWrite: false }), 0, 1.05, 0.068, { renderOrder: 5 });
  {
    const px = -0.74, pz = 0.2;
    addCyl(g, 0.105, 0.19, toon(0x8a5b45), px, 0.1, pz, { rTop: 0.135, seg: 10, outline: true });
    addSphere(g, 0.14, toon(0x3d7550), px, 0.3, pz, { seg: 9, seg2: 7, scale: [1, 0.85, 1] });
    addSphere(g, 0.1, toon(0x5b9566), px + 0.05, 0.38, pz, { seg: 8, seg2: 6 });
    for (const [ox, oy] of [[-0.04, 0.07], [0.05, 0.06], [0.0, 0.01]]) addSphere(g, 0.026, toon(0xf3c766), px + ox, 0.38 + oy, pz + 0.04, { seg: 6, seg2: 5 });
  }
  blob(g, -2.52, 3.0, 1.4, 0.62, 0.44);
  return g;
}

// ============================================================
// のぼり旗 × 2 / 交通锥 × 2 / 邮筒
// ============================================================
function noboriTex(kind) {
  return canvasTex(260, 860, (g, w, h) => {
    if (kind === 'onigiri') {
      g.fillStyle = fillGrad(g, 0, 0, 0, h, [[0, '#fdf4dc'], [1, '#f5dfb0']]); g.fillRect(0, 0, w, h);
      g.fillStyle = '#d0412f'; g.fillRect(0, 0, w, 58); g.fillRect(0, h - 68, w, 68);
      drawText(g, '雨宿商店会', w / 2, 30, { size: 24, color: '#ffe9c8', weight: 700, spacing: 3 });
      g.save(); g.translate(w / 2, 220);
      g.fillStyle = '#ffffff'; g.strokeStyle = '#3a2e20'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(0, -112); g.quadraticCurveTo(98, 56, 82, 90); g.quadraticCurveTo(0, 118, -82, 90); g.quadraticCurveTo(-98, 56, 0, -112); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#26342c'; roundRect(g, -42, 26, 84, 82, 10); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.ellipse(-38, -40, 16, 26, -0.5, 0, TAU); g.fill();
      g.restore();
      drawText(g, 'おにぎり', w / 2, 418, { size: 76, color: '#b33222', weight: 800, spacing: 2 });
      drawText(g, '具だくさん', w / 2, 482, { size: 32, color: '#5a4330', weight: 700 });
      roundRect(g, 28, 520, w - 56, 62, 31); g.fillStyle = '#d0412f'; g.fill();
      drawText(g, '全品 120円', w / 2, 552, { size: 36, color: '#fff3d8', weight: 800 });
      drawText(g, 'あまやどりマート', w / 2, 650, { size: 30, color: '#3c2e22', weight: 700 });
      drawText(g, 'できたて 手むすび', w / 2, 696, { size: 24, color: '#7a6248', weight: 600 });
      drawText(g, 'OPEN 24h', w / 2, h - 34, { size: 30, color: '#ffe2b8', weight: 800, font: EN, spacing: 2 });
    } else {
      g.fillStyle = fillGrad(g, 0, 0, 0, h, [[0, '#3b2a22'], [1, '#2a1c17']]); g.fillRect(0, 0, w, h);
      g.fillStyle = '#e9c27a'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
      drawText(g, 'AMAYADORI', w / 2, 46, { size: 26, color: '#e9c27a', weight: 700, font: EN, spacing: 3 });
      g.save(); g.translate(w / 2, 220);
      g.fillStyle = '#f5ead2'; g.beginPath(); g.moveTo(-64, -40); g.lineTo(64, -40); g.lineTo(46, 78); g.lineTo(-46, 78); g.closePath(); g.fill();
      g.fillStyle = '#c2793c'; g.beginPath(); g.ellipse(0, -40, 64, 17, 0, 0, TAU); g.fill();
      g.fillStyle = '#5a3620'; g.beginPath(); g.ellipse(0, -40, 54, 13, 0, 0, TAU); g.fill();
      g.fillStyle = '#e9c27a'; g.beginPath(); g.ellipse(0, 0, 34, 12, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-44, -20, 12, 78);
      g.strokeStyle = 'rgba(255,240,220,0.55)'; g.lineWidth = 8; g.lineCap = 'round';
      for (const hx of [-22, 6, 30]) { g.beginPath(); g.moveTo(hx, -66); g.bezierCurveTo(hx - 14, -86, hx + 12, -100, hx - 2, -124); g.stroke(); }
      g.restore();
      drawText(g, 'コーヒー', w / 2, 420, { size: 76, color: '#f2d595', weight: 800, spacing: 2 });
      drawText(g, '挽きたて一杯', w / 2, 484, { size: 32, color: '#d9b783', weight: 700 });
      roundRect(g, 28, 522, w - 56, 62, 31); g.fillStyle = '#c2793c'; g.fill();
      drawText(g, 'HOT  ¥120', w / 2, 553, { size: 36, color: '#fff1d8', weight: 800, font: EN });
      drawText(g, 'あまやどりマート', w / 2, 650, { size: 30, color: '#efdcb8', weight: 700 });
      drawText(g, '雨の日も あたたかく', w / 2, 696, { size: 24, color: '#c9ae84', weight: 600 });
      drawText(g, 'OPEN 24h', w / 2, h - 34, { size: 30, color: '#e9c27a', weight: 800, font: EN, spacing: 2 });
    }
  });
}
function buildNobori(parent, x, z, ry, kind, baseY = YS) {
  const g = G(parent, x, baseY, z, ry);
  const pole = toon(0xd8dde4), baseM = toon(0x3e4550);
  addCyl(g, 0.105, 0.085, baseM, 0, 0.0425, 0, { rTop: 0.085, seg: 12, outline: { color: 0x10141b, threshold: 36 } });
  addCyl(g, 0.118, 0.03, toon(0x59616e), 0, 0.015, 0, { seg: 12 });
  addCyl(g, 0.015, 2.02, pole, 0, 1.09, 0, { seg: 8 });
  addSphere(g, 0.026, toon(0xe7c15c), 0, 2.11, 0, { seg: 8, seg2: 6 });
  addCyl(g, 0.010, 0.44, pole, 0.22, 2.0, 0, { rz: PI / 2, seg: 6 });
  addCyl(g, 0.009, 0.44, pole, 0.22, 0.70, 0, { rz: PI / 2, seg: 6 });
  const mat = toon(0xffffff, { map: noboriTex(kind), side: THREE.DoubleSide, emissive: 0x2a2620, emissiveIntensity: 0.9 });
  const cloth = addPlane(g, 0.42, 1.34, mat, 0.225, 1.34, 0.012, { segW: 4, segH: 1 });
  const pos = cloth.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    pos.setZ(i, pos.getZ(i) + Math.sin((px + 0.21) * 9.0) * 0.022);
  }
  pos.needsUpdate = true; cloth.geometry.computeVertexNormals();
  for (const yy of [1.99, 0.71]) addBox(g, 0.03, 0.035, 0.03, toon(0xe7e3d8), 0.03, yy, 0.012, { outline: false });
  blob(g, x, z, 0.36, 0.36, 0.42, baseY + 0.002);
  return g;
}
function buildCone(parent, x, z) {
  const g = G(parent, x, YP, z, 0.2);
  addBox(g, 0.25, 0.032, 0.25, toon(0x2d3138), 0, 0.016, 0, { outline: { color: 0x0d1016, threshold: 36, soft: true } });
  addCyl(g, 0.1, 0.36, toon(0xe5672f), 0, 0.21, 0, { rTop: 0.022, seg: 12, outline: true, threshold: 36 });
  addCyl(g, 0.086, 0.07, basic(0xf3ede0), 0, 0.2, 0, { rTop: 0.074, seg: 12 });
  addCyl(g, 0.058, 0.055, basic(0xf3ede0), 0, 0.315, 0, { rTop: 0.045, seg: 12 });
  addCyl(g, 0.026, 0.04, toon(0xe5672f), 0, 0.405, 0, { seg: 8 });
  addGlow(g, 0, 0.22, 0.06, 0.5, 0xffb27a, 0.14);
  blob(g, x, z, 0.3, 0.3, 0.42, YP + 0.002);
  return g;
}
function buildPostbox(parent) {
  const g = G(parent, 2.76, YS, 2.82, -0.15);
  const red = toon(0xc4392f);
  addBox(g, 0.34, 0.09, 0.34, toon(0x343a44), 0, 0.045, 0, { outline: { color: 0x0e1117, threshold: 36 } });
  addCyl(g, 0.155, 0.16, toon(0x4a4145), 0, 0.15, 0, { seg: 14 });
  addCyl(g, 0.165, 0.72, red, 0, 0.59, 0, { seg: 18, outline: true, threshold: 34 });
  addSphere(g, 0.168, red, 0, 0.95, 0, { seg: 18, seg2: 9, scale: [1, 0.62, 1], outline: true, threshold: 34 });
  addCyl(g, 0.175, 0.035, toon(0x8f2b24), 0, 0.955, 0, { seg: 18 });
  addBox(g, 0.24, 0.045, 0.08, toon(0x2a2224), 0, 0.84, 0.135, { outline: false });
  addBox(g, 0.28, 0.022, 0.1, toon(0xe0d5c0), 0, 0.885, 0.14, { outline: false });
  addBox(g, 0.28, 0.022, 0.1, toon(0xe0d5c0), 0, 0.8, 0.14, { outline: false });
  addPlane(g, 0.16, 0.16, basic(0xffffff, { map: canvasTex(128, 128, (gg, w2, h2) => {
    gg.clearRect(0, 0, w2, h2); drawText(gg, '〒', w2 / 2, 66, { size: 92, color: '#fff6e8', weight: 800 });
  }), transparent: true }), 0, 0.655, 0.166, { renderOrder: 2 });
  addPlane(g, 0.2, 0.15, basic(0xffffff, { map: canvasTex(190, 140, (gg, w2, h2) => {
    gg.fillStyle = '#f0e8d6'; gg.fillRect(0, 0, w2, h2);
    drawText(gg, '取集時刻', w2 / 2, 24, { size: 23, color: '#3a3228', weight: 800 });
    drawText(gg, '10:30  15:00', w2 / 2, 60, { size: 24, color: '#8a2e26', weight: 700, font: EN });
    drawText(gg, '雨宿郵便局', w2 / 2, 100, { size: 20, color: '#4a4238', weight: 600 });
  }) }), 0, 0.44, 0.169, { renderOrder: 3 });
  addGlow(g, 0, 0.87, 0.1, 0.9, 0xff8a66, 0.18);
  blob(g, 2.76, 2.84, 0.56, 0.52, 0.46);
  return g;
}

// ============================================================
// 电线杆 / 电线 / 路灯 / 信号灯 / 护栏 / 后巷杂物（lead 补全）
// ============================================================
function poleConcreteTex(w = 128, h = 512) {
  return canvasTex(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#7c818a'); gr.addColorStop(0.26, '#b8b8b5');
    gr.addColorStop(0.5, '#cfcdc7'); gr.addColorStop(0.74, '#aeafb0'); gr.addColorStop(1, '#737880');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(57);
    for (let i = 0; i < 30; i++) {
      const x = rnd() * w, y0 = rnd() * h * 0.58, len = h * (0.16 + rnd() * 0.36);
      const gg = g.createLinearGradient(0, y0, 0, y0 + len);
      gg.addColorStop(0, 'rgba(40,44,54,0.22)'); gg.addColorStop(1, 'rgba(40,44,54,0)');
      g.fillStyle = gg; g.fillRect(x, y0, 2 + rnd() * 5, len);
    }
    const bg = g.createLinearGradient(0, h * 0.78, 0, h);
    bg.addColorStop(0, 'rgba(42,56,48,0)'); bg.addColorStop(1, 'rgba(38,52,45,0.6)');
    g.fillStyle = bg; g.fillRect(0, h * 0.78, w, h * 0.22);
    const tg = g.createLinearGradient(0, 0, 0, h * 0.09);
    tg.addColorStop(0, 'rgba(26,28,36,0.42)'); tg.addColorStop(1, 'rgba(26,28,36,0)');
    g.fillStyle = tg; g.fillRect(0, 0, w, h * 0.09);
  });
}

function hazardTex() {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#e6b83a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22252b';
    for (let i = -3; i < 12; i++) {
      g.beginPath();
      g.moveTo(i * 34, 0); g.lineTo(i * 34 + 17, 0); g.lineTo(i * 34 + 17 - h, h); g.lineTo(i * 34 - h, h);
      g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(10,12,16,0.28)'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 12, w, 5);
  });
}

function crosswalkSignTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9edf0'; g.fillRect(0, 0, w, h);
    rrect(g, 9, 9, w - 18, h - 18, 16, '#1f5aa6', '#dbe4ee', 6);
    // 白三角
    g.beginPath(); g.moveTo(w / 2, 32); g.lineTo(w - 46, 168); g.lineTo(46, 168); g.closePath();
    g.fillStyle = '#f5f8fa'; g.fill();
    // 行人
    g.fillStyle = '#16233a'; g.strokeStyle = '#16233a'; g.lineCap = 'round'; g.lineWidth = 10;
    dot(g, 128, 74, 9, '#16233a');
    g.beginPath(); g.moveTo(128, 86); g.lineTo(126, 120); g.stroke();
    g.beginPath(); g.moveTo(127, 96); g.lineTo(108, 114); g.stroke();
    g.beginPath(); g.moveTo(127, 96); g.lineTo(146, 108); g.stroke();
    g.beginPath(); g.moveTo(126, 120); g.lineTo(110, 152); g.stroke();
    g.beginPath(); g.moveTo(126, 120); g.lineTo(144, 150); g.stroke();
    // 斑马线
    for (let i = 0; i < 4; i++) g.fillRect(72 + i * 30, 160, 16, 9);
    drawText(g, '横断歩道', w / 2, 208, { size: 34, color: '#f4f7fa', weight: 800 });
  });
}

function polePlateTex() {
  return canvasTex(160, 300, (g, w, h) => {
    rrect(g, 3, 3, w - 6, h - 6, 10, '#1f4a82', '#cfdced', 5);
    drawText(g, '雨宿町', w / 2, 62, { size: 40, color: '#f2f6fb', weight: 800 });
    drawText(g, '三丁目', w / 2, 114, { size: 40, color: '#f2f6fb', weight: 800 });
    drawText(g, '3-2-1', w / 2, 176, { size: 46, color: '#ffe2a8', weight: 800, font: EN });
    drawText(g, 'AMAYADORI', w / 2, 232, { size: 17, color: '#cfe0f4', weight: 700, font: EN });
    drawText(g, 'RESIDENCE', w / 2, 258, { size: 13, color: '#a9c2de', weight: 600, font: EN });
  });
}

function highVoltTex() {
  return canvasTex(200, 130, (g, w, h) => {
    rrect(g, 3, 3, w - 6, h - 6, 8, '#f0c63c', '#2a2a2a', 5);
    drawText(g, '高圧注意', w / 2, 48, { size: 44, color: '#1b1b1b', weight: 800 });
    drawText(g, 'DANGER', w / 2, 94, { size: 32, color: '#8a2a1e', weight: 800, font: EN });
  });
}

function buildPolesAndWires(ctx, parent) {
  const concrete = toon(0xffffff, { map: poleConcreteTex() });
  const steel = toon(0x474e59);
  const ceramic = toon(0xc7d0d2);
  const armRy = 0.82, cA = Math.cos(armRy), sA = Math.sin(armRy);
  const P0 = [L.utilityPole.x, YS, L.utilityPole.z];
  const F0 = [L.farPole.x, YP, L.farPole.z];
  // 沿横担方向的绝缘子顶部世界坐标
  const ar = (base, y, s, off) => [base[0] + s * off * cA, base[1] + y + 0.13, base[2] - s * off * sA];

  // ---------------- 主电线杆（街角） ----------------
  const g = G(parent, P0[0], P0[1], P0[2]);
  g.name = 'utilityPole';
  const H = 6.2;
  addCyl(g, 0.11, H, concrete, 0, H / 2, 0, { rTop: 0.082, seg: 16 });
  addCyl(g, 0.165, 0.34, toon(0x555b66), 0, 0.17, 0, { rTop: 0.14, seg: 16, outline: { color: 0x0d1016, threshold: 34 } });
  addCyl(g, 0.12, 0.46, toon(0xffffff, { map: hazardTex() }), 0, 0.66, 0, { rTop: 0.114, seg: 16 });
  // 横担 + 绝缘子 + 斜撑
  for (const [ay, alen, off] of [[5.58, 1.34, 0.52], [5.92, 1.02, 0.36]]) {
    addBox(g, alen, 0.075, 0.085, steel, 0, ay, 0, { ry: armRy, outline: { color: 0x10131a, threshold: 30 } });
    for (const s of [-1, 1]) {
      const ix = s * off * cA, iz = -s * off * sA;
      addCyl(g, 0.033, 0.085, ceramic, ix, ay + 0.08, iz, { rTop: 0.024, seg: 10 });
      addCyl(g, 0.026, 0.03, toon(0x9aa4a8), ix, ay + 0.045, iz, { seg: 10 });
      addCylBetween(g, [0, ay - 0.36, 0], [ix * 0.82, ay - 0.06, iz * 0.82], 0.017, steel, { seg: 6 });
    }
  }
  // 变压器（挂在杆身右侧，朝街角）
  {
    const tx = 0.285, ty = 4.42, tz = 0.12;
    addCylBetween(g, [0, 4.74, 0], [tx, 4.68, tz], 0.02, steel, { seg: 6 });
    addCylBetween(g, [0, 4.12, 0], [tx, 4.16, tz], 0.02, steel, { seg: 6 });
    addCyl(g, 0.19, 0.58, toon(0x8e999c), tx, ty, tz, { seg: 18, outline: { color: 0x181c22, threshold: 34 } });
    for (const ry2 of [4.24, 4.42, 4.60]) addCyl(g, 0.198, 0.045, toon(0x6e797d), tx, ry2, tz, { seg: 18 });
    addCyl(g, 0.13, 0.07, toon(0x596266), tx, ty + 0.32, tz, { seg: 14 });
    addCyl(g, 0.05, 0.09, ceramic, tx, ty + 0.39, tz, { rTop: 0.035, seg: 10 });
    addCyl(g, 0.035, 0.1, ceramic, tx + 0.10, ty + 0.36, tz - 0.04, { rTop: 0.025, seg: 8 });
    addPlane(g, 0.32, 0.2, toon(0xffffff, { map: highVoltTex() }), tx + 0.09, ty, tz + 0.185, { ry: 0.45, renderOrder: 2 });
    // 低压线管沿杆
    addCyl(g, 0.022, 1.5, toon(0x7e8790), 0.11, 3.5, -0.02, { seg: 8 });
    addBox(g, 0.16, 0.24, 0.1, toon(0x7a838c), 0.12, 2.96, -0.02, { outline: { color: 0x14181e, threshold: 36 } });
  }
  // 町名牌 + 横断歩道蓝牌（朝街角/镜头方向）
  addBox(g, 0.2, 0.46, 0.025, toon(0x243a58), 0.012, 2.62, 0.105, { ry: 0.18, outline: { color: 0x0d1420, threshold: 36 } });
  addPlane(g, 0.17, 0.42, toon(0xffffff, { map: polePlateTex() }), 0.022, 2.62, 0.122, { ry: 0.18, renderOrder: 2 });
  addBox(g, 0.42, 0.42, 0.03, toon(0xd9dee2), 0, 3.52, 0.115, { ry: 0.26, outline: { color: 0x131c2a, threshold: 34 } });
  addPlane(g, 0.38, 0.38, toon(0xffffff, { map: crosswalkSignTex() }), 0.0, 3.52, 0.134, { ry: 0.26, renderOrder: 2 });
  // 路灯弯臂 + 灯头（灯头对齐 fx 光锥/光斑：(2.45, 4.92, 3.72)）
  addTube(g, [[0, 4.40, 0], [0.02, 4.62, 0.02], [-0.12, 4.76, 0.12], [-0.44, 4.86, 0.34], [-0.72, 4.86, 0.49], [-0.87, 4.80, 0.56]], 0.044, toon(0x4d5762), { seg: 28, radial: 6 });
  addBox(g, 0.36, 0.085, 0.22, toon(0x3b444f), -0.87, 4.80, 0.56, { ry: -2.57, outline: { color: 0x0c1015, threshold: 30 } });
  const lampBulb = addSphere(g, 0.058, basic(0xfff5e0), -0.875, 4.752, 0.555, { seg: 12, seg2: 8 });
  lampBulb.material.color.multiplyScalar(4.2);
  addSphere(g, 0.085, basic(0xdfe9ff), -0.875, 4.765, 0.555, { seg: 10, seg2: 6 }).material.color.multiplyScalar(1.3);
  makeGlow(g, -0.87, 4.82, 0.56, 1.5, 0xd8e6ff, 0.42);
  const lampLight = new THREE.PointLight(0xd4e3ff, 8.0, 11, 2);
  lampLight.position.set(-0.87, 4.70, 0.56);
  g.add(lampLight);
  // 杆脚阴影
  addBlobShadow(parent, P0[0], P0[1] + 0.002, P0[2], 0.62, 0.62, 0.42);

  // ---------------- 远杆（邻楼后） ----------------
  const fg = G(parent, F0[0], F0[1], F0[2]);
  fg.name = 'farPole';
  addCyl(fg, 0.10, 5.5, concrete, 0, 2.75, 0, { rTop: 0.078, seg: 14 });
  addCyl(fg, 0.15, 0.3, toon(0x555b66), 0, 0.15, 0, { rTop: 0.13, seg: 14, outline: { color: 0x0d1016, threshold: 34 } });
  addCyl(fg, 0.108, 0.42, toon(0xffffff, { map: hazardTex() }), 0, 0.56, 0, { rTop: 0.103, seg: 14 });
  for (const [ay, alen, off] of [[4.98, 1.34, 0.52], [5.28, 1.02, 0.36]]) {
    addBox(fg, alen, 0.075, 0.085, steel, 0, ay, 0, { ry: armRy, outline: { color: 0x10131a, threshold: 30 } });
    for (const s of [-1, 1]) {
      const ix = s * off * cA, iz = -s * off * sA;
      addCyl(fg, 0.033, 0.085, ceramic, ix, ay + 0.08, iz, { rTop: 0.024, seg: 10 });
      addCylBetween(fg, [0, ay - 0.32, 0], [ix * 0.82, ay - 0.06, iz * 0.82], 0.016, steel, { seg: 6 });
    }
  }
  addBox(fg, 0.17, 0.38, 0.025, toon(0x243a58), 0, 2.36, 0.095, { outline: { color: 0x0d1420, threshold: 36 } });
  addPlane(fg, 0.15, 0.34, toon(0xffffff, { map: polePlateTex() }), 0, 2.36, 0.11, { renderOrder: 2 });
  addCyl(fg, 0.026, 0.12, ceramic, 0.12, 4.2, 0, { rTop: 0.02, seg: 8 });
  addBlobShadow(parent, F0[0], F0[1] + 0.002, F0[2], 0.56, 0.56, 0.42);

  // ---------------- 电线 ----------------
  const wireMat = toon(0x343a45);
  const cableMat = toon(0x23272f);
  const m1a = ar(P0, 5.58, 1, 0.52), m1b = ar(P0, 5.58, -1, 0.52);
  const m2a = ar(P0, 5.92, 1, 0.36), m2b = ar(P0, 5.92, -1, 0.36);
  const f1a = ar(F0, 4.98, 1, 0.52), f1b = ar(F0, 4.98, -1, 0.52);
  const f2a = ar(F0, 5.28, 1, 0.36), f2b = ar(F0, 5.28, -1, 0.36);
  // 高压 4 根（主杆 ↔ 远杆）
  addWire(parent, m1a, f1a, 0.55, 0.013, wireMat, { n: 28, seg: 40 });
  addWire(parent, m1b, f1b, 0.58, 0.013, wireMat, { n: 28, seg: 40 });
  addWire(parent, m2a, f2a, 0.74, 0.012, wireMat, { n: 28, seg: 40 });
  addWire(parent, m2b, f2b, 0.78, 0.012, wireMat, { n: 28, seg: 40 });
  // 低压/通信 2 根（主杆 ↔ 远杆）
  addWire(parent, [P0[0], P0[1] + 5.14, P0[2]], [F0[0] + 0.03, F0[1] + 4.56, F0[2] + 0.03], 0.50, 0.020, cableMat, { n: 26, seg: 36 });
  addWire(parent, [P0[0], P0[1] + 5.02, P0[2]], [F0[0] + 0.06, F0[1] + 4.46, F0[2] + 0.06], 0.55, 0.011, cableMat, { n: 26, seg: 36 });
  // 入户线 2 根（主杆 → 邻楼）
  addWire(parent, [P0[0], P0[1] + 5.17, P0[2]], [-4.50, 4.43, -0.37], 0.50, 0.011, wireMat, { n: 24, seg: 34 });
  addWire(parent, [P0[0], P0[1] + 5.02, P0[2]], [-4.38, 4.36, -2.60], 0.48, 0.011, wireMat, { n: 24, seg: 34 });
  // 入户支架
  addBox(parent, 0.07, 0.09, 0.08, steel, -4.50, 4.43, -0.375, { outline: false });
  addBox(parent, 0.08, 0.09, 0.07, steel, -4.385, 4.36, -2.60, { outline: false });
  return g;
}

// ---------------- 交通信号灯（远端路口） ----------------
function buildTrafficSignal(ctx, parent) {
  const g = G(parent, 5.63, YR, -5.36);
  g.name = 'trafficSignal';
  const metal = toon(0x69737e);
  const dark = toon(0x23272e);
  addBox(g, 0.38, 0.07, 0.38, toon(0x383d46), 0, 0.035, 0, { outline: { color: 0x0d1015, threshold: 34 } });
  addCyl(g, 0.125, 0.22, toon(0x4a505a), 0, 0.16, 0, { rTop: 0.10, seg: 14, outline: { color: 0x0d1015, threshold: 34 } });
  addCyl(g, 0.085, 3.6, metal, 0, 1.87, 0, { rTop: 0.072, seg: 14 });
  addCyl(g, 0.094, 0.2, toon(0xffffff, { map: hazardTex() }), 0, 0.62, 0, { seg: 14 });
  addCyl(g, 0.024, 0.3, toon(0x8c95a0), 0.05, 1.5, 0.06, { seg: 8 });
  addBox(g, 0.16, 0.22, 0.08, toon(0x7e8892), 0.035, 1.06, 0.075, { outline: { color: 0x12161c, threshold: 36 } });
  // 横臂 + 斜撑
  addBox(g, 1.04, 0.07, 0.07, metal, -0.5, 3.58, 0, { outline: { color: 0x0f1218, threshold: 30 } });
  addCylBetween(g, [0, 3.16, 0], [-0.42, 3.56, 0], 0.022, metal, { seg: 8 });
  addBox(g, 0.07, 0.17, 0.07, metal, -0.94, 3.56, 0, { outline: false });
  // 灯头
  const hx = -0.94, hy = 3.39;
  addBox(g, 0.9, 0.32, 0.16, dark, hx, hy, 0, { outline: { color: 0x0a0c11, threshold: 32 } });
  addBox(g, 0.94, 0.05, 0.2, toon(0x181b21), hx, hy + 0.17, 0, { outline: false });
  for (const lx of [-0.28, 0, 0.28]) addBox(g, 0.22, 0.03, 0.15, toon(0x16191f), hx + lx, hy + 0.14, 0.11, { outline: false });
  addBox(g, 0.86, 0.28, 0.03, toon(0x15181e), hx, hy, -0.09, { outline: false });
  // 三色灯珠 + 动态光晕
  const off = [0x17322b, 0x3a3320, 0x3a211d];
  const on = [0x4cf0b4, 0xffd45a, 0xff6a5a];
  const mats = off.map((c) => basic(c));
  const glows = [];
  const lxs = [-0.28, 0, 0.28];
  for (let i = 0; i < 3; i++) {
    addCyl(g, 0.092, 0.012, toon(0x13161b), hx + lxs[i], hy, 0.079, { rx: PI / 2, seg: 16 });
    addCyl(g, 0.078, 0.035, mats[i], hx + lxs[i], hy, 0.086, { rx: PI / 2, seg: 16 });
    glows.push(makeGlow(g, hx + lxs[i], hy, 0.19, 0.85, on[i], 0));
  }
  const onCols = on.map((c) => new THREE.Color(c).multiplyScalar(2.8));
  const offCols = off.map((c) => new THREE.Color(c));
  ctx.updaters.push((t) => {
    const tc = t % 14;
    const ci = tc < 6 ? 0 : (tc < 8 ? 1 : 2);
    for (let i = 0; i < 3; i++) {
      mats[i].color.copy(i === ci ? onCols[i] : offCols[i]);
      glows[i].material.opacity = i === ci ? 0.55 : 0.0;
    }
  });
  addBlobShadow(parent, 5.63, YR + 0.003, -5.36, 0.7, 0.7, 0.32);
  return g;
}

// ---------------- 护栏（奶白钢管护栏） ----------------
function buildGuardRail(parent, ax, az, bx, bz, baseY = 0.145, name = 'guardRail') {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
  const g = G(parent, ax, baseY, az, Math.atan2(-dz, dx));
  g.name = name;
  const cream = toon(0xe8e4d8);
  const steel = toon(0x7b818b);
  const H = 0.84;
  const n = Math.max(2, Math.round(len / 0.62) + 1);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * len;
    addCyl(g, 0.034, H, cream, x, H / 2, 0, { seg: 10 });
    addSphere(g, 0.046, cream, x, H + 0.015, 0, { seg: 14, seg2: 8, scale: [1, 0.72, 1] });
    addCyl(g, 0.058, 0.045, steel, x, 0.022, 0, { seg: 10 });
  }
  addCylBetween(g, [0, H - 0.07, 0], [len, H - 0.07, 0], 0.026, cream, { seg: 10 });
  addCylBetween(g, [0, H - 0.40, 0], [len, H - 0.40, 0], 0.020, cream, { seg: 10 });
  addBlobShadow(parent, (ax + bx) / 2, baseY + 0.0015, (az + bz) / 2, Math.abs(dx) + 0.34, Math.abs(dz) + 0.34, 0.24);
  return g;
}

// ---------------- 后巷空调 / 杂物 / A 字灯箱 ----------------
function buildBackAlley(parent) {
  const g = G(parent, 0, 0, 0);
  g.name = 'backAlley';

  // ---- 后墙空调外机（x≈-1.72，贴墙，朝 -Z）
  {
    const ax = -1.72, az = -3.42;
    const a = G(parent, ax, YP, az);
    addBox(a, 0.92, 0.07, 0.40, toon(0x3a3f49), 0, 0.035, 0.02, { outline: { color: 0x0d0f14, threshold: 36 } });
    addBox(a, 0.84, 0.54, 0.30, toon(0xb7bec8), 0, 0.46, 0, { outline: { color: 0x232836, threshold: 36 } });
    addPlane(a, 0.44, 0.44, toon(0xffffff, { map: ventGrilleTex() }), -0.13, 0.46, -0.152, { ry: PI, renderOrder: 2 });
    addBox(a, 0.26, 0.34, 0.02, toon(0x99a1ac), 0.26, 0.46, -0.152, { outline: false });
    for (let i = 0; i < 5; i++) addBox(a, 0.20, 0.024, 0.03, toon(0x59606c), 0.26, 0.35 + i * 0.055, -0.162, { outline: false });
    addBox(a, 0.9, 0.05, 0.34, toon(0x8c949f), 0, 0.755, 0, { outline: { color: 0x1b1f27, threshold: 36 } });
    for (const fx2 of [-0.36, 0.36]) addBox(a, 0.07, 0.2, 0.22, toon(0x30353f), fx2, 0.10, 0, { outline: false });
    addTube(a, [[0.34, 0.58, 0.14], [0.54, 0.66, 0.28], [0.60, 1.15, 0.36], [0.60, 2.2, 0.36]], 0.02, toon(0x8d94a0), { seg: 20, radial: 5 });
    addTube(a, [[-0.30, 0.20, 0.02], [-0.34, 0.12, 0.16], [-0.34, 0.04, 0.34]], 0.018, toon(0x4a5058), { seg: 10, radial: 5 });
    addBlobShadow(parent, ax, YP + 0.002, az, 1.15, 0.62, 0.42);
  }

  // ---- 塑料筐
  const crateCols = [0x2f7f7a, 0xe6d9bc, 0xd97a3c, 0x44688f];
  const crate = (x, y, z, ry, c) => {
    const cg = G(parent, x, y, z, ry);
    addBox(cg, 0.46, 0.29, 0.34, toon(c), 0, 0.145, 0, { outline: { color: 0x161b23, threshold: 36 } });
    addBox(cg, 0.48, 0.035, 0.36, toon(c), 0, 0.30, 0, { outline: false });
    addBox(cg, 0.30, 0.02, 0.35, toon(0x1c222b), 0, 0.225, 0, { outline: false });
    addBox(cg, 0.13, 0.06, 0.02, toon(0x1b2027), 0, 0.19, 0.172, { outline: false });
    addBox(cg, 0.13, 0.06, 0.02, toon(0x1b2027), 0, 0.19, -0.172, { outline: false });
    return cg;
  };
  crate(-0.62, YP, -3.26, 0.12, crateCols[0]);
  crate(-0.60, YP + 0.30, -3.24, -0.10, crateCols[1]);
  crate(-0.66, YP + 0.60, -3.26, 0.22, crateCols[3]);
  // ---- 纸箱
  {
    const bx2 = G(parent, -0.08, YP, -3.28, -0.2);
    addBox(bx2, 0.40, 0.30, 0.34, toon(0xb08a5b), 0, 0.15, 0, { outline: { color: 0x2b1f13, threshold: 36 } });
    addBox(bx2, 0.41, 0.012, 0.06, toon(0xd9c69a), 0, 0.302, 0, { outline: false });
    addPlane(bx2, 0.26, 0.17, toon(0xffffff, { map: canvasTex(170, 110, (gg, w2, h2) => {
      gg.fillStyle = '#efe6d2'; gg.fillRect(0, 0, w2, h2);
      drawText(gg, '雨宿酒販', w2 / 2, 46, { size: 32, color: '#3b342b', weight: 800 });
      drawText(gg, 'FRAGILE', w2 / 2, 84, { size: 24, color: '#9a3a2e', weight: 800, font: EN });
    }) }), 0, 0.16, -0.172, { ry: PI, renderOrder: 2 });
  }
  // ---- 垃圾袋
  for (const [gx2, gz2, gr] of [[-1.08, -3.32, 0.19], [-1.36, -3.37, 0.15], [0.46, -3.31, 0.17]]) {
    addSphere(parent, gr, toon(0x30343d), gx2, YP + gr * 0.72, gz2, { seg: 14, seg2: 9, scale: [1.15, 0.78, 1.05], outline: { color: 0x101319, threshold: 40 } });
    addCyl(parent, 0.035, 0.07, toon(0x2a2d35), gx2, YP + gr * 1.45, gz2, { rTop: 0.05, seg: 8 });
  }
  // ---- 蓝水桶 + 扫帚
  addCyl(parent, 0.14, 0.28, toon(0x3a6f86), -2.66, YP + 0.14, -3.32, { rTop: 0.165, seg: 14, outline: { color: 0x142029, threshold: 36 } });
  addCyl(parent, 0.168, 0.03, toon(0x2d586b), -2.66, YP + 0.285, -3.32, { rTop: 0.172, seg: 14 });
  addCylBetween(parent, [-2.42, YP + 0.05, -3.02], [-2.29, YP + 1.30, -3.12], 0.017, toon(0x9b7a4a), { seg: 7 });
  addBox(parent, 0.28, 0.12, 0.07, toon(0xc9a45c), -2.40, YP + 0.09, -3.10, { ry: 0.2, outline: { color: 0x3a2c18, threshold: 36 } });

  // ---- 巷内（邻楼侧）：叠筐 + 蓝桶（避开邻楼地面空调 z≈-1.62 与旧货架）
  crate(-3.95, YP, -2.36, 0.4, crateCols[1]);
  crate(-3.97, YP + 0.30, -2.38, 0.2, crateCols[0]);
  addCyl(parent, 0.13, 0.26, toon(0x3a6f86), -3.78, YP + 0.13, -1.72, { rTop: 0.15, seg: 12, outline: { color: 0x142029, threshold: 36 } });

  // ---- A 字灯箱（邻楼前 / 停车位角，对应 fx 暖光池）
  {
    const a = G(parent, -4.13, YP, 0.16, 0.22);
    const frame = toon(0x4a3b2d);
    const faceTex = canvasTex(256, 360, (gg, w2, h2) => {
      gg.fillStyle = '#f2ead8'; gg.fillRect(0, 0, w2, h2);
      gg.strokeStyle = '#7a5a3a'; gg.lineWidth = 12; gg.strokeRect(8, 8, w2 - 16, h2 - 16);
      drawText(gg, '雨音商店', w2 / 2, 66, { size: 46, color: '#3a2f22', weight: 800 });
      gg.fillStyle = '#7a4a2a'; gg.beginPath(); gg.moveTo(94, 128); gg.lineTo(162, 128); gg.lineTo(152, 196); gg.lineTo(104, 196); gg.closePath(); gg.fill();
      gg.strokeStyle = '#7a4a2a'; gg.lineWidth = 8; gg.beginPath(); gg.arc(168, 158, 20, -1.1, 1.1); gg.stroke();
      gg.strokeStyle = '#c9b28c'; gg.lineWidth = 6;
      for (const sx of [112, 128, 144]) { gg.beginPath(); gg.moveTo(sx, 116); gg.bezierCurveTo(sx - 8, 102, sx + 8, 94, sx, 82); gg.stroke(); }
      drawText(gg, 'COFFEE', w2 / 2, 238, { size: 34, color: '#8a2e26', weight: 800, font: EN });
      drawText(gg, '1杯 120円', w2 / 2, 282, { size: 32, color: '#3a2f22', weight: 700 });
      rrect(gg, 56, 304, 144, 42, 10, '#8a2e26', null);
      drawText(gg, '営業中', w2 / 2, 333, { size: 28, color: '#f6efe0', weight: 800 });
    });
    const faceMat = basic(0xffffff, { map: faceTex });
    for (const s of [1, -1]) {
      const b = G(a, 0, 0.34, s * 0.105);
      b.rotation.x = -s * 0.2;
      addBox(b, 0.44, 0.66, 0.035, frame, 0, 0, 0, { outline: { color: 0x160f0a, threshold: 36 } });
      addPlane(b, 0.38, 0.58, s > 0 ? faceMat : toon(0xffffff, { map: faceTex, emissive: 0x2a2014, emissiveIntensity: 0.5 }), 0, 0, s * 0.02, { ry: s > 0 ? 0 : PI, renderOrder: 2 });
    }
    addBox(a, 0.46, 0.045, 0.12, frame, 0, 0.68, 0, { outline: { color: 0x1a120c, threshold: 36 } });
    makeGlow(a, 0, 0.42, 0.26, 1.0, 0xffc27a, 0.22);
    addBlobShadow(parent, -4.13, YP + 0.002, 0.16, 0.62, 0.6, 0.36);
  }
  return g;
}

// ============================================================
// 入口
// ============================================================
export function buildStreet(ctx) {
  const g = new THREE.Group();
  g.name = 'street';
  ctx.root.add(g);
  ctx.refs.street = g;

  const neighbor = buildNeighbor(ctx, g);
  buildVending3D(ctx, g);
  buildRecycleBins(g);
  buildCuteBin(g);
  buildUmbrellaStand(g);
  buildBikes(g);
  buildNoticeBoard(g);
  buildNobori(g, 2.3, 1.62, -0.62, 'onigiri', YS);
  buildNobori(g, -4.2, 0.72, 0.42, 'coffee', YP);
  buildCone(g, -3.24, 2.55);
  buildCone(g, -3.56, 2.92);
  buildPostbox(g);
  buildPolesAndWires(ctx, g);
  buildTrafficSignal(ctx, g);
  buildGuardRail(g, 2.10, 3.35, 3.44, 3.35, 0.145, 'railFront');
  buildGuardRail(g, 3.52, 2.10, 3.52, 3.24, 0.145, 'railRightNear');
  buildGuardRail(g, 3.52, -3.44, 3.52, -0.66, 0.145, 'railRightFar');
  buildBackAlley(g);

  return g;
}
