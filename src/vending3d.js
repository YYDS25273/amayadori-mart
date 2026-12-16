// vending3d.js — 雨夜便利店街角 v3 · 真实 3D 自动贩卖机
// buildVending3D(ctx, parent) 生成一台完整的写实自动贩卖机：
//   · 三层货架：顶层冷罐 9 / 中层 PET 瓶 8 / 底层热罐 9（全部真实 3D 网格）
//   · 真实展示柜：背板自发光、内壁、薄货架、价格条、按钮、LED、透明玻璃
//   · 白色圆角机身、蓝条、DRINK 头牌、投币面板、取出口、侧面海报、散热栅、底座
// 所有材质 userData.fixed = true，跳过 realism.js 的自动重写。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, roundRect, drawText, JP, EN, addBlobShadow } from './core.js';

const PI = Math.PI;
const TAU = PI * 2;
const YS = 0.1215;

// ---------------------------------------------------------------------------
// 展示柜 / 机身基准坐标（世界坐标，正面朝 +X）
// ---------------------------------------------------------------------------
const zC = -1.72;
const ZL = -2.145, ZR = -1.295, SW = ZR - ZL;      // 展示腔净宽 0.85
const OY0 = 1.072, OY1 = 1.972, OH = OY1 - OY0;    // 展示腔净高 0.90
const OC = (OY0 + OY1) / 2;                         // 1.522
const BACK_X = 2.8015;                              // 背板
const GLASS_X = 2.905;                              // 玻璃
const SHELF_X0 = 2.798, SHELF_X1 = 2.884;
const PROD_X = 2.844;                               // 商品轴心
const STRIP_X = 2.8885;                             // 价格条
const ROW = [
  { S: 1.775, n: 9, cold: true, kind: 'COLD DRINKS' },
  { S: 1.500, n: 8, cold: true, kind: 'PET BOTTLES' },
  { S: 1.250, n: 9, cold: false, kind: 'HOT DRINKS' },
];
const colZ = (n, i) => ZL + (i + 0.5) * SW / n;

// ---------------------------------------------------------------------------
// 基础工具
// ---------------------------------------------------------------------------
const fix = (m) => { m.userData.fixed = true; return m; };

function std(color, o = {}) {
  return fix(new THREE.MeshStandardMaterial({
    color,
    roughness: o.roughness !== undefined ? o.roughness : 0.5,
    metalness: o.metalness !== undefined ? o.metalness : 0,
    envMapIntensity: o.envMapIntensity !== undefined ? o.envMapIntensity : 0.8,
    map: o.map || null,
    emissive: o.emissive !== undefined ? o.emissive : 0x000000,
    emissiveIntensity: o.emissiveIntensity !== undefined ? o.emissiveIntensity : 1,
    emissiveMap: o.emissiveMap || null,
    transparent: !!o.transparent,
    opacity: o.opacity !== undefined ? o.opacity : 1,
    side: o.side !== undefined ? o.side : THREE.FrontSide,
    depthWrite: o.depthWrite !== undefined ? o.depthWrite : true,
    alphaTest: o.alphaTest || 0,
  }));
}
function bas(o = {}) { return fix(new THREE.MeshBasicMaterial(o)); }
function phys(o = {}) { return fix(new THREE.MeshPhysicalMaterial(o)); }
function hdr(r, g, b) { return new THREE.Color().setRGB(r, g, b); }

function rx(r, g, b) { // 线性 HDR 发光色（toneMapped:false 的 MeshBasic 用）
  return hdr(r, g, b);
}

function rboxGeo(w, h, d, r = 0.012, seg = 2) {
  const rr = Math.min(r, Math.min(w, h, d) * 0.45);
  return new RoundedBoxGeometry(w, h, d, seg, rr);
}

function put(parent, geo, material, x, y, z, o = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  if (o.name) m.name = o.name;
  if (o.renderOrder !== undefined) m.renderOrder = o.renderOrder;
  parent.add(m);
  return m;
}

function rr(g, x, y, w, h, r, fill, stroke, lw) {
  g.beginPath();
  roundRect(g, x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 2; g.stroke(); }
}

// THREE.Shape / Path 的圆角矩形（canvas 的 roundRect 不能用于 Shape）
function rrectShape(t, x, y, w, h, r) {
  const x0 = x, x1 = x + w, y0 = y, y1 = y + h;
  t.moveTo(x0 + r, y0);
  t.lineTo(x1 - r, y0); t.quadraticCurveTo(x1, y0, x1, y0 + r);
  t.lineTo(x1, y1 - r); t.quadraticCurveTo(x1, y1, x1 - r, y1);
  t.lineTo(x0 + r, y1); t.quadraticCurveTo(x0, y1, x0, y1 - r);
  t.lineTo(x0, y0 + r); t.quadraticCurveTo(x0, y0, x0 + r, y0);
  return t;
}

function vtext(g, str, x, y, size, color, weight = 700, gap = 1.12) {
  let yy = y;
  for (const ch of Array.from(str)) {
    drawText(g, ch, x, yy, { size, color, weight });
    yy += size * gap;
  }
}

// ---------------------------------------------------------------------------
// 口味 / 配色
// ---------------------------------------------------------------------------
const COLD_CANS = [
  { name: '緑茶', en: 'GREEN TEA', price: 130, bg: ['#0b5a42', '#1e8a62'], band: '#063a2c', ink: '#f5fff8', accent: '#bdf3d0', motif: 'leaf', tag: '国産茶葉' },
  { name: '麦茶', en: 'BARLEY TEA', price: 130, bg: ['#7a4210', '#bd7626'], band: '#552b08', ink: '#fff9ec', accent: '#ffe2a8', motif: 'grain', tag: '香ばし焙煎' },
  { name: '天然水', en: 'NATURAL WATER', price: 110, bg: ['#126b9c', '#4db4de'], band: '#0a4a6e', ink: '#ffffff', accent: '#d6f5ff', motif: 'drop', tag: '清冽仕立て' },
  { name: 'コーラ', en: 'COLA', price: 130, bg: ['#8c1715', '#cf342b'], band: '#5c0d0c', ink: '#ffffff', accent: '#ffd9cf', motif: 'bubbles', tag: '爽快炭酸' },
  { name: 'ラテ', en: 'CAFE LATTE', price: 150, bg: ['#b98e5b', '#ecd9b8'], band: '#633f22', ink: '#3a2210', accent: '#7a5230', motif: 'bean', tag: 'まろやか' },
  { name: 'サイダー', en: 'SODA', price: 130, bg: ['#3c8623', '#81c444'], band: '#235a10', ink: '#ffffff', accent: '#f0ffd4', motif: 'bubbles', tag: 'すっきり' },
  { name: 'みかん', en: 'ORANGE', price: 140, bg: ['#c65c0d', '#f39c34'], band: '#8b3c05', ink: '#ffffff', accent: '#fff0c8', motif: 'citrus', tag: '果汁10%' },
  { name: 'ぶどう', en: 'GRAPE', price: 140, bg: ['#3d2378', '#7553b8'], band: '#281656', ink: '#ffffff', accent: '#e7d7ff', motif: 'grape', tag: '果汁10%' },
  { name: 'もも', en: 'PEACH', price: 130, bg: ['#bf4a6e', '#f292b2'], band: '#892b49', ink: '#ffffff', accent: '#fff0f4', motif: 'peach', tag: '果汁10%' },
];

const HOT_CANS = [
  { name: 'ココア', en: 'COCOA', price: 130, bg: ['#4a211a', '#83412f'], band: '#2e110d', ink: '#fff1e4', accent: '#f4c7a4', motif: 'milk', tag: '濃厚' },
  { name: 'コーヒー', en: 'COFFEE', price: 130, bg: ['#281810', '#5a3a24'], band: '#150c07', ink: '#f9eddc', accent: '#e6c39a', motif: 'bean', tag: '深煎り' },
  { name: 'コーン', en: 'CORN', price: 130, bg: ['#a0640a', '#e2ab36'], band: '#6a3f04', ink: '#3a2604', accent: '#fff3c0', motif: 'corn', tag: '北海道産' },
  { name: 'おしるこ', en: 'AZUKI', price: 140, bg: ['#6a161a', '#aa3833'], band: '#420a0e', ink: '#fff4ee', accent: '#ffd6c8', motif: 'bean', tag: '粒あん' },
  { name: 'ミルク', en: 'MILK', price: 130, bg: ['#c1954a', '#efd28f'], band: '#855616', ink: '#3c280e', accent: '#fff6dc', motif: 'milk', tag: 'まろやか' },
  { name: '抹茶', en: 'MATCHA', price: 140, bg: ['#344d17', '#6b8e36'], band: '#1d310b', ink: '#fbffe9', accent: '#e2f2b8', motif: 'leaf', tag: '石臼挽き' },
  { name: 'はちみつ', en: 'HONEY', price: 140, bg: ['#a06708', '#e1a329'], band: '#6a4102', ink: '#3a2604', accent: '#fff0b8', motif: 'honey', tag: '国産はちみつ' },
  { name: 'しょうが', en: 'GINGER', price: 130, bg: ['#933d0d', '#d37d33'], band: '#5f2304', ink: '#fff6e6', accent: '#ffe0b8', motif: 'sun', tag: '身体ぽかぽか' },
  { name: 'レモン', en: 'LEMON', price: 130, bg: ['#a18710', '#e3c934'], band: '#6a5604', ink: '#332a04', accent: '#fffbd0', motif: 'citrus', tag: 'すっきり' },
];

const COLD_BOTTLES = [
  { name: '天然水', en: 'NATURAL WATER', price: 150, bg: ['#f1fbff', '#d2eefb'], band: '#1c7cb4', ink: '#0c4b72', accent: '#39a5d8', cap: 0x2f8fc4, tint: 0xcfeaff, opacity: 0.34, motif: 'drop', tag: 'おいしい水' },
  { name: '緑茶', en: 'GREEN TEA', price: 150, bg: ['#f4f9ea', '#daefcc'], band: '#1c7a54', ink: '#124f38', accent: '#4a9b6a', cap: 0x2f8f66, tint: 0xd4e9b8, opacity: 0.5, motif: 'leaf', tag: '香り爽やか' },
  { name: 'オレンジ', en: 'ORANGE', price: 160, bg: ['#fff6e8', '#ffe4c2'], band: '#dd7724', ink: '#96460f', accent: '#e88a32', cap: 0xe07a2a, tint: 0xffd9a6, opacity: 0.48, motif: 'citrus', tag: '果汁10%' },
  { name: 'ミルクティ', en: 'MILK TEA', price: 160, bg: ['#fbf3e5', '#efd9b8'], band: '#885828', ink: '#57341a', accent: '#b98a56', cap: 0xf0e2c8, tint: 0xe6c79a, opacity: 0.58, motif: 'milk', tag: 'まろやか' },
  { name: 'スポーツ', en: 'SPORTS', price: 170, bg: ['#eff7ff', '#d4e8ff'], band: '#195a9c', ink: '#0f447a', accent: '#3b8cd4', cap: 0x2f7fc4, tint: 0xc9e5ff, opacity: 0.4, motif: 'bubbles', tag: '汗をかいたら' },
  { name: 'レモン', en: 'LEMON', price: 150, bg: ['#fffbe0', '#fff1a8'], band: '#b2940e', ink: '#5e4e04', accent: '#d4b81e', cap: 0xf0dc46, tint: 0xffeaa0, opacity: 0.42, motif: 'citrus', tag: 'すっきり' },
  { name: 'もも', en: 'PEACH', price: 160, bg: ['#fff2f5', '#ffe0e8'], band: '#d15f86', ink: '#963656', accent: '#e88aa4', cap: 0xe98aa4, tint: 0xffd2df, opacity: 0.46, motif: 'peach', tag: 'やさしい甘さ' },
  { name: '烏龍茶', en: 'OOLONG', price: 160, bg: ['#f5eee2', '#e6d5b8'], band: '#57361e', ink: '#3a2412', accent: '#8a6040', cap: 0x7a5632, tint: 0xcfa878, opacity: 0.56, motif: 'leaf', tag: '香ばしい' },
];

// ---------------------------------------------------------------------------
// 矢量小图案（在标签的 hero 区里画）
// ---------------------------------------------------------------------------
function motif(g, type, x, y, s, col) {
  g.save();
  g.translate(x, y);
  g.fillStyle = col; g.strokeStyle = col;
  if (type === 'leaf') {
    g.save(); g.rotate(-0.6);
    g.beginPath(); g.moveTo(0, s); g.quadraticCurveTo(-s * 0.95, 0, 0, -s); g.quadraticCurveTo(s * 0.95, 0, 0, s); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = Math.max(1.5, s * 0.12);
    g.beginPath(); g.moveTo(0, s * 0.8); g.lineTo(0, -s * 0.8); g.stroke();
    g.restore();
  } else if (type === 'drop') {
    g.beginPath(); g.moveTo(0, -s * 1.25);
    g.bezierCurveTo(s * 0.85, -s * 0.15, s * 0.9, s * 0.5, 0, s);
    g.bezierCurveTo(-s * 0.9, s * 0.5, -s * 0.85, -s * 0.15, 0, -s * 1.25); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.ellipse(-s * 0.3, s * 0.25, s * 0.2, s * 0.34, 0.3, 0, TAU); g.fill();
  } else if (type === 'bubbles') {
    for (const [bx, by, br] of [[-s * 0.5, -s * 0.2, s * 0.42], [s * 0.35, s * 0.25, s * 0.55], [s * 0.2, -s * 0.6, s * 0.26], [-s * 0.15, s * 0.6, s * 0.22]]) {
      g.globalAlpha = 0.55; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); g.globalAlpha = 1;
      g.lineWidth = Math.max(1.5, s * 0.1); g.beginPath(); g.arc(bx, by, br, 0, TAU); g.stroke();
      g.beginPath(); g.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill(); g.fillStyle = col;
    }
  } else if (type === 'citrus') {
    g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = Math.max(1.5, s * 0.09);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * s * 0.86, Math.sin(a) * s * 0.86); g.stroke(); }
    g.beginPath(); g.arc(0, 0, s * 0.86, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.ellipse(-s * 0.3, -s * 0.35, s * 0.38, s * 0.2, -0.6, 0, TAU); g.fill();
  } else if (type === 'grape') {
    for (const [bx, by, br] of [[0, -s * 0.55, s * 0.34], [-s * 0.45, -s * 0.1, s * 0.34], [s * 0.45, -s * 0.05, s * 0.34], [-s * 0.2, s * 0.38, s * 0.34], [s * 0.3, s * 0.42, s * 0.34], [0, -s * 0.02, s * 0.34]]) {
      g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(bx - br * 0.3, by - br * 0.3, br * 0.3, 0, TAU); g.fill(); g.fillStyle = col;
    }
    g.lineWidth = Math.max(2, s * 0.14); g.beginPath(); g.moveTo(0, -s * 0.7); g.lineTo(s * 0.25, -s * 1.1); g.stroke();
  } else if (type === 'peach') {
    g.beginPath(); g.arc(-s * 0.35, 0, s * 0.72, 0, TAU); g.fill();
    g.beginPath(); g.arc(s * 0.35, 0, s * 0.72, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.ellipse(-s * 0.38, -s * 0.3, s * 0.3, s * 0.42, 0.4, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = Math.max(1.5, s * 0.08);
    g.beginPath(); g.moveTo(0, -s * 0.68); g.quadraticCurveTo(s * 0.16, 0, 0, s * 0.68); g.stroke();
  } else if (type === 'grain') {
    for (let k = -1; k <= 1; k++) {
      g.save(); g.rotate(k * 0.32);
      g.lineWidth = Math.max(2, s * 0.12); g.beginPath(); g.moveTo(0, s * 1.1); g.lineTo(0, -s * 0.85); g.stroke();
      for (let j = 0; j < 5; j++) {
        const yy = -s * 0.6 + j * s * 0.32;
        g.beginPath(); g.ellipse(-s * 0.24, yy, s * 0.22, s * 0.11, -0.7, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(s * 0.24, yy, s * 0.22, s * 0.11, 0.7, 0, TAU); g.fill();
      }
      g.restore();
    }
  } else if (type === 'bean') {
    g.save(); g.rotate(-0.5);
    g.beginPath(); g.ellipse(0, 0, s * 0.85, s * 0.6, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = Math.max(2, s * 0.16);
    g.beginPath(); g.moveTo(0, -s * 0.55); g.bezierCurveTo(s * 0.35, -s * 0.15, -s * 0.35, s * 0.15, 0, s * 0.55); g.stroke();
    g.restore();
  } else if (type === 'milk') {
    g.beginPath(); g.arc(-s * 0.35, s * 0.25, s * 0.55, 0, TAU); g.arc(s * 0.35, s * 0.25, s * 0.55, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-s * 0.7, s * 0.2); g.quadraticCurveTo(-s * 0.5, -s * 0.6, -s * 0.1, -s * 0.3);
    g.quadraticCurveTo(s * 0.2, -s * 1.1, s * 0.55, -s * 0.2); g.quadraticCurveTo(s * 0.95, 0, s * 0.7, s * 0.5); g.closePath(); g.fill();
  } else if (type === 'corn') {
    g.save(); g.rotate(0.25);
    g.beginPath(); g.ellipse(0, 0, s * 0.55, s * 1.05, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = Math.max(1.2, s * 0.08);
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * s * 0.2, -s * 0.8); g.lineTo(i * s * 0.2, s * 0.85); g.stroke(); }
    for (let j = -3; j <= 3; j++) { g.beginPath(); g.moveTo(-s * 0.42, j * s * 0.26); g.lineTo(s * 0.42, j * s * 0.26); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(-s * 0.2, -s * 0.5, s * 0.12, s * 0.35, 0.1, 0, TAU); g.fill();
    g.restore();
  } else if (type === 'honey') {
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - PI / 2; const px = Math.cos(a) * s, py = Math.sin(a) * s; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = Math.max(1.5, s * 0.1); g.beginPath(); g.arc(0, 0, s * 0.62, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-s * 0.25, -s * 0.3, s * 0.25, s * 0.12, -0.6, 0, TAU); g.fill();
  } else if (type === 'sun') {
    g.beginPath(); g.arc(0, 0, s * 0.55, 0, TAU); g.fill();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU; g.lineWidth = Math.max(2, s * 0.14);
      g.beginPath(); g.moveTo(Math.cos(a) * s * 0.72, Math.sin(a) * s * 0.72); g.lineTo(Math.cos(a) * s * 1.05, Math.sin(a) * s * 1.05); g.stroke();
    }
  }
  g.restore();
}

// ---------------------------------------------------------------------------
// 罐身标签 512×240（可无缝环绕）
// ---------------------------------------------------------------------------
function canLabelTex(c) {
  const W = 512, H = 240;
  return canvasTex(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, c.bg[0]); gr.addColorStop(0.5, c.bg[1]); gr.addColorStop(1, c.bg[0]);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 顶部 / 底部装饰细线（全宽，保证环绕接缝连续）
    g.fillStyle = c.accent; g.globalAlpha = 0.55; g.fillRect(0, 5, W, 3); g.fillRect(0, H - 8, W, 3); g.globalAlpha = 1;

    const drawHero = (dx) => {
      const cx = 72 + dx;
      // 圆环底
      g.save(); g.translate(cx, 116);
      g.globalAlpha = 0.16; g.fillStyle = c.accent; g.beginPath(); g.arc(0, 0, 90, 0, TAU); g.fill();
      g.globalAlpha = 0.75; g.strokeStyle = c.accent; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 0, 96, 0, TAU); g.stroke();
      g.globalAlpha = 1;
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.arc(Math.cos(a) * 104, Math.sin(a) * 104, 2.3, 0, TAU); g.fill(); }
      g.restore();
      drawText(g, 'あまやどり飲料', cx, 26, { size: 16, color: c.ink, weight: 700, spacing: 3 });
      const n = Array.from(c.name).length;
      const size = n <= 2 ? 80 : n === 3 ? 68 : 55;
      drawText(g, c.name, cx, 112, { size, color: c.ink, weight: 800, stroke: c.band, strokeWidth: 8 });
      drawText(g, c.en, cx, 171, { size: 19, color: c.accent, weight: 700, font: EN, spacing: 4 });
      drawText(g, c.tag, cx, 201, { size: 15, color: c.ink, weight: 600, spacing: 2 });
      // 口味小徽标（在 hero 右上，不压字）
      g.save(); g.translate(cx + 98, 62); g.rotate(0.14);
      g.fillStyle = c.accent; g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.fill();
      g.fillStyle = c.band; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill();
      motif(g, c.motif, 0, 0, 11.5, c.accent);
      g.restore();
    };
    drawHero(0); drawHero(-W); drawHero(W);

    // 背面信息区（避开接缝：canvas x 300..480）
    g.save();
    vtext(g, 'あまやどり', 314, 46, 24, c.ink, 700, 1.14);
    drawText(g, '雨の日も、', 314, 194, { size: 15, color: c.ink, weight: 600, align: 'left' });
    drawText(g, 'ひとやすみ。', 314, 214, { size: 15, color: c.ink, weight: 600, align: 'left' });
    drawText(g, '190g', 376, 56, { size: 20, color: c.ink, weight: 700, font: EN, align: 'left' });
    drawText(g, 'CAN', 377, 80, { size: 14, color: c.accent, weight: 700, font: EN, align: 'left', spacing: 2 });
    g.strokeStyle = c.accent; g.lineWidth = 2; g.beginPath(); g.arc(404, 112, 26, 0, TAU); g.stroke();
    drawText(g, '雨宿', 404, 105, { size: 16, color: c.accent, weight: 700 });
    drawText(g, '町産', 404, 125, { size: 16, color: c.accent, weight: 700 });
    // 条形码
    g.fillStyle = c.ink; let bx = 410;
    for (let i = 0; i < 14; i++) { const bw = 1.4 + ((i * 7) % 3) * 1.3; g.fillRect(bx, 154, bw, 44); bx += bw + 2.5; }
    drawText(g, '4 901234 567890', 447, 206, { size: 9, color: c.ink, weight: 600, font: EN });
    g.restore();

    // 底部色带
    g.fillStyle = c.band; g.fillRect(0, 218, W, 22);
    g.fillStyle = c.accent; g.globalAlpha = 0.9; g.fillRect(0, 218, W, 2); g.globalAlpha = 0.8;
    for (let k = 0; k < 4; k++) drawText(g, 'AMAYADORI BEVERAGE', 64 + k * 128, 230, { size: 10, color: c.accent, weight: 700, font: EN, spacing: 2 });
    g.globalAlpha = 1;
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// PET 瓶标签 512×192（可无缝环绕）
// ---------------------------------------------------------------------------
function bottleLabelTex(c) {
  const W = 512, H = 192;
  return canvasTex(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, c.bg[0]); gr.addColorStop(0.55, c.bg[1]); gr.addColorStop(1, c.bg[0]);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 顶部品牌条
    g.fillStyle = c.band; g.fillRect(0, 0, W, 30);
    for (let k = 0; k < 4; k++) drawText(g, 'あまやどり飲料', 64 + k * 128, 16, { size: 14, color: '#ffffff', weight: 700, spacing: 2 });
    // 底部色带
    g.fillStyle = c.band; g.fillRect(0, 158, W, 34);
    g.fillStyle = c.accent; g.fillRect(0, 158, W, 2);
    for (let k = 0; k < 4; k++) drawText(g, 'NATURAL · REFRESHING', 64 + k * 128, 177, { size: 10, color: 'rgba(255,255,255,0.85)', weight: 700, font: EN, spacing: 2 });

    const drawHero = (dx) => {
      const cx = 72 + dx;
      g.save(); g.translate(cx, 96);
      g.globalAlpha = 0.13; g.fillStyle = c.ink; g.beginPath(); g.arc(0, 0, 64, 0, TAU); g.fill();
      g.globalAlpha = 0.6; g.strokeStyle = c.accent; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, 68, 0, TAU); g.stroke();
      g.globalAlpha = 1; g.restore();
      const n = Array.from(c.name).length;
      const size = n <= 2 ? 58 : n === 3 ? 52 : n === 4 ? 45 : 39;
      drawText(g, c.name, cx, 93, { size, color: c.ink, weight: 800, stroke: c.bg[1], strokeWidth: 5 });
      drawText(g, c.en, cx, 131, { size: 15, color: c.band, weight: 700, font: EN, spacing: 3 });
      drawText(g, c.tag, cx, 147, { size: 12, color: c.ink, weight: 600, spacing: 2 });
      g.save(); g.translate(cx + 78, 47); g.rotate(0.12);
      g.fillStyle = c.accent; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill();
      g.fillStyle = c.bg[0]; g.beginPath(); g.arc(0, 0, 14.5, 0, TAU); g.fill();
      motif(g, c.motif, 0, 0, 9.5, c.accent);
      g.restore();
    };
    drawHero(0); drawHero(-W); drawHero(W);

    g.save();
    vtext(g, 'あまやどり', 322, 44, 19, c.band, 700, 1.12);
    drawText(g, '500ml', 380, 54, { size: 17, color: c.ink, weight: 700, font: EN, align: 'left' });
    drawText(g, 'PET', 382, 76, { size: 14, color: c.band, weight: 700, font: EN, align: 'left', spacing: 2 });
    g.fillStyle = c.ink; let bx = 408;
    for (let i = 0; i < 12; i++) { const bw = 1.2 + ((i * 5) % 3) * 1.1; g.fillRect(bx, 106, bw, 34); bx += bw + 2.3; }
    drawText(g, '4 901234 567890', 444, 152, { size: 9, color: c.ink, weight: 600, font: EN });
    g.restore();
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 罐顶贴图 256×256（径向）
// ---------------------------------------------------------------------------
function canTopTex() {
  return canvasTex(256, 256, (g, W, H) => {
    const cx = W / 2, cy = H / 2;
    const gr = g.createRadialGradient(cx, cy, 10, cx, cy, 128);
    gr.addColorStop(0, '#d9dfe2'); gr.addColorStop(0.45, '#b6bec4'); gr.addColorStop(0.82, '#9aa3aa'); gr.addColorStop(0.93, '#e3e8ea'); gr.addColorStop(1, '#aeb6bb');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 同心压痕
    g.strokeStyle = 'rgba(60,72,80,0.55)'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 99, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 93, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(60,72,80,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 70, 0, TAU); g.stroke();
    // 拉环压印
    g.save(); g.translate(cx - 6, cy - 4); g.rotate(-0.35);
    g.fillStyle = 'rgba(78,88,96,0.5)'; roundRect(g, -28, -38, 56, 76, 26); g.fill();
    g.strokeStyle = 'rgba(240,244,246,0.85)'; g.lineWidth = 5; roundRect(g, -21, -31, 42, 62, 21); g.stroke();
    g.fillStyle = 'rgba(240,244,246,0.85)'; g.beginPath(); g.arc(0, -4, 11, 0, TAU); g.fill();
    g.fillStyle = '#7d868d'; g.beginPath(); g.arc(0, -4, 6, 0, TAU); g.fill();
    g.restore();
    // 高光
    const hg = g.createLinearGradient(0, 0, W, H);
    hg.addColorStop(0, 'rgba(255,255,255,0.42)'); hg.addColorStop(0.4, 'rgba(255,255,255,0.04)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hg; g.fillRect(0, 0, W, H);
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 头牌 960×326
// ---------------------------------------------------------------------------
function headerTex() {
  return canvasTex(960, 326, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#0a668a'); gr.addColorStop(0.45, '#15a8c8'); gr.addColorStop(1, '#0b6f96');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // 水波
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 6;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let x = 0; x <= W; x += 12) g.lineTo(x, 236 + k * 34 + Math.sin(x / 46 + k) * 10);
      g.stroke();
    }
    // 斜光
    g.save(); g.globalAlpha = 0.10; g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(120, 0); g.lineTo(360, 0); g.lineTo(180, H); g.lineTo(-60, H); g.closePath(); g.fill(); g.restore();
    // 气泡
    for (const [bx, by, br, a] of [[560, 44, 14, 0.5], [604, 84, 8, 0.38], [918, 286, 22, 0.22], [866, 232, 9, 0.3], [250, 292, 12, 0.32]]) {
      g.globalAlpha = a; g.fillStyle = '#d9f7ff'; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2.4; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
    // DRINK
    drawText(g, 'DRINK', 34, 138, { size: 122, color: '#ffffff', weight: 800, font: EN, align: 'left', stroke: '#054a68', strokeWidth: 13, shadow: 'rgba(0,40,60,0.5)', shadowBlur: 18 });
    // 黄色 pill
    g.save(); g.shadowColor = 'rgba(0,30,45,0.45)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
    g.fillStyle = '#ffd25e'; roundRect(g, 500, 46, 188, 62, 31); g.fill(); g.restore();
    drawText(g, 'つめた〜い', 594, 78, { size: 33, color: '#3c2a0a', weight: 800 });
    // 右侧品牌
    drawText(g, 'あまやどり飲料', 932, 170, { size: 46, color: '#eafcff', weight: 700, align: 'right' });
    drawText(g, 'COLD & HOT  ·  AMAYADORI BEVERAGE', 932, 236, { size: 20, color: '#aeeaf7', weight: 700, font: EN, align: 'right', spacing: 2 });
    g.save(); g.translate(486, 178); motif(g, 'drop', 0, 0, 16, '#d8f8ff'); g.restore();
    drawText(g, 'SELF-SERVICE', 932, 292, { size: 17, color: 'rgba(210,245,255,0.7)', weight: 700, font: EN, align: 'right', spacing: 4 });
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 侧面海报 512×648
// ---------------------------------------------------------------------------
function sidePosterTex() {
  return canvasTex(512, 648, (g, W, H) => {
    g.fillStyle = '#f4f1e4'; g.fillRect(0, 0, W, H);
    // 纸纹
    g.globalAlpha = 0.045; g.fillStyle = '#5a6a60';
    for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1.5);
    g.globalAlpha = 1;
    roundRect(g, 11, 11, W - 22, H - 22, 26); g.strokeStyle = '#1c9cbc'; g.lineWidth = 12; g.stroke();
    g.fillStyle = '#1889ab'; roundRect(g, 27, 27, W - 54, 104, 18); g.fill();
    drawText(g, 'あまやどり飲料', W / 2, 63, { size: 44, color: '#ffffff', weight: 800, spacing: 2 });
    drawText(g, 'AMAYADORI BEVERAGE', W / 2, 104, { size: 18, color: '#c8f4ff', weight: 700, font: EN, spacing: 4 });
    // 大水滴 + 水波
    g.strokeStyle = 'rgba(37,168,196,0.35)'; g.lineWidth = 5;
    for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(W / 2, 252 + k * 15, 118 + k * 26, 15 + k * 3, 0, 0, TAU); g.stroke(); }
    g.save(); g.translate(W / 2, 236); motif(g, 'drop', 0, 0, 50, '#25a8c4'); g.restore();
    drawText(g, '雨の日も、', W / 2, 352, { size: 46, color: '#223c4a', weight: 800 });
    drawText(g, 'ひとやすみ。', W / 2, 412, { size: 46, color: '#223c4a', weight: 800 });
    drawText(g, '100円〜  /  つめた〜い・あったか〜い', W / 2, 470, { size: 22, color: '#4a6472', weight: 600 });
    g.fillStyle = '#1a8e60'; roundRect(g, 44, 506, W - 88, 66, 16); g.fill();
    drawText(g, '空き缶・ペットボトルは回収へ', W / 2, 540, { size: 24, color: '#eafcf2', weight: 700 });
    drawText(g, '雨宿町 あまやどりマート', W / 2, 606, { size: 19, color: '#6a7a80', weight: 600 });
    // 外框阴影
    g.strokeStyle = 'rgba(40,60,70,0.25)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3);
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 投币面板 256×640
// ---------------------------------------------------------------------------
function coinTex() {
  return canvasTex(256, 640, (g, W, H) => {
    const bg = g.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, '#262e37'); bg.addColorStop(0.32, '#404c58'); bg.addColorStop(0.68, '#2e3842'); bg.addColorStop(1, '#20272f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // 拉丝
    g.globalAlpha = 0.06; g.fillStyle = '#ffffff';
    for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1, H);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(180,200,215,0.32)'; g.lineWidth = 4; roundRect(g, 6, 6, W - 12, H - 12, 18); g.stroke();

    drawText(g, 'COIN', 40, 36, { size: 25, color: '#d8e2ea', weight: 800, font: EN, align: 'left', spacing: 3 });
    drawText(g, '硬貨', 214, 36, { size: 21, color: '#93a3b2', weight: 700, align: 'right' });
    // 硬币口
    rr(g, 40, 58, 176, 30, 12, '#0a0f14', '#8794a2', 4);
    g.fillStyle = 'rgba(190,210,225,0.35)'; g.fillRect(60, 68, 136, 5);
    drawText(g, '¥100 / ¥500', 128, 104, { size: 17, color: '#a9b8c6', weight: 700, font: EN });
    // 纸币口
    rr(g, 30, 122, 196, 56, 12, '#0f151b');
    rr(g, 44, 138, 168, 15, 7, '#1c242c');
    g.fillStyle = 'rgba(120,220,190,0.55)'; g.fillRect(52, 144, 152, 3);
    drawText(g, '紙幣', 128, 168, { size: 15, color: '#8fa2b2', weight: 600 });
    // IC 读卡区（发光）
    g.save(); g.shadowColor = 'rgba(60,230,255,0.85)'; g.shadowBlur = 22;
    g.fillStyle = '#0c2c3a'; roundRect(g, 34, 198, 188, 118, 18); g.fill(); g.restore();
    g.strokeStyle = '#39d9f5'; g.lineWidth = 3.5; roundRect(g, 34, 198, 188, 118, 18); g.stroke();
    drawText(g, 'IC', 100, 252, { size: 54, color: '#8ff4ff', weight: 800, font: EN });
    g.strokeStyle = '#8ff4ff'; g.lineWidth = 5; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(180, 256, 12 + k * 11, -0.8, 0.8); g.stroke(); }
    g.lineCap = 'butt';
    drawText(g, 'タッチでお支払い', 128, 300, { size: 16, color: '#9fe9f7', weight: 600 });
    // LCD
    rr(g, 34, 334, 188, 100, 12, '#06151b', 'rgba(70,180,200,0.5)', 2.5);
    drawText(g, '¥ 130', 90, 378, { size: 44, color: '#63f3ff', weight: 700, font: EN, align: 'left' });
    drawText(g, '販売中', 128, 416, { size: 19, color: '#ffd06a', weight: 700, spacing: 3 });
    // 返却按钮
    g.fillStyle = '#5c6873'; g.beginPath(); g.arc(128, 494, 30, 0, TAU); g.fill();
    g.fillStyle = '#95a2ad'; g.beginPath(); g.arc(128, 490, 25, 0, TAU); g.fill();
    drawText(g, '返却', 128, 491, { size: 17, color: '#25303a', weight: 800 });
    drawText(g, 'おつり', 128, 546, { size: 17, color: '#9aaab8', weight: 600 });
    // 底部品牌
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 568, W, 72);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(20, 568, W - 40, 2);
    drawText(g, 'あまやどり飲料', 128, 596, { size: 18, color: '#a8b8c4', weight: 700 });
    drawText(g, 'AMAYADORI', 128, 622, { size: 11, color: '#7d8c99', weight: 700, font: EN, spacing: 4 });
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 取出口 420×220
// ---------------------------------------------------------------------------
function pickupTex() {
  return canvasTex(420, 220, (g, W, H) => {
    g.fillStyle = '#06090c'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.45, 'rgba(26,42,52,0.8)'); gr.addColorStop(1, 'rgba(105,145,163,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(150,180,196,0.22)'; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
    // 顶部挡帘
    g.fillStyle = '#8e9aa4';
    for (let i = 0; i < 6; i++) g.fillRect(28 + i * 62, 16, 50, 9);
    // 内部翻板
    const fl = g.createLinearGradient(0, 90, 0, 200);
    fl.addColorStop(0, 'rgba(54,74,86,0.9)'); fl.addColorStop(0.5, 'rgba(18,28,36,0.92)'); fl.addColorStop(1, 'rgba(6,10,14,0.96)');
    rr(g, 26, 94, W - 52, 102, 14, fl, 'rgba(160,195,210,0.35)', 3);
    drawText(g, 'PUSH', W / 2, 148, { size: 34, color: 'rgba(190,215,225,0.55)', weight: 800, font: EN, spacing: 8 });
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(70, 94); g.lineTo(150, 94); g.lineTo(110, 196); g.lineTo(30, 196); g.closePath(); g.fill();
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 品牌条 640×90（透明底）
// ---------------------------------------------------------------------------
function brandStripTex() {
  return canvasTex(640, 90, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#0d7b9c'); gr.addColorStop(0.5, '#19a8c5'); gr.addColorStop(1, '#0d7b9c');
    rr(g, 2, 4, W - 4, H - 8, 30, gr);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2.5; roundRect(g, 8, 10, W - 16, H - 20, 24); g.stroke();
    g.save(); g.translate(56, 45); motif(g, 'drop', 0, 0, 13, '#d9f9ff'); g.restore();
    drawText(g, 'あまやどり飲料', 108, 38, { size: 37, color: '#ffffff', weight: 800, align: 'left', spacing: 2 });
    drawText(g, 'AMAYADORI BEVERAGE', 110, 68, { size: 15, color: '#bdefff', weight: 700, font: EN, align: 'left', spacing: 4 });
    drawText(g, '100円〜', 598, 46, { size: 27, color: '#ffe69a', weight: 800, align: 'right' });
  }, { clamp: true });
}

function pickupLabelTex() {
  return canvasTex(320, 64, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    rr(g, 2, 4, W - 4, H - 8, 16, 'rgba(16,27,35,0.9)', 'rgba(140,220,235,0.6)', 2.5);
    drawText(g, '取 出 口', W / 2, 33, { size: 35, color: '#e6f5fa', weight: 700, spacing: 3 });
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 散热栅 / 底部格栅
// ---------------------------------------------------------------------------
function ventTex(wpx, hpx, dark = false) {
  return canvasTex(wpx, hpx, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H);
    if (dark) { bg.addColorStop(0, '#3b444c'); bg.addColorStop(0.5, '#2a3239'); bg.addColorStop(1, '#1e252b'); }
    else { bg.addColorStop(0, '#b3bec6'); bg.addColorStop(0.5, '#8f9ba5'); bg.addColorStop(1, '#6e7a84'); }
    g.fillStyle = bg; roundRect(g, 3, 3, W - 6, H - 6, Math.min(16, H * 0.22)); g.fill();
    const n = Math.max(4, Math.round(H / 13));
    const pad = Math.round(H * 0.12);
    const step = (H - 2 * pad) / n;
    for (let i = 0; i < n; i++) {
      const hh = Math.max(2.5, step * 0.5);
      const y = pad + i * step + (step - hh) * 0.35;
      g.fillStyle = dark ? '#070b0e' : '#1a232b'; roundRect(g, pad + 8, y, W - 2 * pad - 16, hh, hh * 0.45); g.fill();
      g.fillStyle = dark ? 'rgba(150,175,190,0.22)' : 'rgba(255,255,255,0.22)'; g.fillRect(pad + 12, y + hh, W - 2 * pad - 24, Math.max(1, hh * 0.3));
    }
    g.fillStyle = 'rgba(225,235,240,0.55)';
    for (const sx of [pad + 7, W - pad - 7]) { g.beginPath(); g.arc(sx, H / 2, Math.max(2, H * 0.045), 0, TAU); g.fill(); }
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 展示柜背板 512×540（浅青白发光）
// ---------------------------------------------------------------------------
function backPanelTex() {
  return canvasTex(512, 540, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#f2fcff'); gr.addColorStop(0.48, '#e1f5fb'); gr.addColorStop(1, '#c8e7f2');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const yOf = (wy) => (OY1 - wy) / (OY1 - OY0) * H;
    for (const [wy, rad, a] of [[1.83, 250, 0.72], [1.56, 260, 0.42], [1.32, 240, 0.46]]) {
      const cy = yOf(wy);
      const rg = g.createRadialGradient(W * 0.5, cy, 10, W * 0.5, cy, rad);
      rg.addColorStop(0, 'rgba(255,255,255,' + a + ')');
      rg.addColorStop(0.55, 'rgba(232,252,255,' + (a * 0.45) + ')');
      rg.addColorStop(1, 'rgba(200,240,250,0)');
      g.fillStyle = rg; g.fillRect(0, cy - rad, W, rad * 2);
    }
    // 两侧柔光柱
    for (const x of [72, W - 72]) {
      const lg = g.createLinearGradient(x - 64, 0, x + 64, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.42)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(x - 64, 0, 128, H);
    }
    // 细网格（货架背板格栅）
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.2;
    for (let y = 0; y < H; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // 暗角 / 上下边阴影
    const vg = g.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(130,178,196,0.42)'); vg.addColorStop(0.14, 'rgba(130,178,196,0)');
    vg.addColorStop(0.86, 'rgba(70,130,155,0)'); vg.addColorStop(1, 'rgba(60,120,145,0.5)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    for (const [x0, x1] of [[0, 46], [W, W - 46]]) {
      const lg = g.createLinearGradient(x0, 0, x1, 0);
      lg.addColorStop(0, 'rgba(40,95,115,0.55)'); lg.addColorStop(1, 'rgba(40,95,115,0)');
      g.fillStyle = lg; g.fillRect(Math.min(x0, x1), 0, 46, H);
    }
    g.save(); g.globalAlpha = 0.09;
    drawText(g, 'AMAYADORI', W / 2, H * 0.945, { size: 48, color: '#0d6d8c', weight: 800, font: EN, spacing: 10 });
    g.restore();
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 价格条 2048×140（每列：小价签 + 按钮孔 + LED 孔；下方类别色带）
// ---------------------------------------------------------------------------
function stripTex(items, cold, kind) {
  const W = 2048, H = 140, n = items.length;
  return canvasTex(W, H, (g) => {
    // ---- 价签轨道 0..82 ----
    const gr = g.createLinearGradient(0, 0, 0, 82);
    gr.addColorStop(0, '#f7fafc'); gr.addColorStop(0.5, '#e7eff3'); gr.addColorStop(1, '#d1dde4');
    g.fillStyle = gr; g.fillRect(0, 0, W, 82);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, 0, W, 3);
    g.fillStyle = 'rgba(35,55,70,0.32)'; g.fillRect(0, 80, W, 2);
    for (let i = 0; i <= n; i++) {
      const x = W * (1 - i / n);
      g.fillStyle = 'rgba(45,70,88,0.18)'; g.fillRect(x - 1.2, 4, 2.4, 76);
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 1.4, 4, 1.6, 76);
    }
    for (let i = 0; i < n; i++) {
      const xc = W * (1 - (i + 0.5) / n);
      const tx = xc - 34;
      // 价签阴影 + 白底
      g.fillStyle = 'rgba(28,48,62,0.25)'; roundRect(g, tx - 66, 20, 134, 48, 10); g.fill();
      const tg = g.createLinearGradient(0, 16, 0, 64);
      tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#edf3f6');
      g.fillStyle = tg; roundRect(g, tx - 67, 16, 134, 48, 10); g.fill();
      g.strokeStyle = cold ? 'rgba(36,130,162,0.55)' : 'rgba(176,72,50,0.55)'; g.lineWidth = 2.4;
      roundRect(g, tx - 67, 16, 134, 48, 10); g.stroke();
      drawText(g, '¥' + items[i].price, tx - 7, 42, { size: 38, color: cold ? '#10394b' : '#4a1f16', weight: 800, font: EN });
      drawText(g, '税込', tx + 52, 54, { size: 11, color: '#6b7c88', weight: 600, align: 'right' });
      // 按钮底座
      g.fillStyle = 'rgba(40,60,75,0.4)'; g.beginPath(); g.arc(xc + 58, 41, 18, 0, TAU); g.fill();
      g.fillStyle = '#b6c6d1'; g.beginPath(); g.arc(xc + 58, 41, 14.5, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(xc + 58, 38, 6, 0, TAU); g.fill();
      // LED 底座
      g.fillStyle = 'rgba(22,36,48,0.8)'; g.beginPath(); g.arc(xc + 92, 26.5, 9, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(xc + 92, 26.5, 9, 0, TAU); g.stroke();
    }
    // ---- 类别色带 82..140 ----
    const bg = g.createLinearGradient(0, 82, W, 82);
    if (cold) { bg.addColorStop(0, '#1493b6'); bg.addColorStop(0.5, '#1ba9c9'); bg.addColorStop(1, '#0f7fa2'); }
    else { bg.addColorStop(0, '#b23b30'); bg.addColorStop(0.5, '#cf513f'); bg.addColorStop(1, '#9c2f26'); }
    g.fillStyle = bg; g.fillRect(0, 82, W, 58);
    g.save(); g.globalAlpha = 0.08; g.fillStyle = '#ffffff';
    for (let x = -60; x < W + 60; x += 64) { g.beginPath(); g.moveTo(x, 140); g.lineTo(x + 26, 82); g.lineTo(x + 48, 82); g.lineTo(x + 22, 140); g.closePath(); g.fill(); }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(0, 82, W, 2.5);
    if (cold) {
      g.save(); g.translate(42, 111); g.strokeStyle = '#e8fdff'; g.lineWidth = 3.4; g.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * TAU;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); g.stroke();
        const bx = Math.cos(a) * 10, by = Math.sin(a) * 10;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + 0.7) * 5, by + Math.sin(a + 0.7) * 5); g.stroke();
      }
      g.restore();
    } else {
      g.save(); g.strokeStyle = '#ffe9d8'; g.lineWidth = 3.4; g.lineCap = 'round';
      for (const dx of [-9, 0, 9]) { g.beginPath(); g.moveTo(42 + dx, 122); g.bezierCurveTo(36 + dx, 116, 48 + dx, 110, 42 + dx, 101); g.stroke(); }
      g.restore();
    }
    drawText(g, cold ? 'つめた〜い' : 'あったか〜い', 68, 112, { size: 32, color: '#f2fdff', weight: 800, align: 'left', spacing: 1 });
    drawText(g, kind, W - 26, 112, { size: 24, color: cold ? '#cdf4ff' : '#ffe2d6', weight: 700, font: EN, align: 'right', spacing: 3 });
  }, { clamp: true });
}

// ---------------------------------------------------------------------------
// 玻璃反光 sheen 256×512
// ---------------------------------------------------------------------------
function sheenTex() {
  return canvasTex(256, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    let lg = g.createLinearGradient(0, 0, W, H);
    lg.addColorStop(0, 'rgba(210,240,255,0.16)'); lg.addColorStop(0.35, 'rgba(210,240,255,0.03)'); lg.addColorStop(1, 'rgba(210,240,255,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W * 0.5, H * 0.5); g.rotate(-0.42); g.translate(-W * 0.5, -H * 0.5);
    const streak = (x, w, a) => {
      const sg = g.createLinearGradient(x, 0, x + w, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(235,250,255,' + a + ')'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg; g.fillRect(x, -H, w, H * 3);
    };
    streak(-20, 90, 0.16); streak(120, 28, 0.22); streak(180, 120, 0.07);
    g.restore();
    const rg = g.createRadialGradient(W * 0.85, H * 0.85, 10, W * 0.85, H * 0.85, 220);
    rg.addColorStop(0, 'rgba(160,225,255,0.10)'); rg.addColorStop(1, 'rgba(160,225,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }, { clamp: true });
}

// ===========================================================================
//  主构建函数
// ===========================================================================
export function buildVending3D(ctx, parent) {
  const g = new THREE.Group();
  g.name = 'vending3d';
  parent.add(g);

  // ------------------------------ 材质 ------------------------------
  const M = {
    white: std(0xecefee, { roughness: 0.34, metalness: 0.05, envMapIntensity: 0.8 }),
    whiteFront: std(0xf2f3f0, { roughness: 0.36, metalness: 0.04, envMapIntensity: 0.75 }),
    graphite: std(0x2a3138, { roughness: 0.42, metalness: 0.45, envMapIntensity: 0.9 }),
    cyan: std(0x1f9fbd, { roughness: 0.28, metalness: 0.28, envMapIntensity: 1.05 }),
    cyanLight: std(0x9adcea, { roughness: 0.42, metalness: 0.1, envMapIntensity: 0.6 }),
    // 头牌外壳：哑光深青塑料（低 env、较高粗糙度，避免斜视角下环境反射在壳面炸出白斑）
    deepBlue: std(0x0b5876, { roughness: 0.5, metalness: 0.12, envMapIntensity: 0.5 }),
    frame: std(0x5d6973, { roughness: 0.28, metalness: 0.78, envMapIntensity: 1.4 }),
    steel: std(0xb9c5cd, { roughness: 0.27, metalness: 0.82, envMapIntensity: 1.35 }),
    darkSteel: std(0x2c353d, { roughness: 0.3, metalness: 0.7, envMapIntensity: 1.15 }),
    wallL: std(0xc6d8e0, { roughness: 0.55, metalness: 0.04, envMapIntensity: 0.5, emissive: 0x3c5f6e, emissiveIntensity: 0.6 }),
    wallR: std(0xc6d8e0, { roughness: 0.55, metalness: 0.04, envMapIntensity: 0.5, emissive: 0x3c5f6e, emissiveIntensity: 0.6 }),
    ceil: std(0xb6ccd6, { roughness: 0.6, metalness: 0.04, envMapIntensity: 0.4, emissive: 0x2c4b58, emissiveIntensity: 0.65 }),
    floor: std(0x8ea3ae, { roughness: 0.55, metalness: 0.1, envMapIntensity: 0.5, emissive: 0x1f3844, emissiveIntensity: 0.6 }),
    shelf: std(0xd6e0e6, { roughness: 0.3, metalness: 0.6, envMapIntensity: 1.3 }),
  };

  // ------------------------------ 底座 / 机身 ------------------------------
  // 底座（深石墨，带圆角）
  put(g, rboxGeo(0.60, 0.0785, 0.92, 0.012, 2), M.graphite, 2.56, YS + 0.03925, zC, { name: 'vend-base' });
  // 主箱体后半（x 2.26..2.80）
  put(g, rboxGeo(0.54, 1.80, 0.96, 0.018, 2), M.white, 2.53, 1.10, zC, { name: 'vend-body' });
  // 前下方面板（x 2.78..2.88, y 0.20..1.072）
  put(g, rboxGeo(0.10, 0.872, 0.96, 0.016, 2), M.whiteFront, 2.83, 0.636, zC);
  // 展示窗上沿（y 1.972..2.00）
  put(g, rboxGeo(0.10, 0.028, 0.96, 0.008, 1), M.white, 2.83, 1.986, zC);
  // 左右立柱（z 两边各 0.055）
  put(g, rboxGeo(0.10, 0.90, 0.055, 0.008, 1), M.white, 2.83, OC, ZL - 0.0275);
  put(g, rboxGeo(0.10, 0.90, 0.055, 0.008, 1), M.white, 2.83, OC, ZR + 0.0275);

  // 蓝色腰带（包住机身，略突出）
  put(g, rboxGeo(0.68, 0.06, 1.00, 0.014, 2), M.cyan, 2.595, 2.03, zC, { name: 'vend-blueband' });
  // 头牌外壳
  put(g, rboxGeo(0.48, 0.32, 0.88, 0.02, 2), M.deepBlue, 2.64, 2.22, zC, { name: 'vend-headerbox' });
  // 头牌面（自发光灯箱）
  put(g, new THREE.PlaneGeometry(0.84, 0.285), bas({ map: headerTex(), toneMapped: false }), 2.8815, 2.22, zC, { ry: PI / 2, name: 'vend-header' });
  // 顶部青色细条 + 白色顶盖
  put(g, rboxGeo(0.50, 0.02, 0.90, 0.008, 1), M.cyanLight, 2.645, 2.386, zC);
  put(g, rboxGeo(0.52, 0.03, 0.94, 0.012, 2), M.white, 2.645, 2.405, zC, { name: 'vend-topcap' });

  // ------------------------------ 展示柜：背板 / 内壁 / 层板 ------------------------------
  // 背板（自发光浅青白）
  // 背板是 toneMapped:false 的灯箱面；线性亮度压到 ~0.55，避免抢过商品和触发 bloom 泛白
  const backMat = bas({ map: backPanelTex(), toneMapped: false, color: hdr(0.52, 0.58, 0.62) });
  put(g, new THREE.PlaneGeometry(0.86, 0.912), backMat, BACK_X, OC, zC, { ry: PI / 2, name: 'vend-backpanel' });

  // 内壁（左 / 右）
  put(g, new THREE.BoxGeometry(0.114, OH, 0.008), M.wallL, 2.856, OC, ZL + 0.002);
  put(g, new THREE.BoxGeometry(0.114, OH, 0.008), M.wallR, 2.856, OC, ZR - 0.002);
  // 内顶 / 内底
  put(g, new THREE.BoxGeometry(0.114, 0.008, SW - 0.010), M.ceil, 2.856, OY1 - 0.002, zC);
  put(g, new THREE.BoxGeometry(0.114, 0.008, SW - 0.010), M.floor, 2.856, OY0 + 0.002, zC);

  // 三层货架板 + 前沿挡条
  for (const r of ROW) {
    put(g, new THREE.BoxGeometry(0.086, 0.012, SW), M.shelf, 2.841, r.S - 0.006, zC);
  }
  // 层板前端不锈钢挡条（防止罐子滑落）
  for (const r of ROW) {
    put(g, new THREE.BoxGeometry(0.004, 0.013, SW), M.frame, 2.884, r.S + 0.0025, zC);
  }

  // 价格条（每层一条 canvas 贴图）
  const stripMats = [];
  for (const r of ROW) {
    const items = r === ROW[0] ? COLD_CANS : r === ROW[1] ? COLD_BOTTLES : HOT_CANS;
    const t = stripTex(items, r.cold, r.kind);
    const sm = std(0xffffff, { map: t, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.24 });
    stripMats.push(sm);
    put(g, new THREE.PlaneGeometry(SW, 0.058), sm, STRIP_X, r.S - 0.041, zC, { ry: PI / 2, name: 'vend-strip' });
  }

  // 底部商品格栅（价格条下方到柜底）
  put(g, new THREE.PlaneGeometry(SW, 0.102), bas({ map: ventTex(1024, 122, true), toneMapped: false, color: 0xaab4bc }), STRIP_X, 1.128, zC, { ry: PI / 2 });

  // 展示柜边框（圆角矩形环）
  {
    const shape = new THREE.Shape();
    rrectShape(shape, -0.45, -0.475, 0.90, 0.95, 0.03);
    const hole = new THREE.Path();
    rrectShape(hole, -0.425, -0.45, 0.85, 0.90, 0.012);
    shape.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0022, bevelSegments: 1, curveSegments: 6, steps: 1 });
    put(g, fg, M.frame, 2.884, OC, zC, { ry: PI / 2, name: 'vend-frame' });
  }

  // 透明玻璃 + 反光 sheen
  // 注意：three 的透明玻璃高光不随 opacity 衰减，envMapIntensity 必须压得很低（0.35），
  // 否则整面玻璃会把环境反光铺在商品上，像蒙了一层白雾；反射高光主要交给 clearcoat + 外侧点光。
  const glassMat = phys({
    color: 0xcfeaff, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.08,
    clearcoat: 0.8, clearcoatRoughness: 0.02, ior: 1.5, reflectivity: 0.65,
    envMapIntensity: 0.35, side: THREE.FrontSide, depthWrite: false,
  });
  const glass = put(g, new THREE.PlaneGeometry(0.85, 0.90), glassMat, GLASS_X, OC, zC, { ry: PI / 2, name: 'vend-glass', renderOrder: 20 });
  const sheenMat = bas({ map: sheenTex(), transparent: true, opacity: 0.38, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const sheen = put(g, new THREE.PlaneGeometry(0.85, 0.90), sheenMat, GLASS_X + 0.004, OC, zC, { ry: PI / 2, name: 'vend-sheen', renderOrder: 21 });

  // ------------------------------ 展示柜照明 ------------------------------
  // 顶部 LED 灯条
  put(g, new THREE.BoxGeometry(0.008, 0.010, 0.80), bas({ color: rx(1.1, 1.28, 1.45), toneMapped: false }), 2.888, 1.953, zC);
  // 背板两侧竖向 LED 灯条
  put(g, new THREE.BoxGeometry(0.006, 0.80, 0.008), bas({ color: rx(0.62, 0.82, 0.96), toneMapped: false }), 2.805, 1.53, ZL + 0.014);
  put(g, new THREE.BoxGeometry(0.006, 0.80, 0.008), bas({ color: rx(0.62, 0.82, 0.96), toneMapped: false }), 2.805, 1.53, ZR - 0.014);

  // 外部点光（保留原场景氛围灯位；灯离机头只有 ~0.2–0.4m，2.2 会把柜内商品打爆，
  // 降到 0.06 candela：机身/边框仍被照亮，但 3D 商品保留色彩与对比）
  const outerLight = new THREE.PointLight(0xd2e9ff, 0.06, 2.7, 2);
  outerLight.position.set(3.06, 1.62, -1.62);
  outerLight.name = 'vend-outerlight';
  g.add(outerLight);
  // 展示柜内唯一一盏小点光（冷白）
  const innerLight = new THREE.PointLight(0xdff4ff, 0.012, 1.15, 2);
  innerLight.position.set(2.862, 1.90, zC);
  innerLight.name = 'vend-innerlight';
  g.add(innerLight);

  // ------------------------------ 按钮 / LED 指示 ------------------------------
  const cols = []; // { z, y, S, cold }
  ROW.forEach((r, ri) => {
    for (let i = 0; i < r.n; i++) cols.push({ z: colZ(r.n, i), S: r.S, cold: r.cold, ri, i });
  });

  // 按钮（实例化）
  {
    const bg = new THREE.CylinderGeometry(0.0057, 0.0062, 0.0036, 10, 1, false);
    bg.rotateZ(-PI / 2);
    const bm = std(0xe9eff3, { roughness: 0.3, metalness: 0.18, emissive: 0x2a3944, emissiveIntensity: 0.55, envMapIntensity: 1.0 });
    const inst = new THREE.InstancedMesh(bg, bm, cols.length);
    inst.name = 'vend-buttons';
    const mtx = new THREE.Matrix4();
    cols.forEach((c, k) => { mtx.makeTranslation(2.8908, c.S - 0.029, c.z - 0.024); inst.setMatrixAt(k, mtx); });
    inst.instanceMatrix.needsUpdate = true;
    g.add(inst);
  }
  // LED 指示灯（冷青 17 / 热橙 9，实例化）
  {
    const lg = new THREE.CircleGeometry(0.0026, 10);
    const mkLed = (cold) => bas({ color: cold ? rx(0.12, 0.62, 1.05) : rx(1.25, 0.38, 0.06), toneMapped: false });
    const coldCols = cols.filter((c) => c.cold), hotCols = cols.filter((c) => !c.cold);
    for (const [arr, cold, nm] of [[coldCols, true, 'vend-led-cold'], [hotCols, false, 'vend-led-hot']]) {
      const inst = new THREE.InstancedMesh(lg, mkLed(cold), arr.length);
      inst.name = nm;
      const mtx = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2, 0));
      const one = new THREE.Vector3(1, 1, 1);
      arr.forEach((c, k) => { mtx.compose(new THREE.Vector3(2.8893, c.S - 0.023, c.z - 0.038), q, one); inst.setMatrixAt(k, mtx); });
      inst.instanceMatrix.needsUpdate = true;
      g.add(inst);
    }
  }

  // ------------------------------ 3D 商品：罐 ------------------------------
  const canDefs = [];
  for (let i = 0; i < 9; i++) canDefs.push({ z: colZ(9, i), S: ROW[0].S, def: COLD_CANS[i], hot: false });
  for (let i = 0; i < 9; i++) canDefs.push({ z: colZ(9, i), S: ROW[2].S, def: HOT_CANS[i], hot: true });

  let canLabelMatCache = null;
  {
    const canMetal = std(0xc6ced5, { roughness: 0.3, metalness: 0.9, envMapIntensity: 1.55 });
    const canRim = std(0xe6ebee, { roughness: 0.22, metalness: 0.95, envMapIntensity: 1.8 });
    const canLid = std(0xffffff, { map: canTopTex(), roughness: 0.32, metalness: 0.75, envMapIntensity: 1.5 });
    const canTab = std(0xdde3e6, { roughness: 0.25, metalness: 0.9, envMapIntensity: 1.7 });
    const bodyGeo = new THREE.CylinderGeometry(0.0262, 0.0262, 0.100, 20, 1, false);
    const rimGeo = new THREE.CylinderGeometry(0.0269, 0.0269, 0.0048, 20, 1, true);
    const lidGeo = new THREE.CircleGeometry(0.0240, 20); lidGeo.rotateX(-PI / 2);
    const tabGeo = new THREE.BoxGeometry(0.011, 0.0017, 0.0050);
    const labelGeo = new THREE.CylinderGeometry(0.0267, 0.0267, 0.078, 20, 1, true);

    const iBody = new THREE.InstancedMesh(bodyGeo, canMetal, canDefs.length);
    const iRim = new THREE.InstancedMesh(rimGeo, canRim, canDefs.length * 2);
    const iLid = new THREE.InstancedMesh(lidGeo, canLid, canDefs.length);
    const iTab = new THREE.InstancedMesh(tabGeo, canTab, canDefs.length);
    iBody.name = 'vend-can-bodies'; iRim.name = 'vend-can-rims'; iLid.name = 'vend-can-lids'; iTab.name = 'vend-can-tabs';

    const mtx = new THREE.Matrix4();
    canDefs.forEach((c, k) => {
      const by = c.S, z = c.z;
      mtx.makeTranslation(PROD_X, by + 0.050, z); iBody.setMatrixAt(k, mtx);
      mtx.makeTranslation(PROD_X, by + 0.0980, z); iRim.setMatrixAt(k * 2, mtx);
      mtx.makeTranslation(PROD_X, by + 0.0040, z); iRim.setMatrixAt(k * 2 + 1, mtx);
      mtx.makeTranslation(PROD_X, by + 0.1002, z); iLid.setMatrixAt(k, mtx);
      mtx.makeTranslation(PROD_X + 0.0068, by + 0.1012, z); iTab.setMatrixAt(k, mtx);
      // 罐身标签（独立 mesh，独立贴图）
      const t = canLabelTex(c.def);
      const lm = std(0xffffff, { map: t, roughness: 0.3, metalness: 0.2, envMapIntensity: 1.05, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.09 });
      canLabelMatCache = lm;
      const lab = new THREE.Mesh(labelGeo, lm);
      lab.position.set(PROD_X, by + 0.052, z);
      lab.rotation.y = 0.14;
      lab.name = 'vend-can-label';
      g.add(lab);
    });
    iBody.instanceMatrix.needsUpdate = true;
    iRim.instanceMatrix.needsUpdate = true;
    iLid.instanceMatrix.needsUpdate = true;
    iTab.instanceMatrix.needsUpdate = true;
    g.add(iBody, iRim, iLid, iTab);
  }

  // ------------------------------ 3D 商品：PET 瓶 ------------------------------
  {
    const profile = [
      [0.0, 0.010], [0.011, 0.0082], [0.019, 0.0032], [0.0252, 0.0], [0.0272, 0.0038],
      [0.0290, 0.013], [0.0292, 0.030], [0.0292, 0.100], [0.0287, 0.108],
      [0.0255, 0.118], [0.0220, 0.126], [0.0175, 0.134], [0.0136, 0.140], [0.0127, 0.146], [0.0127, 0.152],
    ].map((p) => new THREE.Vector2(p[0], p[1]));
    const bottleGeo = new THREE.LatheGeometry(profile, 16);
    const capGeo = new THREE.CylinderGeometry(0.0150, 0.0156, 0.0165, 12, 1, false);
    const labelGeo = new THREE.CylinderGeometry(0.0298, 0.0298, 0.068, 18, 1, true);

    const capMat = std(0xffffff, { roughness: 0.36, metalness: 0.06, envMapIntensity: 1.05 });
    const caps = new THREE.InstancedMesh(capGeo, capMat, COLD_BOTTLES.length);
    caps.name = 'vend-caps';
    const mtx = new THREE.Matrix4();
    const tmpCol = new THREE.Color();

    COLD_BOTTLES.forEach((d, i) => {
      const z = colZ(8, i), by = ROW[1].S;
      // 透明 PET 瓶身
      // FrontSide + 低 opacity（≈0.18–0.32）：整圈透明瓶身若 DoubleSide 会前后两层叠加成磨砂白
      const pet = phys({
        color: d.tint, roughness: 0.06, metalness: 0.0, transparent: true, opacity: d.opacity * 0.55,
        clearcoat: 1.0, clearcoatRoughness: 0.03, ior: 1.46, reflectivity: 0.5,
        envMapIntensity: 2.2, side: THREE.FrontSide, depthWrite: false,
      });
      const bm = new THREE.Mesh(bottleGeo, pet);
      bm.position.set(PROD_X, by, z);
      bm.name = 'vend-bottle-body';
      g.add(bm);
      // 环绕标签
      const t = bottleLabelTex(d);
      const lm = std(0xffffff, { map: t, roughness: 0.32, metalness: 0.05, envMapIntensity: 1.0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.10 });
      const lab = new THREE.Mesh(labelGeo, lm);
      lab.position.set(PROD_X, by + 0.066, z);
      lab.rotation.y = 0.14;
      lab.name = 'vend-bottle-label';
      g.add(lab);
      // 瓶盖
      mtx.makeTranslation(PROD_X, by + 0.1465, z);
      caps.setMatrixAt(i, mtx);
      caps.setColorAt(i, tmpCol.setHex(d.cap));
    });
    caps.instanceMatrix.needsUpdate = true;
    if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
    g.add(caps);
  }

  // ------------------------------ 前脸：品牌条 / 投币面板 / 取出口 / 散热栅 ------------------------------
  // 品牌条（透明底贴图）
  put(g, new THREE.PlaneGeometry(0.60, 0.0844), std(0xffffff, { map: brandStripTex(), transparent: true, roughness: 0.36, metalness: 0.05, envMapIntensity: 0.7, emissive: 0x1a2c30, emissiveIntensity: 0.5 }), 2.8815, 0.995, zC, { ry: PI / 2, name: 'vend-brandstrip' });

  // 投币/纸币/IC 面板（金属外壳 + 贴图面）
  put(g, rboxGeo(0.020, 0.37, 0.155, 0.008, 2), M.darkSteel, 2.8895, 0.755, -1.38, { name: 'vend-coinbox' });
  const coinT = coinTex();
  put(g, new THREE.PlaneGeometry(0.135, 0.3375), std(0xffffff, { map: coinT, roughness: 0.36, metalness: 0.35, envMapIntensity: 1.0, emissive: 0xffffff, emissiveMap: coinT, emissiveIntensity: 0.24 }), 2.9002, 0.755, -1.38, { ry: PI / 2, name: 'vend-coinface' });

  // 取出口：内腔贴图 + 金属框
  put(g, new THREE.PlaneGeometry(0.45, 0.235), bas({ map: pickupTex(), toneMapped: true }), 2.8825, 0.425, -1.78, { ry: PI / 2, name: 'vend-pickup' });
  {
    const s = new THREE.Shape();
    rrectShape(s, -0.24, -0.135, 0.48, 0.27, 0.024);
    const h = new THREE.Path();
    rrectShape(h, -0.215, -0.11, 0.43, 0.22, 0.016);
    s.holes.push(h);
    const eg = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 5, steps: 1 });
    put(g, eg, M.steel, 2.884, 0.425, -1.78, { ry: PI / 2, name: 'vend-pickup-bezel' });
  }
  put(g, new THREE.PlaneGeometry(0.22, 0.044), bas({ map: pickupLabelTex(), transparent: true, depthWrite: false, toneMapped: false }), 2.8815, 0.598, -1.78, { ry: PI / 2, name: 'vend-pickup-label', renderOrder: 2 });

  // 前下方散热栅
  put(g, new THREE.PlaneGeometry(0.56, 0.064), std(0xffffff, { map: ventTex(768, 86, false), roughness: 0.45, metalness: 0.5, envMapIntensity: 0.9 }), 2.8815, 0.247, -1.78, { ry: PI / 2, name: 'vend-frontvent' });

  // ------------------------------ 侧面：海报 / 散热栅 ------------------------------
  const posterT = sidePosterTex();
  put(g, new THREE.PlaneGeometry(0.52, 0.655), std(0xffffff, { map: posterT, roughness: 0.42, metalness: 0.04, envMapIntensity: 0.6, emissive: 0xffffff, emissiveMap: posterT, emissiveIntensity: 0.16 }), 2.55, 1.06, -1.2365, { name: 'vend-sideposter' });
  put(g, new THREE.PlaneGeometry(0.30, 0.075), std(0xffffff, { map: ventTex(512, 128, false), roughness: 0.45, metalness: 0.5, envMapIntensity: 0.9 }), 2.44, 0.275, -1.2365, { name: 'vend-sidevent' });

  // 投影脚底柔影
  const blob = addBlobShadow(g, 2.58, YS + 0.0018, zC, 1.05, 1.35, 0.5);
  if (blob && blob.material) blob.material.userData.fixed = true;

  // ------------------------------ 统计 / 调试引用 ------------------------------
  let meshes = 0, tris = 0, instanced = 0, lights = 0;
  g.traverse((o) => {
    if (o.isLight) lights++;
    if (!o.isMesh) return;
    meshes++;
    const geo = o.geometry;
    if (!geo) return;
    let t = geo.index ? geo.index.count / 3 : (geo.attributes.position ? geo.attributes.position.count / 3 : 0);
    if (o.isInstancedMesh) { instanced++; t *= o.count; }
    tris += t;
  });
  ctx.stats = ctx.stats || {};
  ctx.stats.vending3d = { meshes, tris: Math.round(tris), instancedMeshes: instanced, lights };
  ctx.refs = ctx.refs || {};
  ctx.refs.vending3d = {
    group: g, innerLight, outerLight, glassMat, sheenMat, backMat, stripMats, M,
    setOuter: (v) => { outerLight.intensity = v; },
    setInner: (v) => { innerLight.intensity = v; },
    setGlass: (o) => { Object.assign(glassMat, o); glassMat.needsUpdate = true; },
  };

  return g;
}
