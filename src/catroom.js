// v3：邻楼 2F 猫房 —— 真实 3D 小房间 + 会走动的 3D 虎斑猫 + 暖光
// 在 street.js 的 buildNeighbor 里调用：buildCatRoom(ctx, g)
// 房间是「从楼体里挖出来的真实空腔」（street.js 把原来的实心盒换成 5 块墙板）：
//   x ∈ [-5.86, -4.58], y ∈ [3.02, 4.14], z ∈ [-1.70, -0.40]
// 窗洞 x ∈ [-5.72, -4.74], y ∈ [3.11, 4.01]，朝 +Z。
import * as THREE from 'three';
import {
  toon, basic, addBox, addCyl, addSphere, addPlane, canvasTex, roundRect, drawText, JP_BRUSH,
} from './core.js';

const PI = Math.PI, TAU = PI * 2;
const RX0 = -5.86, RX1 = -4.58, RY0 = 3.02, RY1 = 4.14, RZ0 = -1.70, RZ1 = -0.40;
const RCX = (RX0 + RX1) / 2, RCZ = (RZ0 + RZ1) / 2;
const RW = RX1 - RX0, RD = RZ1 - RZ0, RH = RY1 - RY0;
const FY = 3.036; // 室内地板面
const WIN = { x: -5.23, y: 3.56, w: 0.98, h: 0.90 };

const fix = (m) => { m.userData.fixed = true; return m; };
const std = (color, o = {}) => fix(toon(color, { roughness: 0.8, metalness: 0, envMapIntensity: 0.5, ...o }));
const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const lp = (a, b, t) => a + (b - a) * t;

// ============================================================
// 贴图
// ============================================================
function wallpaperTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8865c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,228,196,0.12)' : 'rgba(64,36,20,0.10)';
      g.fillRect(i * 32, 0, 16, h);
    }
    for (let yy = 0; yy < 4; yy++) {
      for (let xx = 0; xx < 5; xx++) {
        const cx = xx * 52 + (yy % 2 ? 26 : 0) + 14, cy = yy * 64 + 22;
        g.fillStyle = 'rgba(255,224,190,0.20)';
        g.beginPath(); g.arc(cx, cy, 4.5, 0, TAU); g.fill();
        g.fillStyle = 'rgba(84,50,28,0.16)';
        g.beginPath(); g.arc(cx, cy + 26, 2.6, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(255,224,190,0.13)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(cx, cy + 8); g.lineTo(cx, cy + 44); g.stroke();
      }
    }
    const vg = g.createLinearGradient(0, h * 0.7, 0, h);
    vg.addColorStop(0, 'rgba(40,20,10,0)'); vg.addColorStop(1, 'rgba(40,20,10,0.28)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  });
}

function woodFloorTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const rows = 4, rh = h / rows;
    const cols = ['#8a5a34', '#96653c', '#7e5030', '#8f5f38'];
    for (let r = 0; r < rows; r++) {
      g.fillStyle = cols[r % 4]; g.fillRect(0, r * rh, w, rh);
      // 木纹
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = `rgba(${i % 2 ? '40,22,10' : '255,220,170'},${0.05 + (i % 3) * 0.025})`;
        g.lineWidth = 1 + (i % 2);
        const yy = r * rh + 4 + ((i * 37) % (rh - 8));
        g.beginPath(); g.moveTo(0, yy);
        g.bezierCurveTo(70, yy + ((i * 13) % 9) - 4, 170, yy - ((i * 17) % 7) + 3, w, yy + ((i * 5) % 5) - 2);
        g.stroke();
      }
      // 板缝
      g.fillStyle = 'rgba(34,18,8,0.75)'; g.fillRect(0, r * rh, w, 2.2);
      g.fillStyle = 'rgba(255,220,170,0.10)'; g.fillRect(0, r * rh + 2.2, w, 1.2);
      const off = (r % 2) * 60 + 28;
      for (let c = 0; c < 3; c++) {
        g.fillStyle = 'rgba(34,18,8,0.65)'; g.fillRect((off + c * 92) % w, r * rh, 2, rh);
      }
    }
    // 一点点反光
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, 'rgba(255,230,190,0.10)'); gr.addColorStop(0.5, 'rgba(255,230,190,0)'); gr.addColorStop(1, 'rgba(255,230,190,0.06)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

function rugTex() {
  return canvasTex(320, 224, (g, w, h) => {
    g.fillStyle = '#7c3d33'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8b98c'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = 'rgba(216,185,140,0.5)'; g.lineWidth = 2; g.strokeRect(20, 20, w - 40, h - 40);
    // 菱形纹
    for (let i = 0; i < 5; i++) {
      const cx = 46 + i * 57, cy = h / 2;
      g.save(); g.translate(cx, cy); g.rotate(PI / 4);
      g.strokeStyle = i % 2 ? 'rgba(224,196,150,0.55)' : 'rgba(46,76,86,0.7)'; g.lineWidth = 3;
      g.strokeRect(-16, -16, 32, 32);
      g.fillStyle = i % 2 ? 'rgba(196,120,78,0.65)' : 'rgba(74,110,118,0.6)';
      g.fillRect(-7, -7, 14, 14);
      g.restore();
    }
    // 流苏（上下短边）
    g.strokeStyle = 'rgba(232,214,184,0.8)'; g.lineWidth = 2;
    for (let i = 0; i < 30; i++) { g.beginPath(); g.moveTo(8 + i * 10.4, 2); g.lineTo(8 + i * 10.4, 9); g.stroke(); g.beginPath(); g.moveTo(8 + i * 10.4, h - 2); g.lineTo(8 + i * 10.4, h - 9); g.stroke(); }
  });
}

function pictureTex() {
  return canvasTex(256, 320, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2b3a4c'); bg.addColorStop(0.7, '#3f4d5c'); bg.addColorStop(1, '#5c4a44');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // 月
    g.fillStyle = '#f2d98f'; g.beginPath(); g.arc(186, 78, 34, 0, TAU); g.fill();
    g.fillStyle = '#33404f'; g.beginPath(); g.arc(172, 68, 30, 0, TAU); g.fill();
    // 星星
    for (const [sx, sy, r] of [[50, 52, 3], [92, 96, 2], [222, 150, 2], [40, 130, 2], [150, 40, 2]]) { g.fillStyle = '#f5e6b8'; g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill(); }
    // 屋脊与窗（远处小店）
    g.fillStyle = '#1d2430'; g.fillRect(24, 196, 130, 70); g.beginPath(); g.moveTo(14, 198); g.lineTo(90, 160); g.lineTo(166, 198); g.closePath(); g.fill();
    g.fillStyle = '#f4c97a'; g.fillRect(56, 222, 34, 28); g.fillStyle = '#ffe7b0'; g.fillRect(100, 222, 22, 24);
    // 屋脊上的猫剪影
    g.fillStyle = '#12151c';
    g.beginPath(); g.ellipse(120, 162, 22, 14, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(140, 147, 13, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(131, 139); g.lineTo(133, 126); g.lineTo(141, 135); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(146, 139); g.lineTo(151, 127); g.lineTo(152, 140); g.closePath(); g.fill();
    g.strokeStyle = '#12151c'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(100, 168); g.quadraticCurveTo(82, 174, 86, 156); g.stroke();
    // 雨丝
    g.strokeStyle = 'rgba(210,224,240,0.28)'; g.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) { const x = (i * 53) % w, y = 20 + ((i * 37) % 150); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 17); g.stroke(); }
    // 底部署名小字
    g.fillStyle = 'rgba(245,232,205,0.75)';
    g.font = '600 15px "Yu Gothic","Noto Sans JP",sans-serif'; g.textAlign = 'center';
    g.fillText('雨の夜のねこ', w / 2, 300);
  });
}

function signTex() {
  return canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#2b241f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8b06a'; g.fillRect(4, 4, w - 8, 2); g.fillRect(4, h - 6, w - 8, 2);
    drawText(g, 'ねこ と こたつ', w / 2, 25, { size: 22, color: '#f3ddb0', weight: 700, font: '"Yu Gothic","Noto Sans JP",sans-serif', align: 'center' });
    drawText(g, 'AMAYADORI 2F', w / 2, 49, { size: 12, color: '#cdb88e', weight: 600, font: 'sans-serif', align: 'center', spacing: 1.5 });
  });
}

// ============================================================
// 3D 猫（虎斑 + 白胸白爪 + 红项圈铃铛），会坐、会走、会甩尾、眨眼
// ============================================================
function makeCatFix() {
  // 全部 userData.fixed，不让 realism 自动改参数
  const m = (color, o = {}) => std(color, { roughness: 0.86, envMapIntensity: 0.35, ...o });
  return {
    fur: m(0x4b3a31),
    furDark: m(0x2e231d),
    cream: m(0xe8d8bd, { roughness: 0.82 }),
    pink: m(0xc78a86, { roughness: 0.7 }),
    collar: m(0xb63c3a, { roughness: 0.5 }),
    bell: m(0xd8a544, { metalness: 0.85, roughness: 0.25, envMapIntensity: 1.4 }),
    eye: m(0xd8b24c, { roughness: 0.2, emissive: 0x8f6f20, emissiveIntensity: 0.45 }),
    pupil: m(0x0d0b0a, { roughness: 0.15 }),
    nose: m(0xb86f6c, { roughness: 0.45 }),
    white: basic(0xfff6e6),
    whisker: m(0xcfc3ad, { roughness: 0.6, emissive: 0x2b251c, emissiveIntensity: 0.35 }),
  };
}

function buildCat(parent) {
  const M = makeCatFix();
  const SPH = new THREE.SphereGeometry(1, 20, 14);
  const mk = (geo, mat, p, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const me = new THREE.Mesh(geo, mat);
    me.position.set(x, y, z); me.scale.set(sx, sy, sz);
    p.add(me); return me;
  };
  const root = new THREE.Group(); root.name = 'cat3d'; parent.add(root);
  root.scale.setScalar(1.1); // 一只圆润的大猫，站在窗口也看得清

  // 脚下的柔和接触阴影（贴地，随猫一起移动 —— 房间灯是点光，给猫一个落地的暗影）
  {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const cx2 = c.getContext('2d');
    const gr = cx2.createRadialGradient(32, 32, 3, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,0.60)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.30)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx2.fillStyle = gr; cx2.fillRect(0, 0, 64, 64);
    const st = new THREE.CanvasTexture(c);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.32), basic(0x000000, { map: st, transparent: true, opacity: 0.82, depthWrite: false }));
    sp.rotation.x = -PI / 2; sp.position.set(0, 0.006, -0.02); sp.renderOrder = 1;
    root.add(sp);
  }

  // ---- 躯干
  const torso = mk(SPH, M.fur, root);
  const chest = mk(SPH, M.cream, root);
  // 虎斑纹（背部/体侧的深色环带，贴在躯干上）
  const stripes = [];
  for (let i = 0; i < 4; i++) {
    const s = mk(SPH, M.furDark, root);
    stripes.push(s);
  }
  // 后腿根部的「大腿」
  const haunchL = mk(SPH, M.fur, root), haunchR = mk(SPH, M.fur, root);
  // 头
  const headG = new THREE.Group(); root.add(headG);
  mk(SPH, M.fur, headG, 0, 0, 0, 0.060, 0.056, 0.058);
  // 腮/嘴套
  mk(SPH, M.cream, headG, -0.018, -0.017, 0.040, 0.030, 0.024, 0.024);
  mk(SPH, M.cream, headG, 0.018, -0.017, 0.040, 0.030, 0.024, 0.024);
  mk(SPH, M.cream, headG, 0, -0.030, 0.034, 0.022, 0.016, 0.022);
  mk(SPH, M.nose, headG, 0, -0.009, 0.0645, 0.0085, 0.0065, 0.006);
  // 嘴（两小段深色）
  mk(SPH, M.pupil, headG, -0.006, -0.019, 0.0615, 0.005, 0.0018, 0.002);
  mk(SPH, M.pupil, headG, 0.006, -0.019, 0.0615, 0.005, 0.0018, 0.002);
  // 额头虎斑
  for (let i = -1; i <= 1; i++) mk(SPH, M.furDark, headG, i * 0.016, 0.050 - Math.abs(i) * 0.006, 0.006, 0.0045, 0.009, 0.019);
  // 眼睛（组可整体眨眼）
  const eyeL = new THREE.Group(), eyeR = new THREE.Group();
  eyeL.position.set(-0.027, 0.010, 0.0435); eyeR.position.set(0.027, 0.010, 0.0435);
  headG.add(eyeL); headG.add(eyeR);
  for (const e of [eyeL, eyeR]) {
    mk(SPH, M.eye, e, 0, 0, 0, 0.0135, 0.0145, 0.0085);
    mk(SPH, M.pupil, e, 0, 0, 0.0062, 0.0042, 0.0115, 0.0035);
    mk(SPH, M.white, e, 0.0045, 0.005, 0.0082, 0.0026, 0.0026, 0.0018);
  }
  // 耳朵（可轻微抖动）
  const earL = new THREE.Group(), earR = new THREE.Group();
  earL.position.set(-0.038, 0.042, -0.004); earR.position.set(0.038, 0.042, -0.004);
  earL.rotation.z = 0.24; earR.rotation.z = -0.24;
  headG.add(earL); headG.add(earR);
  const earGeo = new THREE.ConeGeometry(0.031, 0.058, 6);
  for (const e of [earL, earR]) {
    mk(earGeo, M.fur, e, 0, 0.028, 0, 1, 1, 0.72);
    mk(new THREE.ConeGeometry(0.018, 0.036, 6), M.pink, e, 0, 0.024, 0.006, 1, 1, 0.55);
  }
  // 胡须
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const wg = new THREE.CylinderGeometry(0.0009, 0.0005, 0.085, 4);
      const wm = mk(wg, M.whisker, headG, side * 0.052, -0.012 - i * 0.004, 0.044);
      wm.rotation.z = side * (PI / 2 - 0.22 - i * 0.16);
      wm.rotation.y = side * (0.18 + i * 0.10);
      wm.rotation.x = (i - 1) * 0.10;
    }
  }
  // 项圈 + 铃铛
  const collarGeo = new THREE.TorusGeometry(0.046, 0.0075, 8, 22);
  const collar = mk(collarGeo, M.collar, headG, 0, -0.048, -0.002, 1, 0.85, 1);
  collar.rotation.x = PI / 2;
  mk(SPH, M.bell, headG, 0, -0.068, 0.043, 0.0135, 0.0135, 0.0135);
  mk(new THREE.TorusGeometry(0.0065, 0.0022, 5, 10), M.bell, headG, 0, -0.056, 0.048, 1, 1, 1).rotation.y = PI / 2;

  // ---- 四条腿（组 pivot 在上端）
  const legGeo = new THREE.CylinderGeometry(0.021, 0.024, 0.132, 10);
  legGeo.translate(0, -0.066, 0);
  const pawGeo = SPH;
  function makeLeg(x, z, front) {
    const g = new THREE.Group(); g.position.set(x, 0.14, z); root.add(g);
    mk(legGeo, M.fur, g);
    mk(pawGeo, M.cream, g, 0, -0.128, 0.012, 0.026, 0.017, 0.033);
    return { g, front };
  }
  const legs = [
    makeLeg(-0.043, 0.070, true), makeLeg(0.043, 0.070, true),
    makeLeg(-0.052, -0.086, false), makeLeg(0.052, -0.086, false),
  ];
  legs[0].off = 0; legs[1].off = PI; legs[2].off = PI; legs[3].off = 0;

  // ---- 尾巴：16 颗小球重叠成毛茸茸一条（坐时垂地绕到身侧，走时翘起）
  const TN = 16;
  const tailMats = [];
  for (let i = 0; i < TN; i++) tailMats.push(i >= TN - 3 ? M.furDark : M.fur);
  const tail = [];
  for (let i = 0; i < TN; i++) tail.push(mk(SPH, tailMats[i], root, 0, 0, 0, 0.022, 0.022, 0.022));

  const tailSit = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.085, -0.105), new THREE.Vector3(0.045, 0.040, -0.135),
    new THREE.Vector3(0.105, 0.028, -0.125), new THREE.Vector3(0.155, 0.028, -0.065),
    new THREE.Vector3(0.172, 0.036, 0.000), new THREE.Vector3(0.168, 0.055, 0.055),
  ]);
  const tailWalk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.195, -0.105), new THREE.Vector3(0.0, 0.255, -0.160),
    new THREE.Vector3(0.012, 0.310, -0.185), new THREE.Vector3(0.038, 0.352, -0.170),
    new THREE.Vector3(0.060, 0.375, -0.130), new THREE.Vector3(0.072, 0.383, -0.085),
  ]);
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

  // ---- 行走路线（房间内）：A 窗边左 → E 窗边右（沿窗边坐凳走，整段都透过玻璃看得见）
  const A = [-5.46, FY + 0.146, -0.66], E = [-5.00, FY + 0.146, -0.66];
  const PA = [A, E], PB = [E, A];
  function pathAt(pts, u) {
    u = Math.max(0, Math.min(1, u));
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][2] - pts[i][2];
      const l = Math.hypot(dx, dz); segs.push(l); total += l;
    }
    let d = u * total, k = 0;
    while (k < segs.length - 1 && d > segs[k]) { d -= segs[k]; k++; }
    const f = segs[k] > 1e-6 ? d / segs[k] : 0;
    const a = pts[k], b = pts[k + 1];
    return {
      x: lp(a[0], b[0], f), y: lp(a[1], b[1], f), z: lp(a[2], b[2], f),
      yaw: Math.atan2(b[0] - a[0], b[2] - a[2]),
    };
  }
  const yawAW = pathAt(PA, 0.02).yaw, yawAE = pathAt(PB, 0.98).yaw;

  // ---- 时间线（周期 40s，全部是 t 的确定函数，?still= 可定格）
  const T = 40;
  function update(t) {
    const p = ((t % T) + T) % T;
    let x = A[0], y = A[1], z = A[2], yaw = 0, sit = 1, walk = 0, phase = 0;
    if (p < 10.0) { /* 坐 A 看雨 */ }
    else if (p < 10.7) { const k = ss(10.0, 10.7, p); sit = 1 - k; yaw = k * yawAW; }
    else if (p < 14.7) { const k = (p - 10.7) / 4.0; const q = pathAt(PA, k); x = q.x; y = q.y; z = q.z; yaw = q.yaw; sit = 0; walk = 1; phase = k * TAU * 4.2; }
    else if (p < 15.6) { const k = ss(14.7, 15.6, p); sit = k; yaw = (1 - k) * yawAW; x = E[0]; y = E[1]; z = E[2]; }
    else if (p < 25.4) { x = E[0]; y = E[1]; z = E[2]; sit = 1; yaw = 0; }
    else if (p < 26.1) { const k = ss(25.4, 26.1, p); sit = 1 - k; yaw = k * yawAE; x = E[0]; y = E[1]; z = E[2]; }
    else if (p < 30.1) { const k = (p - 26.1) / 4.0; const q = pathAt(PB, k); x = q.x; y = q.y; z = q.z; yaw = q.yaw; sit = 0; walk = 1; phase = k * TAU * 4.2; }
    else if (p < 31.0) { const k = ss(30.1, 31.0, p); sit = k; yaw = (1 - k) * yawAE; x = A[0]; y = A[1]; z = A[2]; }
    else { /* 坐 A */ }

    const bob = walk * Math.abs(Math.sin(phase)) * 0.011 + sit * Math.sin(t * 0.9) * 0.0018;
    root.position.set(x, y + bob, z);
    root.rotation.y = yaw;
    root.rotation.z = walk * Math.sin(phase) * 0.035 + sit * Math.sin(t * 0.7) * 0.012;
    root.rotation.x = walk * Math.sin(phase * 2) * 0.012;

    // 躯干：走时横长、坐时竖椭圆
    torso.scale.set(lp(0.075, 0.086, sit), lp(0.084, 0.104, sit), lp(0.128, 0.088, sit));
    torso.position.set(0, lp(0.170, 0.168, sit), lp(0.008, -0.018, sit));
    torso.rotation.z = walk * Math.sin(phase) * 0.06;

    chest.position.set(0, lp(0.155, 0.178, sit), lp(0.104, 0.056, sit));
    chest.scale.set(lp(0.040, 0.050, sit), lp(0.044, 0.068, sit), lp(0.038, 0.030, sit));

    // 背部虎斑（沿躯干后上侧，坐时叠在背上，走时排在背上）
    for (let i = 0; i < 4; i++) {
      const st = stripes[i];
      const u = i / 3;
      if (sit > 0.5) {
        st.position.set(0, lp(0.115, 0.225, u), lp(-0.085, -0.072, u));
        st.scale.set(lp(0.062, 0.050, u), 0.013, 0.020);
      } else {
        st.position.set(0, 0.243 - Math.abs(u - 0.5) * 0.012, lp(-0.085, 0.085, u));
        st.scale.set(lp(0.060, 0.048, Math.abs(u - 0.5) * 2), 0.012, 0.017);
      }
    }

    haunchL.position.set(-0.050, lp(0.130, 0.096, sit), lp(-0.070, -0.076, sit));
    haunchR.position.set(0.050, lp(0.130, 0.096, sit), lp(-0.070, -0.076, sit));
    for (const h of [haunchL, haunchR]) h.scale.set(lp(0.040, 0.048, sit), lp(0.050, 0.060, sit), lp(0.056, 0.070, sit));

    // 头：坐时稍抬高、走时前伸
    headG.position.set(0, lp(0.298, 0.306, sit), lp(0.104, 0.036, sit));
    const idleYaw = Math.sin(t * 0.52) * 0.22 + Math.sin(t * 0.27 + 1.2) * 0.09;
    headG.rotation.y = lp(Math.sin(phase) * 0.05, idleYaw, sit);
    headG.rotation.x = lp(0.04 + Math.sin(phase * 2) * 0.02, -0.045 + Math.sin(t * 0.41) * 0.035, sit);
    headG.rotation.z = sit * (Math.sin(t * 0.36 + 0.6) * 0.07 + Math.sin(t * 0.17) * 0.03);

    // 眨眼（约 3.7s 一次）
    const bp = (((t + 0.9) % 3.7) + 3.7) % 3.7;
    const blink = bp < 0.13 ? Math.max(0.10, Math.abs(bp - 0.065) / 0.065) : 1;
    eyeL.scale.y = blink; eyeR.scale.y = blink;

    // 耳朵轻抖
    const tw = Math.sin(t * 1.15 + 0.4) > 0.93 ? Math.sin(t * 9.0) * 0.07 : 0;
    earL.rotation.z = 0.24 + sit * (Math.sin(t * 0.7) * 0.03 + tw);
    earR.rotation.z = -0.24 - sit * (Math.sin(t * 0.63 + 0.5) * 0.03 - tw);

    // 腿
    for (const L of legs) {
      const sw = Math.sin(phase + L.off);
      if (L.front) {
        L.g.rotation.x = lp(sw * 0.55, 0.10, sit);
        L.g.position.set(L.g.position.x, lp(0.140, 0.134, sit), lp(0.070, 0.070, sit));
      } else {
        L.g.rotation.x = lp(sw * 0.55, 1.02, sit);
        L.g.position.set(L.g.position.x, lp(0.140, 0.100, sit), lp(-0.086, -0.070, sit));
      }
    }

    // 尾巴
    for (let i = 0; i < TN; i++) {
      const u = i / (TN - 1);
      tailWalk.getPoint(u, _v1); tailSit.getPoint(u, _v2);
      const px = lp(_v1.x, _v2.x, sit), py = lp(_v1.y, _v2.y, sit), pz = lp(_v1.z, _v2.z, sit);
      const sway = Math.sin(t * 1.5 - i * 0.42) * 0.012 * (u * u) * (0.35 + 0.65 * sit)
        + Math.sin(phase - i * 0.4) * 0.016 * (1 - sit) * u;
      const m = tail[i];
      m.position.set(px + sway, py + Math.abs(sway) * 0.35, pz + sway * 0.4);
      const r = lp(0.022, 0.0145, u) * (i === 0 ? 1.2 : 1);
      m.scale.set(r, r, r * 1.15);
    }
  }
  update(0);
  return { root, update };
}

// ============================================================
// 房间 + 家具 + 灯光
// ============================================================
export function buildCatRoom(ctx, parent) {
  const g = new THREE.Group(); g.name = 'catroom'; parent.add(g);

  // ---------- 材质
  const wallMat = std(0xffffff, { map: wallpaperTex(), roughness: 0.86, envMapIntensity: 0.35 });
  const ceilMat = std(0xd9c4a2, { roughness: 0.9, envMapIntensity: 0.3 });
  const floorMat = std(0xffffff, { map: woodFloorTex(), roughness: 0.5, envMapIntensity: 0.6 });
  const wood = std(0x7a4e2c, { roughness: 0.52, envMapIntensity: 0.55 });
  const wood2 = std(0x9a6a3c, { roughness: 0.58, envMapIntensity: 0.5 });
  const woodDark = std(0x432b1a, { roughness: 0.6 });
  const creamM = std(0xe9d8b8, { roughness: 0.72 });
  const leafM = std(0x4c7a44, { roughness: 0.72 });
  const leafM2 = std(0x6c9456, { roughness: 0.72 });
  const potM = std(0xa85a3c, { roughness: 0.66 });
  const brassM = std(0xd2a958, { metalness: 0.8, roughness: 0.28, envMapIntensity: 1.4 });

  // ---------- 表面（地板 / 墙 / 天花）
  addPlane(g, RW, RD, floorMat, RCX, FY, RCZ, { flat: true, renderOrder: 0 });
  addPlane(g, RW, RH, wallMat, RCX, RY0 + RH / 2, RZ0 + 0.007, {});
  addPlane(g, RD, RH, wallMat, RX0 + 0.007, RY0 + RH / 2, RCZ, { ry: PI / 2 });
  addPlane(g, RD, RH, wallMat, RX1 - 0.007, RY0 + RH / 2, RCZ, { ry: -PI / 2 });
  addPlane(g, RW, RD, ceilMat, RCX, RY1 - 0.006, RCZ, { rx: PI / 2 });
  // 踢脚线
  addBox(g, RW, 0.075, 0.022, woodDark, RCX, FY + 0.0375, RZ0 + 0.018);
  addBox(g, 0.022, 0.075, RD, woodDark, RX0 + 0.018, FY + 0.0375, RCZ);
  addBox(g, 0.022, 0.075, RD, woodDark, RX1 - 0.018, FY + 0.0375, RCZ);

  // ---------- 窗边长坐凳（整条窗台座；猫从左边走到右边，全程透过玻璃可见）
  {
    const bx = -5.27, bz = -0.63;
    addBox(g, 0.94, 0.10, 0.36, wood, bx, FY + 0.05, bz);
    addBox(g, 0.98, 0.022, 0.40, wood2, bx, FY + 0.111, bz);            // 台面 top = FY+0.122
    addBox(g, 0.90, 0.024, 0.31, std(0xa65d42, { roughness: 0.9 }), bx, FY + 0.134, bz); // 坐垫 top = FY+0.146
    // 两个抽屉缝 + 铜把手
    for (const dx of [-5.50, -5.04]) {
      addBox(g, 0.30, 0.012, 0.012, woodDark, dx, FY + 0.06, bz + 0.183);
      addSphere(g, 0.010, brassM, dx, FY + 0.062, bz + 0.192, { seg: 8, seg2: 6 });
    }
  }

  // ---------- 地毯
  addPlane(g, 0.80, 0.56, std(0xffffff, { map: rugTex(), roughness: 0.92, envMapIntensity: 0.25 }), -5.15, FY + 0.0025, -0.96, { flat: true, renderOrder: 1 });

  // ---------- 靠后墙的边柜
  const cabX = -5.42, cabZ = -1.605, cabTopY = FY + 0.455;
  addBox(g, 0.72, 0.40, 0.185, wood, cabX, FY + 0.225, cabZ);
  addBox(g, 0.76, 0.030, 0.215, wood2, cabX, cabTopY - 0.015, cabZ - 0.004);
  for (const dx of [-0.17, 0.17]) {
    addBox(g, 0.30, 0.29, 0.012, wood2, cabX + dx, FY + 0.215, cabZ + 0.098);
    addSphere(g, 0.012, brassM, cabX + dx * 0.42, FY + 0.225, cabZ + 0.112, { seg: 10, seg2: 8 });
  }
  for (const dx of [-0.31, 0.31]) for (const dz of [-0.065, 0.065]) addCyl(g, 0.013, 0.03, woodDark, cabX + dx, FY + 0.015, cabZ + dz, { seg: 8 });

  const topY = cabTopY;
  // 台灯（小，暖罩）
  {
    const lx = -5.66, lz = -1.61;
    addCyl(g, 0.038, 0.014, brassM, lx, topY + 0.007, lz, { seg: 16 });
    addCyl(g, 0.008, 0.125, brassM, lx, topY + 0.07, lz, { seg: 8 });
    const shadeMat = std(0xf6d9a4, { emissive: 0xffb14e, emissiveIntensity: 0.38, roughness: 0.82, side: THREE.DoubleSide });
    addCyl(g, 0.088, 0.10, shadeMat, lx, topY + 0.19, lz, { rTop: 0.034, seg: 18, open: true });
    const bm = basic(0xffe3a8); bm.color.multiplyScalar(1.35);
    addSphere(g, 0.024, bm, lx, topY + 0.168, lz, { seg: 10, seg2: 8 });
  }
  // 小盆栽
  {
    const px = -5.46, pz = -1.60;
    addCyl(g, 0.026, 0.062, potM, px, topY + 0.032, pz, { rTop: 0.034, seg: 12 });
    addSphere(g, 0.05, leafM, px, topY + 0.095, pz, { seg: 8, seg2: 6, scale: [1, 0.8, 1] });
    addSphere(g, 0.035, leafM2, px + 0.03, topY + 0.12, pz + 0.012, { seg: 8, seg2: 6 });
    addSphere(g, 0.03, leafM, px - 0.032, topY + 0.105, pz + 0.01, { seg: 8, seg2: 6 });
  }
  // 马克杯 + 两本叠放的书
  {
    addCyl(g, 0.026, 0.052, creamM, -5.28, topY + 0.027, -1.60, { rTop: 0.029, seg: 14 });
    addBox(g, 0.13, 0.016, 0.095, std(0x7c3b38, { roughness: 0.7 }), -5.12, topY + 0.009, -1.62, { ry: 0.18 });
    addBox(g, 0.115, 0.014, 0.085, std(0x3e5c5c, { roughness: 0.7 }), -5.115, topY + 0.025, -1.605, { ry: -0.12 });
  }

  // ---------- 墙上搁板（两层）+ 书 + 小摆件
  {
    const shZ = -1.646;
    addBox(g, 0.66, 0.024, 0.115, wood, -5.43, FY + 0.705, shZ);
    addBox(g, 0.024, 0.07, 0.085, woodDark, -5.70, FY + 0.662, shZ - 0.01);
    addBox(g, 0.024, 0.07, 0.085, woodDark, -5.16, FY + 0.662, shZ - 0.01);
    const bookCols = [0x8a4b3f, 0x3f5d63, 0xc49a54, 0x6e5a8a, 0xa06a4a, 0x476a52, 0xd0b27a, 0x7a4b5c];
    const by = FY + 0.717;
    let bx = -5.735;
    for (let i = 0; i < 7; i++) {
      const bw = 0.019 + (i % 3) * 0.006, bh = 0.105 + ((i * 23) % 40) * 0.0012;
      addBox(g, bw, bh, 0.082, std(bookCols[i], { roughness: 0.78 }), bx + bw / 2, by + bh / 2, shZ + 0.004);
      bx += bw + 0.003;
    }
    // 小罐 + 小相框
    addCyl(g, 0.028, 0.06, std(0x5c7f8c, { roughness: 0.35, metalness: 0.1 }), -5.30, by + 0.03, shZ + 0.004, { rTop: 0.024, seg: 12 });
    addBox(g, 0.085, 0.105, 0.012, brassM, -5.19, by + 0.053, shZ + 0.01);
    const py = by + 0.052;
    addPlane(g, 0.063, 0.083, std(0xffffff, { map: pictureTex(), roughness: 0.8 }), -5.19, py, shZ + 0.019, {});

    // 第二层
    addBox(g, 0.46, 0.024, 0.11, wood, -5.57, FY + 0.905, shZ);
    addBox(g, 0.024, 0.07, 0.08, woodDark, -5.76, FY + 0.862, shZ - 0.01);
    addBox(g, 0.024, 0.07, 0.08, woodDark, -5.38, FY + 0.862, shZ - 0.01);
    const by2 = FY + 0.917;
    let bx2 = -5.74;
    for (let i = 0; i < 3; i++) {
      const bw = 0.020 + (i % 2) * 0.007, bh = 0.10 + (i * 0.012);
      addBox(g, bw, bh, 0.08, std(bookCols[(i + 3) % 8], { roughness: 0.78 }), bx2 + bw / 2, by2 + bh / 2, shZ + 0.004);
      bx2 += bw + 0.004;
    }
    // 一只布偶小猫（背影）
    addSphere(g, 0.042, std(0x4a3a34, { roughness: 0.9 }), -5.52, by2 + 0.045, shZ + 0.004, { seg: 12, seg2: 9, scale: [0.8, 1, 0.7] });
    addSphere(g, 0.030, std(0x4a3a34, { roughness: 0.9 }), -5.52, by2 + 0.092, shZ + 0.004, { seg: 12, seg2: 9 });
    addCyl(g, 0.011, 0.03, std(0x4a3a34, { roughness: 0.9 }), -5.538, by2 + 0.116, shZ + 0.004, { rTop: 0.001, seg: 6 });
    addCyl(g, 0.011, 0.03, std(0x4a3a34, { roughness: 0.9 }), -5.502, by2 + 0.116, shZ + 0.004, { rTop: 0.001, seg: 6 });
  }

  // ---------- 后墙挂画
  {
    const px = -4.86, py = FY + 0.66, pz = -1.688;
    addBox(g, 0.26, 0.32, 0.022, woodDark, px, py, pz + 0.006);
    addBox(g, 0.225, 0.285, 0.008, brassM, px, py, pz + 0.019);
    addPlane(g, 0.205, 0.262, std(0xffffff, { map: pictureTex(), roughness: 0.65, envMapIntensity: 0.5 }), px, py, pz + 0.026, {});
  }

  // ---------- 吊灯 + 灯光
  const lightX = -5.08, lightZ = -0.93;
  {
    addCyl(g, 0.004, 0.215, woodDark, lightX, RY1 - 0.108, lightZ, { seg: 6 });
    addCyl(g, 0.03, 0.03, std(0x33443f, { metalness: 0.3, roughness: 0.4 }), lightX, RY1 - 0.018, lightZ, { seg: 12 });
    const shadeMat = std(0x34443f, { metalness: 0.35, roughness: 0.38, envMapIntensity: 1.2, side: THREE.DoubleSide, emissive: 0x3a2a16, emissiveIntensity: 0.55 });
    addCyl(g, 0.105, 0.10, shadeMat, lightX, RY1 - 0.26, lightZ, { rTop: 0.032, seg: 20, open: true });
    addCyl(g, 0.105, 0.012, shadeMat, lightX, RY1 - 0.312, lightZ, { rTop: 0.10, seg: 20, open: true });
    const bm = basic(0xffdf9e); bm.color.multiplyScalar(2.6);
    addSphere(g, 0.026, bm, lightX, RY1 - 0.285, lightZ, { seg: 12, seg2: 10 });
  }
  const roomLight = new THREE.PointLight(0xffbf7a, 2.0, 3.8, 2);
  roomLight.position.set(lightX, RY1 - 0.33, lightZ);
  g.add(roomLight);
  const fillLight = new THREE.PointLight(0xffd2a0, 0.32, 2.2, 2);
  fillLight.position.set(-5.22, 3.72, -0.18);
  g.add(fillLight);
  ctx.refs.catRoom = { roomLight, fillLight };

  // ---------- 角落的布艺小抱枕 + 毛线球（猫的玩具）
  {
    addSphere(g, 0.075, std(0x8d4a3c, { roughness: 0.9 }), -4.70, FY + 0.072, -1.33, { seg: 12, seg2: 9, scale: [0.72, 1.05, 1.0], ry: 0.45, rx: 0.15, rz: 0.2 });
    addSphere(g, 0.034, std(0xcf6b4c, { roughness: 0.92 }), -4.93, FY + 0.034, -1.10, { seg: 12, seg2: 9 });
    addSphere(g, 0.034, std(0x4a6a8a, { roughness: 0.92 }), -4.88, FY + 0.032, -1.02, { seg: 12, seg2: 9 });
  }

  // ---------- 角落盆栽
  {
    addCyl(g, 0.052, 0.10, potM, -5.745, FY + 0.05, -1.36, { rTop: 0.062, seg: 14 });
    addSphere(g, 0.075, leafM, -5.745, FY + 0.17, -1.36, { seg: 9, seg2: 7, scale: [1, 1.1, 1] });
    addSphere(g, 0.055, leafM2, -5.70, FY + 0.24, -1.33, { seg: 9, seg2: 7 });
    addSphere(g, 0.05, leafM, -5.80, FY + 0.225, -1.38, { seg: 9, seg2: 7 });
  }

  // ---------- 蕾丝窗帘（真·褶皱：平面几何沿 u 方向正弦起伏）
  {
    const cw = 0.15, ch = 0.84, seg = 16;
    const geo = new THREE.PlaneGeometry(cw, ch, seg, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / cw + 0.5;
      pos.setZ(i, Math.sin(u * PI * 5) * 0.020 + (1 - u) * 0.012);
    }
    geo.computeVertexNormals();
    const cm = std(0xf1e3c7, { roughness: 0.92, side: THREE.DoubleSide, transparent: true, opacity: 0.80, depthWrite: false, envMapIntensity: 0.25 });
    const cmesh = new THREE.Mesh(geo, cm);
    cmesh.position.set(-5.705, 3.590, -0.475); cmesh.renderOrder = 2;
    g.add(cmesh);
    addCyl(g, 0.010, 0.95, brassM, -5.23, 4.032, -0.468, { rz: PI / 2, seg: 8 });
    for (const rx of [-5.75, -5.70, -5.65]) addCyl(g, 0.014, 0.022, brassM, rx, 4.032, -0.468, { seg: 8 });
    // 窗帘腰带（束在左侧）
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 14), std(0xcba45e, { roughness: 0.6 }));
    belt.rotation.y = PI / 2; belt.position.set(-5.775, 3.56, -0.468); g.add(belt);
  }

  // ---------- 玻璃（窗洞前）+ 一点反光
  {
    const gm = new THREE.MeshPhysicalMaterial({
      color: 0xbcd9ee, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0,
      clearcoat: 1.0, clearcoatRoughness: 0.03, ior: 1.45, reflectivity: 0.45,
      envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide,
    });
    gm.userData.fixed = true;
    addPlane(g, WIN.w, WIN.h, gm, WIN.x, WIN.y, -0.372, { renderOrder: 3 });
    // 斜向弱反光
    const sheenTex = canvasTex(128, 256, (gg, w, h) => {
      gg.clearRect(0, 0, w, h);
      const gr = gg.createLinearGradient(0, 0, w, h * 0.6);
      gr.addColorStop(0, 'rgba(190,214,235,0)'); gr.addColorStop(0.42, 'rgba(200,222,240,0.38)'); gr.addColorStop(0.5, 'rgba(200,222,240,0.05)'); gr.addColorStop(0.62, 'rgba(200,222,240,0.26)'); gr.addColorStop(1, 'rgba(190,214,235,0)');
      gg.fillStyle = gr; gg.fillRect(0, 0, w, h);
    });
    const sm = basic(0xffffff, { map: sheenTex, transparent: true, opacity: 0.5, depthWrite: false });
    addPlane(g, WIN.w, WIN.h, sm, WIN.x, WIN.y, -0.368, { renderOrder: 4 });
  }

  // ---------- 3D 猫
  const cat = buildCat(g);
  ctx.updaters.push((t) => cat.update(t));

  return { g, cat, roomLight, fillLight };
}
