// ============================================================================
// 雨夜便利店街角 · v2 写实雨水特效层 (fx.js)
// ----------------------------------------------------------------------------
// 全部为世界空间真 3D / 屏幕空间投影采样，不用朝向相机的 sprite 雨：
//   1. 雨：3 层 InstancedBufferGeometry 细长锥体雨丝（near/mid/far，共约 6650 条），
//      风斜、循环下落；按 11 盏场景灯的解析衰减逐顶点染色（只有被灯照到的雨才亮）。
//   2. 水洼：单一 mesh 实例化椭圆融合 SDF + 噪声软边；平面反射 RT（镜像相机 + 斜裁剪近平面）
//      屏幕空间投影采样；3 层程序化雨滴同心涟漪梯度扰动 + 菲涅尔 + 微表面。
//   3. 湿地面水膜：加色/混合叠加的平面反射（竖向拖尾 7-tap 模糊 + 噪声湿斑 + 微闪）。
//   4. 3D 溅水：Instanced 皇冠水花 + 飞溅小水珠 + 地面扩散涟漪环（含檐滴落点）。
//   5. 檐滴：Instanced 水滴（悬挂生长 → 加速下落 → 落点皇冠+涟漪），雨棚前沿 8 处 + 侧沿/招牌边。
//   6. 玻璃雨痕：橱窗 + 门玻璃贴面透明 shader（静态水珠 + 下滑水痕拖尾 + 高光）。
//   7. 体积光：路灯冷白锥 + 雨棚暖光幕（fbm 噪声 + 视角边缘软衰减）；低空薄雾。
// 所有动画只依赖 uTime（= ctx time，?still 冻结完全可复现），无每帧对象创建。
// 可调参数集中在 CFG；几何/摆放常量在下方 PUDDLES / DRIP_EMITTERS / GROUND_ZONES。
// ============================================================================
import * as THREE from 'three';
import { mulberry32 } from './core.js';

const TAU = Math.PI * 2;
const mod = (a, b) => ((a % b) + b) % b;

// ============================================================================
// CFG — 调参入口
// ============================================================================
const CFG = {
  mirrorY: 0.07,      // 反射平面高度（水洼 / 水膜近似共用；≈ 路面上方 6.5cm）
  reflScale: 0.42,    // 反射 RT 相对 drawingBuffer 的分辨率倍率（桌面 0.42 ≈ 672×420 @1600×1000）
  reflScaleMobile: 0.32,
  reflStaticMs: 190,  // 相机静止时反射 RT 的刷新间隔（ms）——静止时倒影无需每帧重渲
  autoThrottle: true, // 相机移动中帧时间过高时自动降反射分辨率 / 隔帧
  rain: {
    height: 11.2,     // 雨体积高度
    gain: 0.95,       // 雨丝总亮度（灯光染色后的乘数）≈ v2 的 95%
    ambient: [0.0125, 0.016, 0.0265], // 未被灯照到的雨：深蓝微光（线性空间，≈ v2 的 90%）
    windX: 0.105, windZ: 0.034,     // 风斜率（水平位移/垂直位移）
    near: { count: 800, x: [-5.5, 12.5], z: [-2.0, 14.5], len: [0.48, 0.88], rad: [0.0038, 0.0060], speed: [10.0, 13.2], alpha: [0.68, 0.96] },
    mid: { count: 2400, x: [-8.5, 9.8], z: [-8.0, 10.5], len: [0.32, 0.58], rad: [0.0026, 0.0038], speed: [9.2, 11.6], alpha: [0.64, 0.95] },
    far: { count: 3050, x: [-9.5, 10.8], z: [-9.0, 11.0], len: [0.20, 0.39], rad: [0.0020, 0.0031], speed: [8.4, 10.6], alpha: [0.62, 0.93] },
    fadeNearCam: [1.0, 3.0], // 距相机 < 3m 的雨丝渐隐（近景柔和，避免贴脸粗长白线）
  },
  puddle: {
    gain: 1.28,       // 倒影强度
    fres: 0.42,       // 基础反射率（掠射时升到 1）
    ripple: 0.0024,   // 涟漪法线扰动（屏幕 UV 幅度）
    alpha: 0.74,      // 水洼不透明度（= 多深地盖住底面）
  },
  sheen: {
    gain: 2.6,        // 湿路面倒影增益（乘以 fres）
    fres: 0.10,
    alpha: 0.42,      // 湿膜压暗底面的比例 + 倒影混合
    smear: 0.0065,    // 屏幕竖向拖尾步长（uv）
  },
  splash: { gain: 1.0, crownCount: 228, dropCount: 204, ringCount: 144 },
  drip: { gain: 1.0 },
  glass: { gain: 1.0 },
  mist: { gainLamp: 0.094, gainAwning: 0.070, gainFog: 0.058 },
};

// 场景灯（用于给雨/溅水/檐滴染色；线性空间）。第 10 盏 = 信号灯，颜色随 14s 周期变化。
const LIGHT_DEFS = [
  { p: [0.0, 1.65, 1.25], c: 0xffc98a, i: 0.95, r: 5.6 },   // 0 橱窗暖光
  { p: [1.54, 1.55, 1.25], c: 0xffd7a6, i: 0.80, r: 4.4 },  // 1 门内暖光
  { p: [0.0, 2.10, 1.75], c: 0xffd9a2, i: 0.50, r: 3.4 },   // 2 雨棚下
  { p: [-0.30, 3.05, 1.15], c: 0x8ff0df, i: 0.30, r: 3.4 }, // 3 青绿招牌
  { p: [2.45, 4.55, 3.72], c: 0xcfe0ff, i: 1.25, r: 6.8 },  // 4 路灯冷白
  { p: [2.80, 1.55, -1.75], c: 0xb8e6ff, i: 0.60, r: 3.0 }, // 5 贩卖机青白
  { p: [-3.95, 3.35, 0.35], c: 0xff4fa0, i: 0.62, r: 4.4 }, // 6 邻楼霓虹粉
  { p: [-4.13, 0.72, 0.60], c: 0xffc98a, i: 0.42, r: 2.6 }, // 7 A 字灯箱
  { p: [-5.15, 3.50, -0.25], c: 0xffc27a, i: 0.42, r: 3.4 },// 8 邻楼 2F 暖窗
  { p: [4.69, 3.39, -5.10], c: null, i: 0.80, r: 4.0 },     // 9 信号灯（动态色）
  { p: [1.74, 2.30, -3.20], c: 0xffc987, i: 0.42, r: 3.0 }, // 10 后门
];
const SIGNAL_COLORS = [0x4cf0b4, 0xffd45a, 0xff6a5a]; // 0–6s 绿 / 6–8s 黄 / 8–14s 红

// 水洼：x,z 中心；rx,rz 基础半径；rot 旋转；y 水面高度；seed 形状种子
const PUDDLES = [
  // 前方路面
  { x: -2.35, z: 4.48, rx: 1.62, rz: 0.72, rot: 0.04, y: 0.0240, seed: 1.3 },
  { x: 0.80, z: 5.26, rx: 1.10, rz: 0.48, rot: -0.06, y: 0.0240, seed: 2.7 },
  { x: 2.42, z: 4.28, rx: 0.78, rz: 0.46, rot: 0.10, y: 0.0240, seed: 4.1 },
  { x: 5.05, z: 2.55, rx: 0.58, rz: 0.92, rot: 0.00, y: 0.0240, seed: 5.9 },
  { x: 4.95, z: -2.20, rx: 0.68, rz: 1.05, rot: 0.03, y: 0.0240, seed: 7.2 },
  { x: 4.72, z: 5.04, rx: 0.82, rz: 0.62, rot: 0.08, y: 0.0240, seed: 8.4 },
  { x: 5.42, z: 0.52, rx: 0.52, rz: 0.74, rot: 0.00, y: 0.0240, seed: 9.6 }, // 正对信号灯倒影
  { x: -0.62, z: 3.86, rx: 0.52, rz: 0.26, rot: 0.12, y: 0.0240, seed: 10.8 },
  // 人行道
  { x: 0.05, z: 1.98, rx: 0.64, rz: 0.36, rot: 0.00, y: 0.1370, seed: 12.1 },
  { x: 1.58, z: 1.68, rx: 0.46, rz: 0.32, rot: 0.00, y: 0.1370, seed: 13.6 },  // 门口
  { x: 2.72, z: 2.22, rx: 0.40, rz: 0.40, rot: 0.20, y: 0.1370, seed: 15.2 },
  { x: 2.74, z: -0.55, rx: 0.30, rz: 0.52, rot: 0.00, y: 0.1370, seed: 16.7 },
  // 停车位 / 巷内
  { x: -4.95, z: 2.30, rx: 0.60, rz: 0.42, rot: 0.08, y: 0.0770, seed: 18.3 },
  { x: -3.68, z: 1.22, rx: 0.36, rz: 0.32, rot: 0.00, y: 0.0770, seed: 19.9 },
  { x: -3.68, z: -0.55, rx: 0.36, rz: 0.50, rot: 0.00, y: 0.0770, seed: 21.4 },
  { x: -3.62, z: -2.55, rx: 0.42, rz: 0.72, rot: 0.05, y: 0.0770, seed: 23.1 },
  // 后巷
  { x: 0.25, z: -4.35, rx: 0.85, rz: 0.48, rot: 0.05, y: 0.0770, seed: 25.7 },
];

// 湿地面水膜矩形（x0,x1,z0,z1, y, kind: 0=road 1=walk 2=lot/alley）
const SHEEN_RECTS = [
  [-6.0, 6.0, 3.40, 6.0, 0.0145, 0],
  [3.60, 6.0, -6.0, 3.40, 0.0145, 0],
  [-2.90, 3.60, 0.40, 3.36, 0.1305, 1],
  [2.24, 3.60, -6.0, 0.40, 0.1305, 1],
  [-6.0, -2.90, 0.40, 3.40, 0.0705, 2],
  [-6.0, -2.90, -6.0, 0.40, 0.0705, 2],
  [-2.90, 2.20, -6.0, -3.05, 0.0705, 2],
];

// 溅水/涟漪落点区域（避开店内、墙体、人行道外侧）
const GROUND_ZONES = [
  { x0: -5.7, x1: 5.7, z0: 3.55, z1: 5.85, y: 0.0240, w: 0.42, ringY: 0.0270, crownY: 0.0280 },  // 前方路面
  { x0: 3.70, x1: 5.85, z0: -5.8, z1: 3.50, y: 0.0240, w: 0.24, ringY: 0.0270, crownY: 0.0280 }, // 右侧路面
  { x0: -2.8, x1: 3.5, z0: 0.55, z1: 3.25, y: 0.1370, w: 0.16, ringY: 0.1400, crownY: 0.1410 },   // 前方人行道
  { x0: 2.3, x1: 3.5, z0: -5.8, z1: 0.30, y: 0.1370, w: 0.05, ringY: 0.1400, crownY: 0.1410 },    // 右侧人行道
  { x0: -5.8, x1: -3.0, z0: 0.55, z1: 3.25, y: 0.0770, w: 0.08, ringY: 0.0800, crownY: 0.0810 },  // 停车位
  { x0: -4.3, x1: -2.95, z0: -5.2, z1: 0.30, y: 0.0770, w: 0.03, ringY: 0.0800, crownY: 0.0810 },// 巷
  { x0: -2.8, x1: 2.1, z0: -5.8, z1: -3.15, y: 0.0770, w: 0.02, ringY: 0.0800, crownY: 0.0810 }, // 后巷
];
// 落点避让矩形 [x0,x1,z0,z1]（道具/杆件脚下）
const BLOCK_RECTS = [
  [2.16, 3.02, -2.34, -1.18],   // 贩卖机
  [2.2, 2.84, -1.26, -0.42],    // 回收箱
  [2.24, 2.94, 0.44, 1.02],     // 垃圾桶
  [-4.24, -2.9, 0.88, 1.9],     // 自行车 1
  [2.42, 3.3, -4.6, -3.52],     // 自行车 2
  [-3.54, -2.84, 2.46, 3.34],   // 锥桶
  [2.46, 3.02, 2.44, 3.0],      // 邮筒
  [3.06, 3.58, 2.9, 3.42],      // 电线杆
  [-5.96, -5.46, -5.6, -5.0],   // 远杆
  [5.36, 5.9, -5.62, -5.1],     // 信号灯杆
  [-4.4, -3.86, -0.14, 0.4],    // A 字灯箱
  [-3.04, -2.12, 2.6, 3.28],    // 告示牌
  [1.92, 2.32, 1.26, 1.76],     // 旗 1
  [-2.82, -2.34, 1.42, 1.9],    // 旗 2
  [2.04, 3.5, 3.2, 3.5],        // 护栏（前）
  [3.38, 3.66, 2.0, 3.3],       // 护栏（右）
  [3.38, 3.66, -3.5, -0.6],     // 护栏（右）
];

// 檐滴发射点：x,z 位置；y 檐口高度；ground 落点地面；P 周期；size 水滴半径；hang 悬挂时长；hero 在 ?still=8.6 附近故意排的落地时刻
const DRIP_EMITTERS = [
  { x: -2.55, y: 2.288, z: 1.508, ground: 0.1215, P: 2.6, size: 0.032, hang: 0.62, hero: 8.66 },
  { x: -1.82, y: 2.288, z: 1.508, ground: 0.1215, P: 3.1, size: 0.036, hang: 0.70, hero: 8.82 },
  { x: -1.08, y: 2.288, z: 1.508, ground: 0.1215, P: 2.4, size: 0.030, hang: 0.55, hero: 8.60 },
  { x: -0.36, y: 2.288, z: 1.508, ground: 0.1215, P: 3.4, size: 0.038, hang: 0.85, hero: 9.68 }, // 8.6 时正悬挂
  { x: 0.34, y: 2.288, z: 1.508, ground: 0.1215, P: 2.9, size: 0.032, hang: 0.60, hero: 8.90 },
  { x: 0.98, y: 2.288, z: 1.508, ground: 0.1215, P: 2.3, size: 0.031, hang: 0.52, hero: 8.72 },
  { x: 1.50, y: 2.288, z: 1.508, ground: 0.1215, P: 2.8, size: 0.036, hang: 0.66, hero: 8.76 },
  { x: 1.94, y: 2.288, z: 1.508, ground: 0.1215, P: 3.2, size: 0.033, hang: 0.72, hero: 9.04 },
  { x: 2.205, y: 2.300, z: 0.86, ground: 0.1215, P: 2.7, size: 0.030, hang: 0.58, hero: 8.84 },
  { x: 2.205, y: 2.300, z: 1.28, ground: 0.1215, P: 3.0, size: 0.034, hang: 0.64, hero: 9.12 },
  { x: -2.82, y: 2.300, z: 0.78, ground: 0.1215, P: 2.5, size: 0.030, hang: 0.56, hero: 8.78 },
  { x: -2.82, y: 2.300, z: 1.25, ground: 0.1215, P: 2.9, size: 0.032, hang: 0.62, hero: 9.24 },
  { x: 2.36, y: 2.060, z: -1.00, ground: 0.1215, P: 2.8, size: 0.032, hang: 0.60, hero: 8.86 }, // 招牌边
];

// ============================================================================
// GLSL 公共片段
// ============================================================================
const GLSL_NOISE = `
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = h21(i); float b = h21(i + vec2(1.0, 0.0)); float c = h21(i + vec2(0.0, 1.0)); float d = h21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float fbm2(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return s; }
`;

const GLSL_LIGHTS = `
#define NL 11
uniform vec3 uLPos[NL];
uniform vec3 uLCol[NL];
uniform float uLRad[NL];
uniform vec3 uAmbient;
vec3 lightAt(vec3 p) {
  vec3 c = uAmbient;
  for (int i = 0; i < NL; i++) {
    vec3 d = uLPos[i] - p;
    float dist = length(d);
    float a = max(1.0 - dist / uLRad[i], 0.0);
    c += uLCol[i] * (a * a);
  }
  return c;
}
vec3 lightAtRain(vec3 p) {
  // 雨丝染色：灯上方的雨只吃 30% 光（灯罩朝下），避免整片夜空被招牌/路灯染亮
  vec3 c = uAmbient;
  for (int i = 0; i < NL; i++) {
    vec3 d = uLPos[i] - p;
    float dist = length(d);
    float a = max(1.0 - dist / uLRad[i], 0.0);
    a *= a;
    if (p.y > uLPos[i].y + 0.45) a *= 0.30;
    c += uLCol[i] * a;
  }
  return c;
}
`;

// ============================================================================
// 小工具
// ============================================================================
function makeLightUniforms() {
  const pos = [], col = [], rad = [];
  for (const d of LIGHT_DEFS) {
    pos.push(new THREE.Vector3(d.p[0], d.p[1], d.p[2]));
    const c = new THREE.Color(d.c === null ? SIGNAL_COLORS[0] : d.c);
    c.multiplyScalar(d.i);
    col.push(new THREE.Vector3(c.r, c.g, c.b));
    rad.push(d.r);
  }
  return {
    uLPos: { value: pos },
    uLCol: { value: col },
    uLRad: { value: rad },
    uAmbient: { value: new THREE.Vector3(CFG.rain.ambient[0], CFG.rain.ambient[1], CFG.rain.ambient[2]) },
  };
}

function pickGround(rnd) {
  let total = 0;
  for (const g of GROUND_ZONES) total += g.w;
  for (let tries = 0; tries < 40; tries++) {
    let r = rnd() * total, zone = GROUND_ZONES[0];
    for (const g of GROUND_ZONES) { r -= g.w; if (r <= 0) { zone = g; break; } }
    const x = zone.x0 + rnd() * (zone.x1 - zone.x0);
    const z = zone.z0 + rnd() * (zone.z1 - zone.z0);
    let bad = false;
    for (const b of BLOCK_RECTS) {
      if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) { bad = true; break; }
    }
    if (!bad) return { x, z, zone };
  }
  return { x: 0, z: 5.0, zone: GROUND_ZONES[0] };
}

// 细长锥体（雨丝 / 小水珠共用）：radial=(cos a, t, sin a)，t: 0=尾(上) 1=头(下)
function makeTaperGeometry(radialSeg, seg) {
  const pos = [], radial = [], idx = [];
  for (let iy = 0; iy <= seg; iy++) {
    const t = iy / seg;
    for (let ia = 0; ia <= radialSeg; ia++) {
      const a = (ia / radialSeg) * TAU;
      const x = Math.cos(a), z = Math.sin(a);
      pos.push(x, t, z);
      radial.push(x, t, z);
    }
  }
  for (let iy = 0; iy < seg; iy++) {
    for (let ia = 0; ia < radialSeg; ia++) {
      const a = iy * (radialSeg + 1) + ia, b = a + 1, c = a + radialSeg + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('radial', new THREE.BufferAttribute(new Float32Array(radial), 3));
  g.setIndex(idx);
  return g;
}

function makeCrownGeometry() {
  // 皇冠：底部细环 → 中部外扩 → 顶部 9 个尖刺的波浪口沿
  const A = 24;
  const pos = [], idx = [];
  const rings = [[0.30, 0.0, 0.0], [0.45, 0.42, 0.14], [0.50, 0.65, 0.38]];
  for (let r = 0; r < 3; r++) {
    for (let ia = 0; ia <= A; ia++) {
      const a = (ia / A) * TAU;
      const spike = Math.pow(0.5 + 0.5 * Math.cos(a * 9.0), 1.5);
      let rad = rings[r][0], y = rings[r][1];
      if (r === 2) { rad += 0.10 * spike; y += rings[r][2] * spike; }
      else if (r === 1) { y += rings[r][2] * spike; }
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
    }
  }
  for (let r = 0; r < 2; r++) {
    for (let ia = 0; ia < A; ia++) {
      const a = r * (A + 1) + ia, b = a + 1, c = a + A + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  return g;
}

function makeRingGeometry() {
  // 地面涟漪环：3 圈（内 α0、中 α1、外 α0），单位圆 XZ 平面
  const A = 28, radii = [0.70, 0.87, 1.0], alphas = [0.0, 1.0, 0.0];
  const pos = [], edge = [], idx = [];
  for (let r = 0; r < 3; r++) {
    for (let ia = 0; ia <= A; ia++) {
      const a = (ia / A) * TAU;
      pos.push(Math.cos(a) * radii[r], 0, Math.sin(a) * radii[r]);
      edge.push(alphas[r]);
    }
  }
  for (let r = 0; r < 2; r++) {
    for (let ia = 0; ia < A; ia++) {
      const a = r * (A + 1) + ia, b = a + 1, c = a + A + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(edge), 1));
  g.setIndex(idx);
  return g;
}

function makeFrustumGeometry(topRx, topRz, botRx, botRz, h, radial, hseg) {
  // 灯下体积光幕：椭圆截面的开口锥台
  const pos = [], idx = [];
  for (let iy = 0; iy <= hseg; iy++) {
    const t = iy / hseg;
    const rx = botRx + (topRx - botRx) * t, rz = botRz + (topRz - botRz) * t;
    for (let ia = 0; ia <= radial; ia++) {
      const a = (ia / radial) * TAU;
      pos.push(Math.cos(a) * rx, t * h, Math.sin(a) * rz);
    }
  }
  for (let iy = 0; iy < hseg; iy++) {
    for (let ia = 0; ia < radial; ia++) {
      const a = iy * (radial + 1) + ia, b = a + 1, c = a + radial + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function addInstanced(fx, geo, mat, attrs, count, name, order) {
  for (const [k, arr, size] of attrs) {
    geo.setAttribute(k, new THREE.InstancedBufferAttribute(arr, size));
  }
  geo.instanceCount = count;
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = order;
  m.name = name;
  fx.add(m);
  return m;
}

// ============================================================================
// buildFx
// ============================================================================
export function buildFx(ctx) {
  const { camera, renderer } = ctx;
  const isMobile = !!ctx.isMobile;
  const rnd = mulberry32(0x5eed2026);

  const fx = new THREE.Group();
  fx.name = 'fx-v2';
  ctx.root.add(fx);
  ctx.refs.fx = fx;

  // ---- 共享 uniforms ----
  const LU = makeLightUniforms();
  const uTime = { value: 0 };
  const uCamPos = { value: new THREE.Vector3() };
  const uMirrorVP = { value: new THREE.Matrix4() };
  const uRefl = { value: null };
  const timeMats = [];
  const reg = (m) => { timeMats.push(m); return m; };

  // ==========================================================================
  // 1. 平面反射 RT（镜像相机 + 斜裁剪近平面）
  // ==========================================================================
  const mirror = (() => {
    const size = new THREE.Vector2();
    renderer.getDrawingBufferSize(size);
    let scale = isMobile ? CFG.reflScaleMobile : CFG.reflScale;
    const rt = new THREE.WebGLRenderTarget(
      Math.max(2, Math.round(size.x * scale)), Math.max(2, Math.round(size.y * scale)),
      { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false }
    );
    rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping;
    const mcam = new THREE.PerspectiveCamera();
    const vp = uMirrorVP.value;
    const MY = CFG.mirrorY;
    const plane = new THREE.Plane();
    const nrm = new THREE.Vector3(0, 1, 0), pt = new THREE.Vector3();
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
    const q = new THREE.Vector4(), clip = new THREE.Vector4();
    const state = {
      frames: 0, ema: 16, lastMs: 0, scale, w: rt.width, h: rt.height, mode: 'static',
      renders: 0, staticMs: CFG.reflStaticMs, moveSkip: 1, every: 1, lastT: performance.now(),
    };
    const prevPos = new THREE.Vector3(1e9, 0, 0), prevQuat = new THREE.Quaternion();
    let prevAspect = -1, prevFov = -1, movedFrames = 0, lastRenderFrame = -100, lastRenderT = 0;

    function update() {
      const now = performance.now();
      const d = now - state.lastT; state.lastT = now;
      if (d > 0 && d < 120) state.ema = state.ema * 0.94 + d * 0.06;
      state.frames++;
      state.lastMs = state.ema;

      // 尺寸跟随 drawingBuffer
      renderer.getDrawingBufferSize(size);
      const w = Math.max(2, Math.round(size.x * state.scale)), h = Math.max(2, Math.round(size.y * state.scale));
      let resized = false;
      if (w !== state.w || h !== state.h) { state.w = w; state.h = h; rt.setSize(w, h); resized = true; }

      // 相机是否移动 → 移动中按帧/隔帧刷新反射；静止后反射只需按 CFG.reflStaticMs 低频刷新
      // （倒影内容在相机和主场景静止时不变；涟漪动画在 shader 中独立推进，不依赖 RT 刷新）
      camera.updateMatrixWorld();
      const moved = camera.position.distanceToSquared(prevPos) > 1e-7
        || Math.abs(1 - Math.abs(camera.quaternion.dot(prevQuat))) > 1e-8
        || camera.aspect !== prevAspect || camera.fov !== prevFov;
      if (moved) {
        prevPos.copy(camera.position); prevQuat.copy(camera.quaternion);
        prevAspect = camera.aspect; prevFov = camera.fov;
        movedFrames = 12;
      } else if (movedFrames > 0) movedFrames--;
      const moving = movedFrames > 0;
      state.mode = moving ? 'moving' : 'static';

      // 自适应 QoS：只在相机移动时降档（静止时不动画质，避免误伤）；静止时帧慢则放宽刷新间隔
      if (CFG.autoThrottle && state.frames > 90) {
        if (moving) {
          if (state.ema > 21.5 && state.moveSkip < 2) state.moveSkip = 2;
          if (state.ema > 26 && state.scale > 0.26) state.scale = Math.max(0.26, state.scale * 0.86);
        } else {
          if (state.ema > 24) state.staticMs = Math.min(420, state.staticMs + 6);
          else if (state.ema < 21 && state.staticMs > CFG.reflStaticMs) state.staticMs = Math.max(CFG.reflStaticMs, state.staticMs - 4);
        }
      }

      let due = resized;
      if (moving) due = due || moved || (state.frames - lastRenderFrame) > state.moveSkip;
      else due = due || (now - lastRenderT) > state.staticMs;
      if (!due) return;
      state.every = moving ? state.moveSkip + 1 : 0;

      camera.updateMatrixWorld();
      const p = camera.position;
      const forward = v1.set(0, 0, -1).applyQuaternion(camera.quaternion).add(p);
      const vcamPos = v2.set(p.x, 2 * MY - p.y, p.z);
      const vtarget = v3.set(forward.x, 2 * MY - forward.y, forward.z);
      const vup = v4.set(0, 1, 0).applyQuaternion(camera.quaternion); vup.y = -vup.y;
      mcam.position.copy(vcamPos);
      mcam.up.copy(vup);
      mcam.lookAt(vtarget);
      mcam.near = camera.near; mcam.far = camera.far;
      mcam.fov = camera.fov; mcam.aspect = camera.aspect;
      mcam.updateMatrixWorld();
      mcam.projectionMatrix.copy(camera.projectionMatrix);
      // 斜裁剪：把近平面贴到水面 y = MY，切掉水面以下（含底座）
      plane.setFromNormalAndCoplanarPoint(nrm.set(0, 1, 0), pt.set(0, MY, 0));
      plane.applyMatrix4(mcam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = mcam.projectionMatrix.elements;
      q.x = (Math.sign(clip.x) + e[8]) / e[0];
      q.y = (Math.sign(clip.y) + e[9]) / e[5];
      q.z = -1.0;
      q.w = (1.0 + e[10]) / e[14];
      clip.multiplyScalar(2.0 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1.0 - 0.003; e[14] = clip.w;
      mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
      vp.multiplyMatrices(mcam.projectionMatrix, mcam.matrixWorldInverse);

      const prev = renderer.getRenderTarget();
      const wasVisible = fx.visible;
      fx.visible = false;
      renderer.setRenderTarget(rt);
      renderer.render(ctx.scene, mcam);
      renderer.setRenderTarget(prev);
      fx.visible = wasVisible;
      lastRenderFrame = state.frames;
      lastRenderT = now;
      state.renders++;
    }
    return { rt, update, state };
  })();
  uRefl.value = mirror.rt.texture;

  // ==========================================================================
  // 2. 雨（3 层 Instanced 细锥）
  // ==========================================================================
  const rainExclude = [
    [-2.95, 2.28, -3.12, 1.60],  // 便利店 + 雨棚投影（雨棚下不落雨）
    [-6.05, -4.32, -5.40, 0.45], // 邻楼
  ];
  function inExcluded(x, z) {
    for (const b of rainExclude) if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) return true;
    return false;
  }
  const rainMat = reg(new THREE.ShaderMaterial({
    uniforms: {
      ...LU, uTime, uCamPos,
      uWind: { value: new THREE.Vector2(CFG.rain.windX, CFG.rain.windZ) },
      uHeight: { value: CFG.rain.height },
      uGain: { value: CFG.rain.gain },
      uFade: { value: new THREE.Vector2(CFG.rain.fadeNearCam[0], CFG.rain.fadeNearCam[1]) },
      uCamDist: { value: 20.3 }, // 相机到场景中心距离：用于按取景距离补偿雨丝长度/粗细（竖屏手机默认机位 ~66m）
    },
    vertexShader: `
      ${GLSL_LIGHTS}
      uniform float uTime; uniform vec2 uWind; uniform float uHeight; uniform float uGain;
      uniform vec3 uCamPos; uniform vec2 uFade; uniform float uCamDist;
      attribute vec3 aBase; attribute vec4 aParam; attribute vec3 radial;
      varying vec3 vColor; varying float vAlpha; varying float vY;
      void main() {
        // 取景越远（竖屏手机自动后退 / 用户拉远）：只把雨丝「加粗到 1~2px」、长度只微调 1.15×，
        // 否则远机位会变成一堵长雨帘；桌面默认机位 comp≈1，完全不受影响。
        float comp = clamp(uCamDist / 20.3, 1.0, 3.6);
        float distT = clamp((comp - 1.0) / 2.2, 0.0, 1.0);
        float spd = aParam.x;
        float len = aParam.y * mix(1.0, 1.15, distT);
        float rad = aParam.z * pow(comp, 1.7);
        float travel = mod(aBase.z + spd * uTime, uHeight);
        float headY = uHeight - travel;
        vec3 down = normalize(vec3(uWind.x, -1.0, uWind.y));
        vec3 rt = normalize(cross(down, vec3(0.0, 0.0, 1.0)));
        vec3 upv = cross(rt, down);
        vec3 head = vec3(aBase.x + uWind.x * travel, headY, aBase.y + uWind.y * travel);
        float t = radial.y;
        vec3 p = head - down * ((1.0 - t) * len);
        float rr = rad * (0.40 + 0.60 * t);
        p += rt * (radial.x * rr) + upv * (radial.z * rr);
        float yfade = smoothstep(0.0, 0.45, p.y) * (1.0 - smoothstep(uHeight - 1.6, uHeight, p.y));
        float camfade = smoothstep(uFade.x, uFade.y, distance(p, uCamPos));
        // 拉远后屏幕被雨覆盖的比例更大，alpha 要降到 ~0.6×（竖屏目标 0.2~0.3 有效透明度）
        float distA = mix(1.0, 0.66, distT);
        vAlpha = (0.22 + 0.78 * t) * yfade * camfade * aParam.w * distA;
        vColor = lightAtRain(p) * uGain;
        vY = p.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha; varying float vY;
      void main() {
        if (vY < 0.0) discard;
        gl_FragColor = vec4(vColor, vAlpha);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
  }));
  for (const key of ['near', 'mid', 'far']) {
    const def = CFG.rain[key];
    const n = isMobile ? Math.round(def.count * 0.5) : def.count;
    const geo = makeTaperGeometry(5, 2);
    const aBase = new Float32Array(n * 3), aParam = new Float32Array(n * 4);
    let i = 0, guard = 0;
    while (i < n && guard < n * 20) {
      guard++;
      const x = def.x[0] + rnd() * (def.x[1] - def.x[0]);
      const z = def.z[0] + rnd() * (def.z[1] - def.z[0]);
      if (inExcluded(x, z)) continue;
      aBase[i * 3] = x; aBase[i * 3 + 1] = z; aBase[i * 3 + 2] = rnd() * CFG.rain.height;
      aParam[i * 4] = def.speed[0] + rnd() * (def.speed[1] - def.speed[0]);
      aParam[i * 4 + 1] = def.len[0] + rnd() * (def.len[1] - def.len[0]);
      aParam[i * 4 + 2] = def.rad[0] + rnd() * (def.rad[1] - def.rad[0]);
      aParam[i * 4 + 3] = def.alpha[0] + rnd() * (def.alpha[1] - def.alpha[0]);
      i++;
    }
    addInstanced(fx, geo, rainMat, [['aBase', aBase, 3], ['aParam', aParam, 4]], i, 'fx-rain-' + key, 10);
  }

  // ==========================================================================
  // 3. 水洼（真反射 + 涟漪 + 有机轮廓）
  // ==========================================================================
  const puddleMat = reg(new THREE.ShaderMaterial({
    uniforms: {
      ...LU, uTime, uCamPos, uMirrorVP, uRefl,
      uGain: { value: CFG.puddle.gain },
      uFres: { value: CFG.puddle.fres },
      uRipple: { value: CFG.puddle.ripple },
      uAlpha: { value: CFG.puddle.alpha },
    },
    vertexShader: `
      attribute vec2 aLocal; attribute vec4 aPud; attribute vec4 aPud2;
      varying vec3 vWorld; varying vec2 vLoc; varying vec2 vPud; varying float vSeed;
      void main() {
        float lx = aLocal.x, lz = aLocal.y;
        float c = aPud2.x, s = aPud2.y;
        vec3 p = vec3(aPud.x + c * lx - s * lz, aPud2.z, aPud.y + s * lx + c * lz);
        vWorld = p; vLoc = vec2(lx, lz); vPud = aPud.zw; vSeed = aPud2.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uRefl;
      uniform mat4 uMirrorVP;
      uniform vec3 uCamPos;
      uniform float uTime, uGain, uFres, uRipple, uAlpha;
      varying vec3 vWorld; varying vec2 vLoc; varying vec2 vPud; varying float vSeed;
      ${GLSL_NOISE}
      void rippleField(vec2 p, float t, out vec2 grad, out float hi) {
        grad = vec2(0.0); hi = 0.0;
        for (int L = 0; L < 3; L++) {
          float fl = float(L);
          float sc = L == 0 ? 0.78 : (L == 1 ? 0.52 : 0.36);
          vec2 q = p / sc + vec2(fl * 0.41 + 3.1, fl * 0.73 + 7.7);
          vec2 id = floor(q); vec2 f = fract(q) - 0.5;
          float h1 = h21(id + fl * 17.0 + 1.0);
          float h2 = h21(id + fl * 29.0 + 5.0);
          float h3 = h21(id + fl * 13.0 + 9.0);
          float per = 1.3 + 1.7 * h1;
          float age = mod(t + h2 * per, per);
          vec2 c = (vec2(h3, h21(id + 7.7 + fl * 3.3)) - 0.5) * 0.52;
          vec2 dv = f - c; float d = length(dv);
          float rad = age * 0.30;
          float w = 0.060;
          float x = (d - rad) / w;
          float env = exp(-x * x * 1.7) * exp(-age * 1.5) * smoothstep(0.0, 0.06, age);
          vec2 dir = dv / max(d, 1e-4);
          grad += dir * (-2.0 * 1.7 * x / w) * env * 0.35;
          hi += env;
        }
      }
      void main() {
        vec2 q = vLoc / max(vPud, vec2(0.05));
        float sd = length(q / vec2(0.66, 0.64)) - 1.0;
        float a = h11(vSeed * 13.7 + 0.7) * 6.28318;
        vec2 d = vec2(cos(a), sin(a));
        float r1 = h11(vSeed * 7.1 + 1.3);
        float r2 = h11(vSeed * 3.7 + 5.2);
        float r3 = h11(vSeed * 11.3 + 2.4);
        float r4 = h11(vSeed * 5.9 + 8.8);
        sd = min(sd, length((q - d * (0.44 + 0.12 * r1)) / (0.40 + 0.10 * r2)) - 1.0);
        sd = min(sd, length((q + d * (0.44 + 0.10 * r2)) / (0.38 + 0.12 * r3)) - 1.0);
        sd = min(sd, length((q + vec2(-d.y, d.x) * (0.40 + 0.08 * r3)) / (0.34 + 0.12 * r4)) - 1.0);
        sd = min(sd, length((q - vec2(-d.y, d.x) * (0.36 + 0.10 * r1)) / (0.32 + 0.12 * r2)) - 1.0);
        float nz = fbm2(vLoc * 1.7 + vec2(vSeed * 2.3, vSeed * 4.1)) - 0.5;
        sd += nz * 0.30;
        float mask = 1.0 - smoothstep(-0.17, 0.20, sd);
        if (mask < 0.004) discard;

        vec3 V = normalize(uCamPos - vWorld);
        float ndv = clamp(V.y, 0.001, 1.0);

        vec2 grad; float hi;
        rippleField(vLoc + vec2(vSeed * 3.1, vSeed * 1.7), uTime, grad, hi);

        float e = 0.05;
        float tt = uTime * 0.55;
        float n0 = fbm2(vLoc * 3.4 + vec2(tt, -tt * 0.7));
        float nx = fbm2((vLoc + vec2(e, 0.0)) * 3.4 + vec2(tt, -tt * 0.7));
        float nz2 = fbm2((vLoc + vec2(0.0, e)) * 3.4 + vec2(tt, -tt * 0.7));
        grad += vec2(nx - n0, nz2 - n0) / e * 0.03;

        vec4 cp = uMirrorVP * vec4(vWorld, 1.0);
        vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
        uv += vec2(grad.x, grad.y) * uRipple;
        vec3 refl = texture2D(uRefl, clamp(uv, vec2(0.002), vec2(0.998))).rgb;

        float fres = uFres + (1.0 - uFres) * pow(1.0 - ndv, 3.0);
        // 夜空环境微光：反射采样到暗部时水洼也不会变成纯黑坑
        vec3 sky = vec3(0.032, 0.042, 0.068) * (0.50 + 0.50 * ndv);
        vec3 col = vec3(0.022, 0.030, 0.048) + sky + refl * (fres * uGain);
        col += vec3(0.014, 0.020, 0.032) * hi * (0.2 + 0.6 * smoothstep(0.0, 0.35, ndv));
        gl_FragColor = vec4(col, mask * uAlpha);
      }`,
    transparent: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: true, side: THREE.FrontSide,
  }));

  {
    const M = 1.45, seg = 9;
    const pos = [], aLocal = [], aPud = [], aPud2 = [], idx = [];
    for (const pd of PUDDLES) {
      const c = Math.cos(pd.rot), s = Math.sin(pd.rot);
      const base = pos.length / 3;
      for (let iz = 0; iz <= seg; iz++) {
        for (let ix = 0; ix <= seg; ix++) {
          const u = (ix / seg * 2 - 1) * M, v = (iz / seg * 2 - 1) * M;
          const lx = u * pd.rx, lz = v * pd.rz;
          pos.push(pd.x + c * lx - s * lz, pd.y, pd.z + s * lx + c * lz);
          aLocal.push(lx, lz);
          aPud.push(pd.x, pd.z, pd.rx, pd.rz);
          aPud2.push(c, s, pd.y, pd.seed);
        }
      }
      for (let iz = 0; iz < seg; iz++) {
        for (let ix = 0; ix < seg; ix++) {
          const a = base + iz * (seg + 1) + ix, b = a + 1, cc = a + seg + 1, d = cc + 1;
          idx.push(a, cc, b, b, cc, d);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('aLocal', new THREE.BufferAttribute(new Float32Array(aLocal), 2));
    geo.setAttribute('aPud', new THREE.BufferAttribute(new Float32Array(aPud), 4));
    geo.setAttribute('aPud2', new THREE.BufferAttribute(new Float32Array(aPud2), 4));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, puddleMat);
    mesh.frustumCulled = false; mesh.renderOrder = 3.2; mesh.name = 'fx-puddles';
    fx.add(mesh);
  }

  // ==========================================================================
  // 4. 湿地面水膜（反射 + 竖向拖尾 + 湿斑 + 微闪）
  // ==========================================================================
  const sheenMat = reg(new THREE.ShaderMaterial({
    uniforms: {
      ...LU, uTime, uCamPos, uMirrorVP, uRefl,
      uGain: { value: CFG.sheen.gain },
      uFres: { value: CFG.sheen.fres },
      uAlpha: { value: CFG.sheen.alpha },
      uSmear: { value: CFG.sheen.smear },
    },
    vertexShader: `
      attribute float aKind;
      varying vec3 vWorld; varying float vKind;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz; vKind = aKind;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D uRefl;
      uniform mat4 uMirrorVP;
      uniform vec3 uCamPos;
      uniform float uTime, uGain, uFres, uAlpha, uSmear;
      varying vec3 vWorld; varying float vKind;
      ${GLSL_NOISE}
      ${GLSL_LIGHTS}
      void main() {
        vec3 V = normalize(uCamPos - vWorld);
        float ndv = clamp(V.y, 0.0, 1.0);
        float n1 = fbm2(vWorld.xz * 0.55 + 4.0);
        float n2 = fbm2(vWorld.xz * 2.3 + 11.0);
        float bias = vKind < 0.5 ? 0.02 : (vKind < 1.5 ? 0.05 : 0.0);
        float wet = smoothstep(0.27, 0.58, n1 * 0.78 + n2 * 0.32 + bias);
        if (wet < 0.01) discard;

        vec2 p = vWorld.xz;
        float e = 0.035;
        float t = uTime * 0.35;
        float a0 = fbm2(p * 4.2 + vec2(0.0, t));
        float ax = fbm2((p + vec2(e, 0.0)) * 4.2 + vec2(0.0, t));
        float az = fbm2((p + vec2(0.0, e)) * 4.2 + vec2(0.0, t));
        vec2 gr = vec2(ax - a0, az - a0) / e;

        vec4 cp = uMirrorVP * vec4(vWorld, 1.0);
        vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
        uv += gr * 0.0035;
        float wob = fbm2(p * 1.1 + 2.0) - 0.5;
        vec3 refl = vec3(0.0);
        float wsum = 0.0;
        for (int i = 0; i < 7; i++) {
          float o = float(i) - 3.0;
          float w = exp(-o * o * 0.22);
          vec2 suv = uv + vec2(wob * 0.004 * o * 0.3, o * uSmear);
          refl += texture2D(uRefl, clamp(suv, vec2(0.002), vec2(0.998))).rgb * w;
          wsum += w;
        }
        refl /= wsum;
        float fres = uFres + (1.0 - uFres) * pow(1.0 - ndv, 3.0);
        float g1 = h21(floor(vec2(p.x * 64.0, p.y * 96.0)) + floor(uTime * 9.0) * 0.37);
        float spark = smoothstep(0.966, 1.0, g1); // 稀疏微闪（密度约为原先 1/3）
        float lit = clamp(dot(lightAt(vWorld), vec3(0.333)) * 1.7, 0.0, 1.0);
        vec3 col = vec3(0.0045, 0.006, 0.011) + refl * (fres * uGain) + refl * spark * 0.5 * wet * (0.06 + 0.94 * lit);
        gl_FragColor = vec4(col, wet * uAlpha);
      }`,
    transparent: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: true, side: THREE.FrontSide,
  }));

  {
    const pos = [], kind = [], idx = [];
    for (const r of SHEEN_RECTS) {
      const [x0, x1, z0, z1, y, k] = r;
      const b = pos.length / 3;
      pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
      kind.push(k, k, k, k);
      idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(kind), 1));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, sheenMat);
    mesh.frustumCulled = false; mesh.renderOrder = 2.8; mesh.name = 'fx-sheen';
    fx.add(mesh);
  }

  // ==========================================================================
  // 5. 溅水：皇冠 + 水珠 + 涟漪环（含檐滴落点）
  // ==========================================================================
  const crownData = [], ringData = [], dropData = [];
  for (let i = 0; i < CFG.splash.crownCount; i++) {
    const g = pickGround(rnd);
    const per = 1.9 + rnd() * 1.9;
    crownData.push({ x: g.x, y: g.zone.crownY, z: g.z, phase: rnd() * per, per, scale: 0.36 + rnd() * 0.49, alpha: 0.455 + rnd() * 0.245 });
  }
  for (let i = 0; i < CFG.splash.ringCount; i++) {
    const g = pickGround(rnd);
    const per = 1.6 + rnd() * 1.7;
    ringData.push({ x: g.x, y: g.zone.ringY, z: g.z, phase: rnd() * per, per, maxR: 0.06 + rnd() * 0.10, alpha: 0.35 + rnd() * 0.45 });
  }
  for (let i = 0; i < CFG.splash.dropCount; i++) {
    const g = pickGround(rnd);
    const per = 1.9 + rnd() * 1.9;
    dropData.push({ x: g.x, y: g.zone.crownY, z: g.z, phase: rnd() * per, per, angle: rnd() * TAU, size: 0.6 + rnd() * 0.6, vh: 0.35 + rnd() * 0.6, vy: 1.1 + rnd() * 1.1 });
  }

  // 檐滴：hero 槽（?still=8.6 可见）+ 随机槽
  const dripData = [];
  for (const e of DRIP_EMITTERS) {
    const v0 = 0.18, H = e.y - e.ground;
    const tf = (-v0 + Math.sqrt(v0 * v0 + 2 * 9.8 * H)) / 9.8;
    // hero 槽
    {
      const tLand = e.hero;
      const tStart = tLand - e.hang - tf;
      const phase = mod(e.P - tStart, e.P);
      dripData.push({ x: e.x, y: e.y, z: e.z, ground: e.ground, P: e.P, phase, size: e.size, hang: e.hang, v0 });
      crownData.push({ x: e.x, y: e.ground + 0.004, z: e.z, phase: mod(e.P - tLand, e.P), per: e.P, scale: 0.62, alpha: 0.65 });
      ringData.push({ x: e.x, y: e.ground + 0.003, z: e.z, phase: mod(e.P - tLand, e.P), per: e.P, maxR: 0.145, alpha: 1.0 });
    }
    // 随机槽
    {
      const P2 = e.P * (0.85 + rnd() * 0.4);
      dripData.push({ x: e.x, y: e.y, z: e.z, ground: e.ground, P: P2, phase: rnd() * P2, size: e.size * (0.78 + rnd() * 0.35), hang: e.hang * (0.8 + rnd() * 0.4), v0 });
    }
  }

  function buildCrown() {
    const n = crownData.length;
    const aBase = new Float32Array(n * 3), aSeed = new Float32Array(n * 4);
    crownData.forEach((d, i) => {
      aBase[i * 3] = d.x; aBase[i * 3 + 1] = d.y; aBase[i * 3 + 2] = d.z;
      aSeed[i * 4] = d.phase; aSeed[i * 4 + 1] = d.per; aSeed[i * 4 + 2] = d.scale; aSeed[i * 4 + 3] = d.alpha;
    });
    const geo = makeCrownGeometry();
    const mat = reg(new THREE.ShaderMaterial({
      uniforms: { ...LU, uTime, uGain: { value: CFG.splash.gain } },
      vertexShader: `
        ${GLSL_LIGHTS}
        uniform float uTime; uniform float uGain;
        attribute vec3 aBase; attribute vec4 aSeed;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float tt = mod(uTime + aSeed.x, aSeed.y);
          float life = 0.46;
          float kk = clamp(tt / life, 0.0, 1.0);
          float alive = step(tt, life);
          float grow = 1.0 - (1.0 - kk) * (1.0 - kk);
          float radius = aSeed.z * (0.020 + 0.085 * grow); // 几何保持 v2 原尺寸，整体缩放由 aSeed.z（0.65×v2）承担
          float height = aSeed.z * 0.095 * pow(sin(kk * 3.14159), 0.6) * (1.0 - 0.3 * kk);
          vec3 p = position;
          p.xz *= radius; p.y *= height; p += aBase;
          vAlpha = aSeed.w * alive * smoothstep(0.0, 0.10, kk) * pow(1.0 - kk, 1.25) * (0.35 + 0.65 * position.y);
          vColor = lightAt(aBase + vec3(0.0, 0.05, 0.0)) * uGain;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() { gl_FragColor = vec4(vColor, vAlpha); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
    addInstanced(fx, geo, mat, [['aBase', aBase, 3], ['aSeed', aSeed, 4]], n, 'fx-crowns', 7.2);
  }

  function buildRings() {
    const n = ringData.length;
    const aBase = new Float32Array(n * 3), aParam = new Float32Array(n * 4);
    ringData.forEach((d, i) => {
      aBase[i * 3] = d.x; aBase[i * 3 + 1] = d.y; aBase[i * 3 + 2] = d.z;
      aParam[i * 4] = d.phase; aParam[i * 4 + 1] = d.per; aParam[i * 4 + 2] = d.maxR; aParam[i * 4 + 3] = d.alpha;
    });
    const geo = makeRingGeometry();
    const mat = reg(new THREE.ShaderMaterial({
      uniforms: { ...LU, uTime, uGain: { value: CFG.splash.gain }, uCamPos },
      vertexShader: `
        ${GLSL_LIGHTS}
        uniform float uTime; uniform float uGain;
        attribute vec3 aBase; attribute vec4 aParam; attribute float aEdge;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float tt = mod(uTime + aParam.x, aParam.y);
          float life = 0.62;
          float kk = clamp(tt / life, 0.0, 1.0);
          float alive = step(tt, life);
          float grow = 1.0 - (1.0 - kk) * (1.0 - kk);
          float r = aParam.z * (0.10 + 0.90 * grow);
          vec3 p = aBase + vec3(position.x * r, 0.0, position.z * r);
          vAlpha = aEdge * aParam.w * alive * smoothstep(0.0, 0.12, kk) * pow(1.0 - kk, 1.7);
          vColor = (lightAt(aBase + vec3(0.0, 0.035, 0.0)) + uAmbient * 1.6) * uGain;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() { gl_FragColor = vec4(vColor, vAlpha); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
    addInstanced(fx, geo, mat, [['aBase', aBase, 3], ['aParam', aParam, 4]], n, 'fx-rings', 7.0);
  }

  function buildDrops() {
    const n = dropData.length;
    const aBase = new Float32Array(n * 3), aSeed = new Float32Array(n * 4), aVel = new Float32Array(n * 2);
    dropData.forEach((d, i) => {
      aBase[i * 3] = d.x; aBase[i * 3 + 1] = d.y; aBase[i * 3 + 2] = d.z;
      aSeed[i * 4] = d.phase; aSeed[i * 4 + 1] = d.per; aSeed[i * 4 + 2] = d.angle; aSeed[i * 4 + 3] = d.size;
      aVel[i * 2] = d.vh; aVel[i * 2 + 1] = d.vy;
    });
    const geo = makeTaperGeometry(4, 1);
    const mat = reg(new THREE.ShaderMaterial({
      uniforms: { ...LU, uTime, uGain: { value: CFG.splash.gain } },
      vertexShader: `
        ${GLSL_LIGHTS}
        uniform float uTime; uniform float uGain;
        attribute vec3 aBase; attribute vec4 aSeed; attribute vec2 aVel; attribute vec3 radial;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float tt = mod(uTime + aSeed.x, aSeed.y);
          float life = 0.34;
          float kk = clamp(tt / life, 0.0, 1.0);
          float alive = step(tt, life);
          vec2 dir2 = vec2(cos(aSeed.z), sin(aSeed.z));
          vec3 vel = vec3(dir2.x * aVel.x, aVel.y - 9.8 * tt, dir2.y * aVel.x);
          vec3 center = aBase + vec3(dir2.x * aVel.x * tt, max(aVel.y * tt - 4.9 * tt * tt, 0.0), dir2.y * aVel.x * tt);
          vec3 dn = normalize(vel + vec3(0.0, -0.001, 0.0));
          vec3 rt = normalize(cross(dn, vec3(0.0, 0.0, 1.0)));
          vec3 upv = cross(rt, dn);
          float size = aSeed.w;
          float t = radial.y;
          float len = 0.036 * size * (1.0 - 0.4 * kk);
          float rr = 0.0052 * size * (0.5 + 0.5 * t);
          vec3 p = center - dn * ((1.0 - t) * len) + rt * (radial.x * rr) + upv * (radial.z * rr);
          vAlpha = alive * aSeed.w * smoothstep(0.0, 0.08, kk) * (1.0 - kk) * 0.68;
          vColor = lightAt(center) * uGain;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() { gl_FragColor = vec4(vColor, vAlpha); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
    addInstanced(fx, geo, mat, [['aBase', aBase, 3], ['aSeed', aSeed, 4], ['aVel', aVel, 2]], n, 'fx-drops', 7.4);
  }
  buildCrown(); buildRings(); buildDrops();

  // ==========================================================================
  // 6. 檐滴（悬挂 → 加速下落）
  // ==========================================================================
  {
    const n = dripData.length;
    const aBase = new Float32Array(n * 3), aParam = new Float32Array(n * 4), aExtra = new Float32Array(n * 2);
    dripData.forEach((d, i) => {
      aBase[i * 3] = d.x; aBase[i * 3 + 1] = d.y; aBase[i * 3 + 2] = d.z;
      aParam[i * 4] = d.P; aParam[i * 4 + 1] = d.phase; aParam[i * 4 + 2] = d.ground; aParam[i * 4 + 3] = d.size;
      aExtra[i * 2] = d.hang; aExtra[i * 2 + 1] = d.v0;
    });
    const lathe = new THREE.LatheGeometry(
      [[0.02, -1.0], [0.38, -0.88], [0.6, -0.62], [0.64, -0.3], [0.55, 0.02], [0.36, 0.34], [0.15, 0.62], [0.015, 0.86]]
        .map((p) => new THREE.Vector2(p[0], p[1])), 9
    );
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(lathe.index);
    geo.setAttribute('position', lathe.attributes.position);
    geo.setAttribute('normal', lathe.attributes.normal);
    geo.setAttribute('uv', lathe.attributes.uv);
    const mat = reg(new THREE.ShaderMaterial({
      uniforms: { ...LU, uTime, uCamPos, uGain: { value: CFG.drip.gain } },
      vertexShader: `
        ${GLSL_LIGHTS}
        uniform float uTime, uGain;
        uniform vec3 uCamPos;
        attribute vec3 aBase; attribute vec4 aParam; attribute vec2 aExtra;
        varying vec3 vColor; varying float vAlpha; varying float vShade;
        void main() {
          float per = aParam.x;
          float tt = mod(uTime + aParam.y, per);
          float H = aBase.y - aParam.z;
          float hang = aExtra.x; float v0 = aExtra.y;
          float g = 9.8;
          float tf = (-v0 + sqrt(v0 * v0 + 2.0 * g * H)) / g;
          vec3 p = position;
          float alpha = 0.0;
          vec3 center = vec3(aBase.x, aBase.y, aBase.z);
          if (tt < hang) {
            float k = tt / hang;
            float r = aParam.w * (0.35 + 0.65 * smoothstep(0.0, 1.0, k));
            p.xz *= r; p.y *= r * 1.15;
            center = vec3(aBase.x, aBase.y - r * 0.80, aBase.z);
            p += center;
            alpha = 0.25 + 0.70 * smoothstep(0.0, 0.35, k);
          } else {
            float age = tt - hang;
            if (age < tf) {
              float y = aBase.y - v0 * age - 0.5 * g * age * age;
              float stretch = 1.0 + min(age * 6.0, 1.9);
              float r = aParam.w * 0.92;
              p.xz *= r / sqrt(stretch);
              p.y *= r * 1.15 * stretch;
              center = vec3(aBase.x, y, aBase.z);
              p += center;
              alpha = 0.92;
            }
          }
          vAlpha = alpha;
          vColor = lightAt(center + vec3(0.0, 0.05, 0.0)) * uGain;
          vShade = 0.62 + 0.38 * clamp(normal.y * 0.5 + 0.62, 0.0, 1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha; varying float vShade;
        void main() { gl_FragColor = vec4(vColor * vShade, vAlpha); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
    addInstanced(fx, geo, mat, [['aBase', aBase, 3], ['aParam', aParam, 4], ['aExtra', aExtra, 2]], n, 'fx-drips', 7.6);
  }

  // ==========================================================================
  // 7. 玻璃雨痕（橱窗 + 门）
  // ==========================================================================
  function makeGlassMaterial(W, H, cols) {
    return reg(new THREE.ShaderMaterial({
      uniforms: { uTime, uVis: { value: 1 }, uGain: { value: CFG.glass.gain }, uW: { value: W }, uH: { value: H }, uCols: { value: cols } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime, uVis, uGain, uW, uH, uCols;
        varying vec2 vUv;
        ${GLSL_NOISE}
        void main() {
          vec2 p = vec2(vUv.x * uW, vUv.y * uH);
          float a = 0.0;
          // ---- 静态水珠（网格细胞）----
          vec2 gs = vec2(0.112, 0.128);
          vec2 gc = floor(p / gs);
          vec2 gf = fract(p / gs) - 0.5;
          float has = step(0.46, h21(gc + 3.7));
          vec2 bc = (vec2(h21(gc + 1.3), h21(gc + 5.9)) - 0.5) * 0.46;
          float br = 0.07 + 0.14 * h21(gc + 8.1);
          vec2 bq = (gf - bc) / vec2(br, br * 1.15);
          float bd = length(bq);
          float body = (1.0 - smoothstep(0.70, 1.0, bd)) * 0.18;
          vec2 hq = (gf - bc - vec2(-br * 0.32, br * 0.34)) / (br * 0.36);
          float hl = (1.0 - smoothstep(0.0, 1.0, length(hq))) * 0.42;
          float rim = (1.0 - smoothstep(0.80, 0.98, bd)) * smoothstep(0.62, 0.86, bd) * 0.08;
          a += has * (body + hl + rim);

          // ---- 下滑水痕（每列 1 颗，带拖尾）----
          float cw = uW / uCols;
          float ci = floor(p.x / cw);
          for (int k = -1; k <= 1; k++) {
            float c = ci + float(k);
            float h1 = h21(vec2(c * 1.37 + 0.11, 1.7));
            float h2 = h21(vec2(c * 1.37 + 0.11, 9.2));
            float h3 = h21(vec2(c * 1.37 + 0.11, 4.4));
            if (h1 < 0.72) {
              float speed = 0.055 + 0.105 * h2;
              float yh = uH + 0.12 - mod(uTime * speed + h3 * (uH + 0.6), uH + 0.6);
              float xb = (c + 0.5) * cw + (h2 - 0.5) * cw * 0.42;
              float wob = 0.010 * sin(p.y * 7.0 + h3 * 6.0);
              float dx = p.x - (xb + wob);
              float dy = p.y - yh;
              float hd = length(vec2(dx / 0.0135, dy / 0.026));
              float head = (1.0 - smoothstep(0.55, 1.0, hd)) * 0.50;
              float hl2 = (1.0 - smoothstep(0.0, 1.0, length(vec2((dx + 0.0045) / 0.006, (dy - 0.008) / 0.011)))) * 0.7;
              float tl = 0.20 + 0.20 * h3;
              float tt = clamp(dy / tl, 0.0, 1.0);
              float tw = mix(0.011, 0.0035, tt);
              float trail = (1.0 - smoothstep(0.3, 1.0, abs(dx) / tw)) * step(0.0, dy) * (1.0 - tt) * (1.0 - tt) * 0.30;
              float edge = smoothstep(0.0, 0.06, yh) * (1.0 - smoothstep(uH - 0.04, uH + 0.08, yh));
              a += (head + hl2 + trail) * edge;
            }
          }
          a += 0.018 * smoothstep(0.55, 1.0, vUv.y);
          vec3 tint = mix(vec3(1.0, 0.86, 0.66), vec3(0.78, 0.88, 1.0), smoothstep(0.25, 0.95, vUv.y));
          gl_FragColor = vec4(tint * a * uGain * uVis, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.FrontSide,
    }));
  }
  {
    // 橱窗：x -2.62..1.04, y 0.55..2.42, z≈0.3745（玻璃 0.362 / 贴纸 0.371 / 窗框前缘 0.42 之后）
    const matW = makeGlassMaterial(3.66, 1.87, 22);
    const mW = new THREE.Mesh(new THREE.PlaneGeometry(3.66, 1.87), matW);
    mW.position.set(-0.79, 1.485, 0.3745);
    mW.renderOrder = 5.4; mW.frustumCulled = false; mW.name = 'fx-glass-window';
    fx.add(mW);
    // 门玻璃：x 1.20..1.90, y 0.27..2.27, z≈0.3735（门框前缘 0.3745）；门开时淡出
    const matD = makeGlassMaterial(0.70, 2.0, 5);
    const mD = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 2.0), matD);
    mD.position.set(1.552, 1.27, 0.3735);
    mD.renderOrder = 5.45; mD.frustumCulled = false; mD.name = 'fx-glass-door';
    fx.add(mD);
    var glassDoorMat = matD;
  }

  // ==========================================================================
  // 8. 体积光 / 水汽（路灯冷白锥 + 雨棚暖光幕 + 低空薄雾）
  // ==========================================================================
  function makeConeMaterial(color, gain, y0, y1) {
    return reg(new THREE.ShaderMaterial({
      uniforms: {
        uTime, uCamPos,
        uColor: { value: new THREE.Color(color) },
        uGain: { value: gain }, uY0: { value: y0 }, uY1: { value: y1 },
      },
      vertexShader: `
        varying vec3 vWorld; varying vec3 vN;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uCamPos, uColor;
        uniform float uTime, uGain, uY0, uY1;
        varying vec3 vWorld; varying vec3 vN;
        ${GLSL_NOISE}
        void main() {
          vec3 V = normalize(uCamPos - vWorld);
          float face = abs(dot(normalize(vN), V));
          float edge = smoothstep(0.02, 0.62, face);
          float h = clamp((vWorld.y - uY0) / (uY1 - uY0), 0.0, 1.0);
          float fall = mix(0.30, 1.0, pow(h, 1.6));
          vec2 np = vec2(vWorld.x * 0.9 + vWorld.z * 0.45, vWorld.y * 1.25 + vWorld.z * 0.5);
          float n = fbm2(np * 1.6 + vec2(uTime * 0.05, -uTime * 0.22)) * 0.65 + fbm2(np * 3.7 + vec2(-uTime * 0.16, -uTime * 0.36) + 5.0) * 0.35;
          float a = edge * fall * (0.30 + 0.70 * smoothstep(0.25, 0.8, n)) * uGain;
          a *= smoothstep(0.0, 0.16, h);
          gl_FragColor = vec4(uColor, a);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
  }
  {
    // 路灯：顶 (2.45,4.80,3.72) → 底 半径 2.45 圆
    const gLamp = new THREE.CylinderGeometry(0.06, 2.45, 4.55, 28, 6, true);
    const mLamp = new THREE.Mesh(gLamp, makeConeMaterial(0xbcd0ff, CFG.mist.gainLamp, 0.25, 4.80));
    mLamp.position.set(2.45, 2.525, 3.72);
    mLamp.renderOrder = 6.4; mLamp.frustumCulled = false; mLamp.name = 'fx-cone-lamp';
    fx.add(mLamp);
    // 雨棚暖光幕
    const gAwn = makeFrustumGeometry(2.30, 0.62, 2.66, 1.25, 2.2, 30, 6);
    const mAwn = new THREE.Mesh(gAwn, makeConeMaterial(0xffc58a, CFG.mist.gainAwning, 0.14, 2.34));
    mAwn.position.set(0.10, 0.14, 1.08);
    mAwn.renderOrder = 6.35; mAwn.frustumCulled = false; mAwn.name = 'fx-cone-awning';
    fx.add(mAwn);
    // 低空薄雾：一层缓慢流动的 fbm 平面（贴地，低透明度）
    const fogMat = reg(new THREE.ShaderMaterial({
      uniforms: { uTime, uCamPos, uGain: { value: CFG.mist.gainFog } },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime, uGain; uniform vec3 uCamPos;
        varying vec3 vWorld;
        ${GLSL_NOISE}
        void main() {
          vec2 p = vWorld.xz;
          float n = fbm2(p * 0.55 + vec2(uTime * 0.035, uTime * 0.02)) * 0.65 + fbm2(p * 1.4 - vec2(uTime * 0.06, 0.0) + 4.0) * 0.35;
          float m = smoothstep(0.42, 0.80, n);
          float r = length(p * vec2(0.085, 0.10));
          float fall = 1.0 - smoothstep(0.55, 1.15, r);
          // 只留在微缩场景地台范围内（避免雾片溢出底座形成灰带）
          float ex = smoothstep(-6.05, -5.25, p.x) * (1.0 - smoothstep(5.25, 6.05, p.x));
          float ez = smoothstep(-6.05, -5.25, p.y) * (1.0 - smoothstep(5.3, 6.05, p.y));
          float a = m * fall * ex * ez * uGain;
          gl_FragColor = vec4(vec3(0.55, 0.68, 0.9), a);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
    const fog = new THREE.Mesh(new THREE.PlaneGeometry(16, 15), fogMat);
    fog.rotation.x = -Math.PI / 2;
    fog.position.set(-0.3, 0.22, 2.4);
    fog.renderOrder = 6.2; fog.frustumCulled = false; fog.name = 'fx-fog';
    fx.add(fog);
  }

  // ==========================================================================
  // 9. 每帧更新
  // ==========================================================================
  const sigColor = new THREE.Color();
  const signalCol = LU.uLCol.value[9];
  const signalPower = LIGHT_DEFS[9].i;
  let updateCount = 0;

  ctx.updaters.push((t, dt) => {
    updateCount++;
    uTime.value = t;
    uCamPos.value.copy(camera.position);
    rainMat.uniforms.uCamDist.value = Math.hypot(camera.position.x - 0.05, camera.position.y - 1.0, camera.position.z - 0.15);

    // 信号灯颜色（14s 周期）
    const s = mod(t, 14);
    const hex = s < 6 ? SIGNAL_COLORS[0] : (s < 8 ? SIGNAL_COLORS[1] : SIGNAL_COLORS[2]);
    sigColor.setHex(hex);
    signalCol.set(sigColor.r * signalPower, sigColor.g * signalPower, sigColor.b * signalPower);

    // 风
    rainMat.uniforms.uWind.value.set(
      CFG.rain.windX + 0.022 * Math.sin(t * 0.37),
      CFG.rain.windZ + 0.016 * Math.sin(t * 0.29 + 1.2)
    );

    // 门开闭（同步 store.js：周期 13.5s，7.8–11.0 打开）
    const ph = mod(t + 1.8, 13.5);
    let open = 0;
    if (ph >= 7.8 && ph < 8.8) { const k = (ph - 7.8); open = k * k * (3 - 2 * k); }
    else if (ph >= 8.8 && ph < 11.0) open = 1;
    else if (ph >= 11.0 && ph < 12.2) { const k = (ph - 11.0) / 1.2; open = 1 - k * k * (3 - 2 * k); }
    glassDoorMat.uniforms.uVis.value = Math.max(0, 1 - open * 1.15);

    // 反射 RT
    mirror.update();
  });

  // 调试接口
  window.__fx = { CFG, mirror, fx, materials: { rainMat, puddleMat, sheenMat, glassDoorMat } };
}
