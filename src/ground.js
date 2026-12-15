// 雨夜便利店街角 —— 底座、路面、人行道、停车位、斑马线、排水沟、井盖、铭牌
import * as THREE from 'three';
import { L, C } from './layout.js';
import {
  toon, basic, addBox, addPlane, addCyl, addGlow, addLightPool, addBlobShadow,
  canvasTex, drawText, roundRect, JP, EN, JP_BRUSH, GRAD_SOFT, mulberry32,
} from './core.js';

// ---------- 可平铺噪声（拿来做沥青/水泥/地砖） ----------
function hash2(x, y, seed) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, period, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const wx0 = ((x0 % period) + period) % period, wy0 = ((y0 % period) + period) % period;
  const wx1 = (wx0 + 1) % period, wy1 = (wy0 + 1) % period;
  const a = hash2(wx0, wy0, seed), b = hash2(wx1, wy0, seed);
  const c = hash2(wx0, wy1, seed), d = hash2(wx1, wy1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y, period, octaves, seed) {
  let amp = 0.5, sum = 0, norm = 0, p = period;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * p, y * p, p, seed + o * 31);
    norm += amp; amp *= 0.52; p *= 2;
  }
  return sum / norm;
}

// ---------- 贴图 ----------
function asphaltTexture(seed = 7, tone = 'road') {
  return canvasTex(512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    const d = img.data;
    const rnd = mulberry32(seed);
    const base = tone === 'parking' ? [46, 51, 66] : [40, 47, 65];
    const warm = tone === 'parking' ? [58, 58, 66] : [46, 54, 74];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w, v = y / h;
        const n1 = fbm(u, v, 4, 4, seed);
        const n2 = fbm(u, v, 16, 3, seed + 99);
        const n3 = fbm(u, v, 3, 3, seed + 55);
        const wet = Math.max(0, n3 - 0.52) * 2.4;
        let r = base[0] + (n1 - 0.5) * 22 + (n2 - 0.5) * 16 + wet * 14;
        let gg = base[1] + (n1 - 0.5) * 22 + (n2 - 0.5) * 16 + wet * 16;
        let b = base[2] + (n1 - 0.5) * 24 + (n2 - 0.5) * 18 + wet * 22;
        if (tone === 'parking') { r += wet * 6; gg += wet * 5; }
        const sp = rnd();
        if (sp > 0.985) { r += 26; gg += 28; b += 32; }
        else if (sp < 0.02) { r -= 12; gg -= 12; b -= 10; }
        // 细碎颗粒
        const gr = hash2(x, y, seed + 3) - 0.5;
        r += gr * 10; gg += gr * 10; b += gr * 11;
        const i = (y * w + x) * 4;
        d[i] = Math.max(0, Math.min(255, r));
        d[i + 1] = Math.max(0, Math.min(255, gg));
        d[i + 2] = Math.max(0, Math.min(255, b));
        d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // 几条细裂缝 / 修补痕
    const r2 = mulberry32(seed + 123);
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      g.strokeStyle = `rgba(14,17,26,${0.32 + r2() * 0.2})`;
      g.lineWidth = 1 + r2() * 1.2;
      let x = r2() * w, y = r2() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 8; s++) {
        x += (r2() - 0.5) * 46; y += 14 + r2() * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // 潮湿水渍高光
    for (let k = 0; k < 8; k++) {
      const cx = r2() * w, cy = r2() * h, rr = 40 + r2() * 90;
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grd.addColorStop(0, 'rgba(120,145,190,0.10)');
      grd.addColorStop(1, 'rgba(120,145,190,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(cx, cy, rr, rr * 0.55, r2() * 3, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [1, 1] });
}

function sidewalkTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    const rnd = mulberry32(42);
    // 2x2 块砖，每块 256
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        const x0 = tx * 256, y0 = ty * 256;
        const tint = 6 + rnd() * 10;
        g.fillStyle = `rgb(${112 + tint}, ${120 + tint}, ${140 + tint})`;
        g.fillRect(x0, y0, 256, 256);
        // 每块内部颗粒
        for (let k = 0; k < 900; k++) {
          const px = x0 + rnd() * 256, py = y0 + rnd() * 256;
          const a = 0.03 + rnd() * 0.07;
          g.fillStyle = rnd() > 0.5 ? `rgba(210,220,240,${a})` : `rgba(20,24,36,${a})`;
          g.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 2);
        }
        // 板内水渍
        const cx = x0 + 60 + rnd() * 140, cy = y0 + 60 + rnd() * 140;
        const grd = g.createRadialGradient(cx, cy, 0, cx, cy, 110);
        grd.addColorStop(0, 'rgba(40,52,78,0.20)');
        grd.addColorStop(1, 'rgba(40,52,78,0)');
        g.fillStyle = grd;
        g.fillRect(x0, y0, 256, 256);
        // 高光边
        g.fillStyle = 'rgba(220,230,250,0.10)';
        g.fillRect(x0 + 4, y0 + 4, 248, 3);
        g.fillStyle = 'rgba(12,15,24,0.20)';
        g.fillRect(x0 + 4, y0 + 246, 248, 5);
      }
    }
    // 砖缝
    g.strokeStyle = 'rgba(24,29,42,0.92)';
    g.lineWidth = 7;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(256, 0); g.lineTo(256, h); g.moveTo(0, 256); g.lineTo(w, 256); g.stroke();
    // 细缝高光
    g.strokeStyle = 'rgba(190,205,235,0.16)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(259, 0); g.lineTo(259, h); g.moveTo(0, 259); g.lineTo(w, 259); g.stroke();
    // 污渍
    for (let k = 0; k < 5; k++) {
      const cx = rnd() * w, cy = rnd() * h, rr = 20 + rnd() * 50;
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grd.addColorStop(0, 'rgba(20,24,34,0.22)');
      grd.addColorStop(1, 'rgba(20,24,34,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(cx, cy, rr, rr * 0.7, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [1, 1] });
}

function concreteTexture(seed = 11) {
  return canvasTex(512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w, v = y / h;
        const n1 = fbm(u, v, 4, 4, seed);
        const n2 = fbm(u, v, 20, 2, seed + 9);
        const base = 62 + (n1 - 0.5) * 28 + (n2 - 0.5) * 14;
        const r = base + 6, gg = base + 8, b = base + 16;
        const i = (y * w + x) * 4;
        d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const rnd = mulberry32(seed + 4);
    // 伸缩缝
    g.strokeStyle = 'rgba(20,24,34,0.7)';
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
    g.beginPath(); g.moveTo(256, 0); g.lineTo(256, h); g.moveTo(0, 256); g.lineTo(w, 256); g.stroke();
    g.strokeStyle = 'rgba(170,185,215,0.12)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(259, 0); g.lineTo(259, h); g.moveTo(0, 259); g.lineTo(w, 259); g.stroke();
    // 裂痕与水渍
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = 'rgba(16,20,28,0.45)';
      g.lineWidth = 1.4;
      let x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    for (let k = 0; k < 6; k++) {
      const cx = rnd() * w, cy = rnd() * h, rr = 30 + rnd() * 70;
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grd.addColorStop(0, 'rgba(24,32,48,0.30)');
      grd.addColorStop(1, 'rgba(24,32,48,0)');
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(cx, cy, rr, rr * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [1, 1] });
}

function tactileTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#c9a23a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,60,16,0.55)';
    g.lineWidth = 4;
    g.strokeRect(0, 0, w, h);
    // 5x5 圆点
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 5; i++) {
        const cx = 16 + i * 24, cy = 16 + j * 24;
        g.fillStyle = 'rgba(70,52,12,0.75)';
        g.beginPath(); g.arc(cx + 1.5, cy + 2, 7.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#e6c15a';
        g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,240,190,0.55)';
        g.beginPath(); g.arc(cx - 2, cy - 2.4, 2.8, 0, Math.PI * 2); g.fill();
      }
    }
  }, { repeat: [1, 1] });
}

function grateTexture() {
  return canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#171c27';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3b4357';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    for (let i = 0; i < 8; i++) {
      const x = 12 + i * 14;
      g.fillStyle = '#070a11';
      g.fillRect(x, 9, 7, h - 18);
      g.fillStyle = 'rgba(150,170,205,0.22)';
      g.fillRect(x + 7, 9, 2, h - 18);
    }
    g.fillStyle = 'rgba(140,160,195,0.25)';
    g.fillRect(6, 6, w - 12, 2);
  });
}

function manholeTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#232936';
    g.beginPath(); g.arc(cx, cy, 124, 0, Math.PI * 2); g.fill();
    // 外圈
    g.strokeStyle = '#3f485e'; g.lineWidth = 10;
    g.beginPath(); g.arc(cx, cy, 116, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#10141d'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, 105, 0, Math.PI * 2); g.stroke();
    // 内圈花纹
    g.save(); g.translate(cx, cy);
    for (let r = 0; r < 3; r++) {
      g.strokeStyle = r % 2 ? '#3a4357' : '#4a546c';
      g.lineWidth = 5;
      g.beginPath(); g.arc(0, 0, 88 - r * 26, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.strokeStyle = '#333c4f'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); g.lineTo(Math.cos(a) * 86, Math.sin(a) * 86); g.stroke();
    }
    // 中央小方块纹
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      if (i === 0 && j === 0) continue;
      if (Math.abs(i) + Math.abs(j) > 3) continue;
      g.fillStyle = (i + j) % 2 ? '#444e64' : '#2c3445';
      g.fillRect(i * 11 - 4, j * 11 - 4, 8, 8);
    }
    g.restore();
    // 中央文字
    drawText(g, '雨宿町', cx, cy - 2, { size: 21, weight: 800, color: '#98a3ba', font: JP, spacing: 2 });
    drawText(g, '下水道', cx, cy + 22, { size: 13, weight: 700, color: '#7e89a0', font: JP, spacing: 4 });
    // 高光弧
    g.strokeStyle = 'rgba(170,190,225,0.25)'; g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, 110, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
  }, { clamp: true });
}

function plaqueTexture() {
  return canvasTex(1400, 180, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#131a29');
    grd.addColorStop(0.5, '#0e1420');
    grd.addColorStop(1, '#0a0f18');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // 黄铜边
    g.strokeStyle = '#c9a35c'; g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = 'rgba(201,163,92,0.45)'; g.lineWidth = 1.5;
    g.strokeRect(18, 18, w - 36, h - 36);
    // 左侧小标志：水滴 + 屋檐
    g.save(); g.translate(86, h / 2);
    g.fillStyle = '#f0e7cf';
    g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0f6a64';
    g.beginPath(); g.moveTo(0, -19); g.bezierCurveTo(13, -4, 15, 5, 0, 15); g.bezierCurveTo(-15, 5, -13, -4, 0, -19); g.fill();
    g.fillStyle = '#f08a3c';
    g.beginPath(); g.arc(0, 14, 6, 0, Math.PI * 2); g.fill();
    g.restore();
    // 主标题
    drawText(g, '雨夜の街角', 360, h / 2 - 8, { size: 66, weight: 700, color: '#e9d29c', font: JP_BRUSH, align: 'left', spacing: 8 });
    drawText(g, 'AMAYADORI MART', 780, h / 2 - 30, { size: 30, weight: 700, color: '#d9bf88', font: EN, align: 'left', spacing: 7 });
    drawText(g, 'RAINY NIGHT CORNER  ·  DIORAMA  1:64', 782, h / 2 + 6, { size: 17, weight: 600, color: '#8f9bb4', font: EN, align: 'left', spacing: 4 });
    drawText(g, 'No. 03', 1230, h / 2 - 12, { size: 30, weight: 700, color: '#c9a35c', font: EN, align: 'left', spacing: 2 });
    drawText(g, '雨宿町三丁目', 1232, h / 2 + 24, { size: 16, weight: 600, color: '#7e8aa3', font: JP, align: 'left', spacing: 3 });
  }, { clamp: true });
}

// ---------- 构建 ----------
export function buildGround(ctx) {
  const g = new THREE.Group();
  g.name = 'ground';
  ctx.root.add(g);
  ctx.refs.ground = g;

  // ---------------- 底座 ----------------
  const brass = toon(0xc9a35c, { emissive: 0x6b4d1e, emissiveIntensity: 0.35 });
  addBox(g, 12.66, 0.1, 12.66, toon(0x080b12), 0, -0.68, 0, { outline: { color: 0x030408 }, threshold: 40 });
  addBox(g, 12.2, 0.5, 12.2, toon(0x161b29), 0, -0.37, 0, { outline: { color: 0x07090f }, threshold: 40 });
  addBox(g, 12.0, 0.1, 12.0, toon(0x1b2132), 0, -0.055, 0, { outline: { color: 0x07090f }, threshold: 40 });
  // 黄铜细线（上下两道）
  for (const yy of [-0.135, -0.605]) {
    addBox(g, 12.22, 0.022, 0.024, brass, 0, yy, 6.1, { outline: false });
    addBox(g, 12.22, 0.022, 0.024, brass, 0, yy, -6.1, { outline: false });
    addBox(g, 0.024, 0.022, 12.22, brass, 6.1, yy, 0, { outline: false });
    addBox(g, 0.024, 0.022, 12.22, brass, -6.1, yy, 0, { outline: false });
  }
  // 正面铭牌
  addPlane(g, 2.7, 0.35, basic(0xffffff, { map: plaqueTexture() }), 0, -0.36, 6.104, { renderOrder: 2 });
  // 铭牌小铆钉
  for (const sx of [-1.28, 1.28]) addCyl(g, 0.016, 0.012, brass, sx, -0.36, 6.11, { rx: Math.PI / 2, seg: 8 });

  // ---------------- 材质与贴图 ----------------
  const roadTex = asphaltTexture(7, 'road');
  roadTex.repeat.set(7, 7);
  const parkTex = asphaltTexture(21, 'parking');
  parkTex.repeat.set(2.4, 2.4);
  const walkTex = sidewalkTexture();
  walkTex.repeat.set(6.5 / 0.82, 3.0 / 0.82);
  const walkTexR = sidewalkTexture();
  walkTexR.repeat.set(1.4 / 0.82, 6.4 / 0.82);
  const concTex = concreteTexture(11);
  concTex.repeat.set(2.6, 1.5);
  const concTexA = concreteTexture(13);
  concTexA.repeat.set(2.0, 2.0);
  const concTexB = concreteTexture(17);
  concTexB.repeat.set(2.0, 1.2);
  const tactTex = tactileTexture();
  const tactTexF = tactileTexture(); tactTexF.repeat.set(9, 1);
  const tactTexR = tactileTexture(); tactTexR.repeat.set(1, 16);

  const roadMat = toon(0xffffff, { map: roadTex });
  const walkMat = toon(0xffffff, { map: walkTex });
  const walkMatR = toon(0xffffff, { map: walkTexR });
  const concMat = toon(0xffffff, { map: concTex });
  const concMatA = toon(0xffffff, { map: concTexA });
  const concMatB = toon(0xffffff, { map: concTexB });
  const tactMat = toon(0xd8cdb4, { map: tactTexF });
  const tactMatR = toon(0xd8cdb4, { map: tactTexR });
  const tactBlockMat = toon(0xffffff, { map: tactileTexture(), emissive: 0x33260a, emissiveIntensity: 0.3 });

  // ---------------- 沥青路面（整块打底） ----------------
  addPlane(g, 12, 12, roadMat, 0, 0.006, 0, { flat: true, renderOrder: 0 });

  // ---------------- 人行道 ----------------
  // 前侧人行道：x -2.9..3.6, z 0.4..3.4
  addBox(g, 6.5, 0.12, 3.0, toon(0x7b8294), 0.35, 0.06, 1.9, { outline: { color: 0x2a3040, threshold: 40, soft: true } });
  addPlane(g, 6.5, 3.0, walkMat, 0.35, 0.1215, 1.9, { flat: true });
  // 右侧人行道：x 2.2..3.6, z -6..0.4
  addBox(g, 1.4, 0.12, 6.4, toon(0x7b8294), 2.9, 0.06, -2.8, { outline: { color: 0x2a3040, threshold: 40, soft: true } });
  addPlane(g, 1.4, 6.4, walkMatR, 2.9, 0.1215, -2.8, { flat: true });

  // 路缘石
  const curbMat = toon(0xa7aec0);
  addBox(g, 6.54, 0.145, 0.16, curbMat, 0.35, 0.0725, 3.36, { outline: { color: 0x333a4c, threshold: 40 } });
  addBox(g, 0.16, 0.145, 9.3, curbMat, 3.52, 0.0725, -1.35, { outline: { color: 0x333a4c, threshold: 40 } });
  // 路缘石分缝
  for (let i = 0; i < 9; i++) {
    const x = -2.86 + i * 0.76;
    if (x > 3.4) break;
    addBox(g, 0.02, 0.13, 0.165, toon(0x737b8e), x, 0.074, 3.36, { outline: false });
  }
  for (let i = 0; i < 12; i++) {
    const z = 3.1 - i * 0.76;
    addBox(g, 0.165, 0.13, 0.02, toon(0x737b8e), 3.52, 0.074, z, { outline: false });
  }

  // 盲道（点状砖）
  addPlane(g, 2.9, 0.24, toon(0xffffff, { map: tactTexF }), -1.25, 0.1245, 3.14, { flat: true });
  addPlane(g, 1.35, 0.24, toon(0xffffff, { map: tactTexF, rotation: 0 }), 2.82, 0.1245, 3.14, { flat: true });
  addPlane(g, 1.55, 0.28, tactBlockMat, 1.25, 0.125, 3.14, { flat: true });
  addPlane(g, 0.24, 5.6, tactMatR, 3.32, 0.1245, -2.55, { flat: true });
  addPlane(g, 0.28, 1.4, tactBlockMat, 3.30, 0.125, 1.16, { flat: true });

  // ---------------- 停车位 ----------------
  addBox(g, 3.1, 0.06, 3.0, toon(0x3c4254), -4.45, 0.03, 1.9, { outline: { color: 0x20242f, threshold: 40, soft: true } });
  addPlane(g, 3.08, 2.98, toon(0xffffff, { map: parkTex }), -4.45, 0.0615, 1.9, { flat: true });
  // 车位白线
  const paintMat = toon(0xe4eaf5, { emissive: 0x8892a8, emissiveIntensity: 0.32 });
  const paintDim = toon(0xd6dce9, { emissive: 0x6b7488, emissiveIntensity: 0.3 });
  addPlane(g, 0.075, 2.36, paintMat, -5.9, 0.065, 1.97, { flat: true });
  addPlane(g, 0.075, 2.36, paintMat, -4.47, 0.065, 1.97, { flat: true });
  addPlane(g, 0.075, 2.36, paintMat, -3.04, 0.065, 1.97, { flat: true });
  addPlane(g, 2.86, 0.075, paintDim, -4.47, 0.065, 0.79, { flat: true });
  // 挡车器
  for (const bx of [-5.2, -3.72]) {
    addBox(g, 0.92, 0.12, 0.17, toon(0x8f8a80), bx, 0.12, 1.18, { outline: { color: 0x2c2a26, threshold: 40 } });
    addBox(g, 0.3, 0.035, 0.18, toon(0xe8b23c), bx, 0.18, 1.18, { outline: false });
  }
  // 停车位编号（喷漆）
  const numTex = (n) => canvasTex(128, 128, (gg, w, h) => {
    gg.clearRect(0, 0, w, h);
    drawText(gg, n, w / 2, h / 2 + 4, { size: 96, weight: 800, color: 'rgba(232,238,248,0.85)', font: EN });
  }, { clamp: true });
  addPlane(g, 0.5, 0.5, basic(0xffffff, { map: numTex('1'), transparent: true, opacity: 0.72 }), -5.2, 0.068, 2.72, { flat: true, rz: 0 });
  addPlane(g, 0.5, 0.5, basic(0xffffff, { map: numTex('2'), transparent: true, opacity: 0.72 }), -3.72, 0.068, 2.72, { flat: true, rz: 0 });

  // ---------------- 后巷 / 巷内 / 邻楼前水泥地 ----------------
  addBox(g, 8.2, 0.06, 3.0, toon(0x4c5366), -1.9, 0.03, -4.5, { outline: { color: 0x22262f, threshold: 40, soft: true } });
  addPlane(g, 8.2, 3.0, concMat, -1.9, 0.0615, -4.5, { flat: true });
  addBox(g, 1.6, 0.06, 3.4, toon(0x4c5366), -3.6, 0.03, -1.3, { outline: false });
  addPlane(g, 1.6, 3.4, concMatA, -3.6, 0.0615, -1.3, { flat: true });
  addBox(g, 3.2, 0.06, 0.8, toon(0x4c5366), -4.4, 0.03, 0.0, { outline: false });
  addPlane(g, 3.2, 0.8, concMatB, -4.4, 0.0615, 0.0, { flat: true });

  // ---------------- 排水沟 + 篦子 ----------------
  const gutterMat = toon(0x59617a);
  addPlane(g, 9.3, 0.26, gutterMat, -1.5, 0.0085, 3.60, { flat: true });
  addPlane(g, 0.26, 9.3, gutterMat, 3.74, 0.0085, -1.45, { flat: true });
  const grateMat = toon(0xffffff, { map: grateTexture() });
  const grateMat2 = toon(0xffffff, { map: grateTexture() });
  for (const gx of [-4.6, -2.2, 0.15, 2.7]) addPlane(g, 0.72, 0.24, grateMat, gx, 0.011, 3.60, { flat: true });
  for (const gz of [-4.9, -2.4, 2.9]) addPlane(g, 0.24, 0.72, grateMat2, 3.74, 0.011, gz, { flat: true, rz: 0 });

  // ---------------- 斑马线 / 停止线 / 中线 ----------------
  const stripeMat = toon(0xe4eaf5, { emissive: 0x8a96ad, emissiveIntensity: 0.33 });
  // 前路斑马线（跨 z），条带沿 x 方向长
  for (const zc of [3.86, 4.46, 5.06, 5.66]) {
    addPlane(g, 1.62, 0.32, stripeMat, 1.25, 0.013, zc, { flat: true });
  }
  // 右路斑马线（跨 x），条带沿 z 方向长
  for (const xc of [3.94, 4.54, 5.14, 5.74]) {
    addPlane(g, 0.32, 1.36, stripeMat, xc, 0.013, 1.16, { flat: true });
  }
  // 斑马线反光冷光（湿面）
  addLightPool(g, 1.25, 0.02, 4.76, 2.6, 2.6, 0xb8ccff, 0.10);
  addLightPool(g, 4.84, 0.02, 1.16, 2.6, 2.2, 0xb8ccff, 0.09);

  // 停止线
  addPlane(g, 0.16, 1.06, paintMat, 2.33, 0.014, 4.16, { flat: true });
  addPlane(g, 1.14, 0.16, paintMat, 4.19, 0.014, 2.33, { flat: true });

  // 路中线（虚线）
  const dashMat = toon(0xdfe5f0, { emissive: 0x707b92, emissiveIntensity: 0.32 });
  for (let x = -5.7; x < 0.1; x += 1.45) addPlane(g, 0.78, 0.1, dashMat, x, 0.014, 4.74, { flat: true });
  for (let x = 2.7; x < 3.2; x += 1.45) addPlane(g, 0.78, 0.1, dashMat, x, 0.014, 4.74, { flat: true });
  for (let z = -5.7; z < -0.2; z += 1.45) addPlane(g, 0.1, 0.78, dashMat, 4.76, 0.014, z, { flat: true });
  addPlane(g, 0.1, 0.78, dashMat, 4.76, 0.014, 3.0, { flat: true });

  // 井盖
  const mhMat = basic(0xffffff, { map: manholeTexture(), transparent: true });
  const mhMat2 = basic(0xffffff, { map: manholeTexture(), transparent: true });
  const mh1 = addPlane(g, 0.76, 0.76, mhMat, -2.15, 0.019, 4.95, { flat: true });
  const mh2 = addPlane(g, 0.76, 0.76, mhMat2, 4.82, 0.019, -1.25, { flat: true });
  mh1.renderOrder = 1; mh2.renderOrder = 1;

  // ---------------- 路面细节：井盖旁小水渍、轮胎印 ----------------
  const tireMat = basic(0x11151f, { transparent: true, opacity: 0.22, depthWrite: false });
  addPlane(g, 0.16, 3.6, tireMat, -4.95, 0.012, 1.85, { flat: true });
  addPlane(g, 0.16, 3.6, tireMat, -4.35, 0.012, 1.85, { flat: true });

  // 地面暖光承接（店前，fx 会再叠倒影，这里只放很淡的底光）
  ctx.refs.groundGlow = g;
  return g;
}
