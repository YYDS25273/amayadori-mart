// 雨夜便利店街角 —— 氛围/特效层（fx.js）
// 内容：GPU 雨丝（2 层）· 地面水花 · 9 处积水水洼（程序化涟漪）· 湿路面灯光倒影 ·
//       橱窗/门玻璃雨痕滑落 · 雨棚滴水 + 落点涟漪 · 薄雾 / 光锥 / 湿亮点微尘
// 所有动画只依赖 uTime（= ctx.updaters 的 t），?still= 冻结时画面完整；不每帧创建对象。
import * as THREE from 'three';
import { L, C } from './layout.js';
import { mulberry32, smooth } from './core.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ============================================================================
// 坐标常量（与 lead / street 同步；微调只需改这里）
// ============================================================================
const Y = {
  road: 0.022,       // 路面水洼
  walk: 0.135,       // 人行道水洼
  lot: 0.075,        // 停车位 / 后巷 / 巷内水洼
  sheenRoad: 0.0305, // 湿沥青天光 + 倒影（高于水洼，additive 叠在水面上）
  sheenWalk: 0.1415,
  sheenLot: 0.0815,
  splashRoad: 0.036,
  splashWalk: 0.148,
  splashLot: 0.091,
};

// 水洼：x, z, rx, rz, rot, y, seed, 主色/副色 tint（display 空间 vec3）, tint 强度, alpha
// 配色以暖金 + 青绿为主，粉/蓝只做低强度点缀（已去饱和，避免“荧光油漆”感）
const PUDDLES = [
  { x: -2.30, z: 4.38, rx: 1.20, rz: 0.64, rot: -0.22, y: Y.road, seed: 1.7, a: [1.00, 0.82, 0.56], b: [0.40, 0.80, 0.74], ts: 0.98, al: 0.86 }, // 前路大水洼：橱窗暖金 + 店招青绿
  { x: 0.92, z: 5.28, rx: 0.88, rz: 0.50, rot: 0.16, y: Y.road, seed: 4.3, a: [1.00, 0.82, 0.58], b: [0.56, 0.76, 0.94], ts: 0.88, al: 0.85 },  // 前路：暖金 + 冷青天光
  { x: 2.52, z: 3.92, rx: 0.52, rz: 0.34, rot: -0.14, y: Y.road, seed: 7.9, a: [0.82, 0.90, 1.00], b: [1.00, 0.80, 0.54], ts: 0.86, al: 0.85 }, // 路灯下 / 护栏外
  { x: 5.15, z: 2.72, rx: 0.56, rz: 0.74, rot: 0.18, y: Y.road, seed: 2.6, a: [0.50, 0.78, 0.92], b: [0.94, 0.68, 0.78], ts: 0.62, al: 0.85 },  // 斑马线旁右路：青 + 一点粉
  { x: 4.95, z: -2.20, rx: 0.60, rz: 0.88, rot: -0.12, y: Y.road, seed: 6.2, a: [0.62, 0.80, 0.94], b: [0.50, 0.86, 0.74], ts: 0.78, al: 0.85 }, // 右路：贩卖机冷白 + 信号绿
  { x: 4.95, z: 5.05, rx: 0.95, rz: 0.64, rot: -0.30, y: Y.road, seed: 3.4, a: [0.46, 0.86, 0.76], b: [1.00, 0.82, 0.58], ts: 0.80, al: 0.86 }, // 路口：信号绿 + 暖金
  { x: 0.15, z: 1.98, rx: 0.56, rz: 0.32, rot: 0.08, y: Y.walk, seed: 8.8, a: [1.00, 0.84, 0.60], b: [0.44, 0.84, 0.78], ts: 1.02, al: 0.84 },  // 店前人行道小水洼：暖金
  { x: -4.95, z: 2.30, rx: 0.52, rz: 0.36, rot: 0.30, y: Y.lot, seed: 5.5, a: [0.94, 0.68, 0.78], b: [1.00, 0.82, 0.56], ts: 0.68, al: 0.85 },   // 停车位：暖金 + 一点霓虹粉
  { x: -3.66, z: -0.20, rx: 0.34, rz: 0.46, rot: 0.10, y: Y.lot, seed: 9.6, a: [1.00, 0.80, 0.52], b: [0.94, 0.68, 0.76], ts: 0.68, al: 0.85 },  // 巷口：暖 + 一点粉
];

// 地面取样区（水花 / 湿亮点）：y 为贴地高度
const ZONES = [
  { x0: -5.85, x1: 5.85, z0: 3.56, z1: 5.85, y: Y.splashRoad, w: 0.46 },   // 前路
  { x0: 3.72, x1: 5.85, z0: -5.80, z1: 3.50, y: Y.splashRoad, w: 0.24 },  // 右路
  { x0: -2.75, x1: 3.38, z0: 0.55, z1: 3.24, y: Y.splashWalk, w: 0.14 },  // 店前人行道
  { x0: 2.42, x1: 3.38, z0: -5.80, z1: 0.30, y: Y.splashWalk, w: 0.07 },  // 右侧人行道
  { x0: -5.85, x1: -3.00, z0: 0.55, z1: 3.28, y: Y.splashLot, w: 0.055 }, // 停车位
  { x0: -4.28, x1: -2.92, z0: -5.30, z1: 0.28, y: Y.splashLot, w: 0.05 }, // 巷内
];

// 避开 street 道具 / 杆件（水花与闪点用；水洼位置已手工避让）
const BLOCKED = [
  [2.16, 3.00, -2.32, -1.18], // 贩卖机
  [2.22, 2.78, -1.20, -0.48], // 回收桶
  [2.28, 2.88, 0.50, 0.96],   // 分类垃圾桶
  [0.80, 1.06, 0.48, 0.80],   // 伞架
  [-4.18, -2.94, 0.92, 1.84], // 自行车 1
  [2.50, 3.26, -4.52, -3.60], // 自行车 2
  [-3.48, -2.90, 2.52, 3.30], // 交通锥
  [2.52, 2.96, 2.50, 2.96],   // 邮筒
  [3.12, 3.52, 2.98, 3.36],   // 主电线杆
  [-5.92, -5.52, -5.52, -5.06], // 远杆
  [5.42, 5.84, -5.56, -5.16], // 信号灯杆
  [-4.34, -3.92, -0.08, 0.34], // A 字灯箱
  [-2.98, -2.18, 2.66, 3.22], // 公告栏
  [1.98, 2.26, 1.32, 1.70],   // のぼり旗 1
  [-2.76, -2.40, 1.48, 1.84], // のぼり旗 2
  [2.10, 3.46, 3.26, 3.48],   // 前沿护栏
  [3.44, 3.62, 2.06, 3.24],   // 右沿护栏
  [3.44, 3.62, -3.44, -0.66], // 右沿护栏
];

// 倒影配色（display 空间近似）
const K = {
  warm: 0xffcf8a,
  warmDeep: 0xffbf70,
  teal: 0x8cecdf,
  tealDeep: 0x66d8cc,
  lamp: 0xd2e2ff,
  vending: 0xbadcf4,
  neon: 0xff88b6,
  amber: 0xffc27a,
};

// ============================================================================
// JS 噪声（只用于生成贴图）
// ============================================================================
function jHash(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function jVn(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = jHash(ix, iy), b = jHash(ix + 1, iy), c = jHash(ix, iy + 1), d = jHash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function jFbm(x, y, oct = 3) {
  let s = 0, amp = 0.52, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * jVn(x * f + i * 7.3, y * f - i * 3.1); f *= 2.03; amp *= 0.5; }
  return s;
}

// 生成 白色 RGB + alpha 形状 的 canvas 贴图（MeshBasicMaterial additive，color 决定颜色）
function makeAlphaTex(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const v = 1 - y / (h - 1); // v: 0 = 底（近光源 / 头），1 = 顶（尾）
    for (let x = 0; x < w; x++) {
      const a = clamp(fn(x / (w - 1), v), 0, 1);
      const i = (y * w + x) * 4;
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeReflectTextures() {
  // 拉长光带：v=0（底）是靠近光源的亮头，往上拖长并分叉、断续
  const texStreak = makeAlphaTex(128, 512, (u, v) => {
    const d = v;
    const env = Math.pow(Math.max(0, 1 - d), 1.38) * Math.min(1, 0.12 + d / 0.035);
    const spread = 0.20 + 0.86 * d;
    const strands = [[0.50, 1.00], [0.34, 0.74], [0.64, 0.82], [0.23, 0.46], [0.76, 0.42], [0.44, 0.62], [0.57, 0.68]];
    let s = 0;
    for (let k = 0; k < strands.length; k++) {
      const c = 0.5 + (strands[k][0] - 0.5) * spread + 0.035 * Math.sin(d * (7 + k * 2.2) + k * 1.7);
      const w = 0.036 + 0.085 * d;
      const t = (u - c) / w;
      s += strands[k][1] * Math.exp(-t * t);
    }
    s += 0.55 * Math.exp(-Math.pow((u - 0.5 - 0.025 * Math.sin(d * 11.0)) / (0.065 + 0.055 * d), 2));
    const band = 0.56 + 0.44 * Math.sin(d * 31.0 + Math.sin(d * 8.0 + 1.0) * 2.6);
    const grain = 0.62 + 0.38 * jFbm(u * 5.0, d * 24.0 + 3.0, 3);
    return env * s * band * grain * 0.95;
  });

  // 柔边光斑（不规则径向）
  const texPool = makeAlphaTex(256, 256, (u, v) => {
    const x = (u - 0.5) * 2, y = (v - 0.5) * 2;
    const r = Math.hypot(x * 0.92, y);
    const ang = Math.atan2(y, x);
    const wob = 0.82 + 0.11 * Math.sin(ang * 3 + 0.7) + 0.06 * Math.sin(ang * 5 - 1.3);
    const rr = r / wob;
    if (rr >= 1) return 0;
    const base = Math.pow(1 - rr, 2.35) * 1.0 + Math.exp(-rr * rr * 4.5) * 0.16;
    const cloud = 0.42 + 0.58 * jFbm(u * 3.3 + 2.2, v * 4.6 + 5.1, 4);
    return base * cloud * 1.12;
  });

  // 湿沥青天光反射（云纹状，淡）
  const texSheen = makeAlphaTex(256, 256, (u, v) => {
    const wx = (u - 0.5) * 2, wy = (v - 0.5) * 2;
    const edge = Math.max(0, 1 - Math.pow(Math.abs(wx), 3.2)) * Math.max(0, 1 - Math.pow(Math.abs(wy), 3.2));
    const f = jFbm(u * 3.1 + 4.7, v * 5.2 + 1.3, 4);
    const f2 = jFbm(u * 8.6 + 1.1, v * 2.8 + 8.2, 3);
    const wisp = clamp((f - 0.34) * 2.0, 0, 1) * (0.55 + 0.45 * f2);
    return edge * (0.30 + 0.70 * wisp);
  });

  // 低处雾团
  const texMist = makeAlphaTex(256, 256, (u, v) => {
    const x = (u - 0.5) * 2, y = (v - 0.5) * 2;
    const r = Math.hypot(x * 0.8, y);
    const ang = Math.atan2(y, x);
    const wob = 0.80 + 0.12 * Math.sin(ang * 2 + 1.2) + 0.07 * Math.sin(ang * 4 - 0.6);
    const rr = Math.min(1.15, r / wob);
    const base = Math.pow(Math.max(0, 1 - rr * rr), 1.7);
    const cloud = 0.42 + 0.58 * jFbm(u * 3.4 + 9.0, v * 3.4 + 2.0, 4);
    return base * cloud * 1.2;
  });

  return { texStreak, texPool, texSheen, texMist };
}

// 单位四边形（x,y ∈ [-1,1]）+ 实例属性
function instQuadGeometry(attrs) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  let count = 0;
  for (const k in attrs) {
    const a = attrs[k];
    geo.setAttribute(k, new THREE.InstancedBufferAttribute(a.data, a.size));
    count = a.data.length / a.size;
  }
  geo.instanceCount = count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 16);
  return geo;
}

// ============================================================================
// GLSL
// ============================================================================
const GLSL_HASH = `
float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnz(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h21(i), b = h21(i + vec2(1.0, 0.0)), c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm2(vec2 p) { return 0.52 * vnz(p) + 0.30 * vnz(p * 2.07 + 3.7) + 0.18 * vnz(p * 4.31 + 9.1); }
`;

// ---------- 雨丝 ----------
const RAIN_V = `
precision highp float;
uniform float uTime;
uniform float uWid;
uniform float uSpan;
uniform vec3 uWind;
attribute vec3 aBase;
attribute vec4 aData; // speed, len, alpha, seed
varying float vT;
varying float vX;
varying float vA;
varying vec3 vW;
void main() {
  float travel = mod(aBase.y - uTime * aData.x + 200.0, uSpan);
  vec3 head = vec3(aBase.x + uWind.x * travel, 0.02 + travel, aBase.z + uWind.z * travel);
  vec3 dir = normalize(uWind);
  vec3 toCam = normalize(cameraPosition - head);
  vec3 side = normalize(cross(dir, toCam));
  float t = (position.y + 1.0) * 0.5;
  // 深度衰减：贴近相机的雨丝变短、变细、变淡（避免近景出现抢眼的大斜杠）
  float dist = length(cameraPosition - head);
  float nearK = smoothstep(1.2, 3.4, dist);
  float lenF = mix(0.24, 1.0, nearK);
  float widF = mix(0.36, 1.0, nearK);
  vec3 wp = head - dir * (aData.y * lenF * (1.0 - t)) + side * (uWid * widF * position.x);
  vT = t;
  vX = position.x;
  vA = aData.z * mix(0.16, 1.0, nearK);
  vW = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
const RAIN_F = `
precision highp float;
uniform vec3 uColor;
varying float vT;
varying float vX;
varying float vA;
varying vec3 vW;
float inBox(vec3 p, vec3 a, vec3 b) {
  vec3 s = step(a, p) * step(p, b);
  return s.x * s.y * s.z;
}
void main() {
  float xf = pow(max(0.0, 1.0 - abs(vX)), 1.6);
  float along = smoothstep(0.0, 0.72, vT) * (1.0 - 0.55 * smoothstep(0.9, 1.0, vT));
  float a = vA * xf * along;
  // 不穿店壳 / 邻楼 / 雨棚 / 地面 / 底座边界
  float cut = 0.0;
  cut += inBox(vW, vec3(-2.92, 0.0, -3.12), vec3(2.32, 3.93, 0.52));
  cut += inBox(vW, vec3(-6.08, 0.0, -5.30), vec3(-4.32, 4.96, -0.32));
  cut += inBox(vW, vec3(-2.92, 0.0, 0.30), vec3(2.30, 2.66, 1.55));
  if (cut > 0.5) discard;
  if (vW.y < 0.02 || abs(vW.x) > 6.0 || abs(vW.z) > 6.0) discard;
  gl_FragColor = vec4(uColor, a);
}
`;

// ---------- 地面水花 ----------
const SPLASH_V = `
precision highp float;
uniform float uTime;
attribute vec3 aPos;
attribute vec4 aData; // period, phase, life, size
varying vec2 vUv;
varying float vK;
varying float vOn;
void main() {
  float age = mod(uTime + aData.y, aData.x);
  float k = age / aData.z;
  vOn = step(0.0, k) * step(k, 1.0);
  vK = clamp(k, 0.0, 1.0);
  vUv = position.xy;
  vec3 wp = aPos + vec3(position.x, 0.0, position.y) * aData.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
const SPLASH_F = `
precision highp float;
uniform vec3 uColor;
uniform float uGain;
varying vec2 vUv;
varying float vK;
varying float vOn;
void main() {
  if (vOn < 0.5) discard;
  float k = vK;
  float r = length(vUv);
  float grow = 1.0 - pow(1.0 - k, 2.2);
  float rad = mix(0.05, 0.86, grow);
  float wd = mix(0.22, 0.09, k);
  float ring = 1.0 - smoothstep(0.0, wd, abs(r - rad));
  float ring2 = 1.0 - smoothstep(0.0, wd * 1.8, abs(r - rad * 0.55));
  float fade = pow(1.0 - k, 1.8) * smoothstep(0.0, 0.07, k);
  float core = (1.0 - smoothstep(0.0, 0.40, r)) * (1.0 - smoothstep(0.0, 0.30, k));
  float ang = atan(vUv.y, vUv.x);
  float spokes = pow(abs(cos(ang * 2.0)), 7.0) * smoothstep(rad * 0.2, rad * 0.72, r) * (1.0 - smoothstep(rad, rad + 0.08, r));
  float a = (ring * 0.95 + ring2 * 0.10 + core * 0.9 + spokes * 0.26 * (1.0 - smoothstep(0.25, 0.75, k))) * fade;
  gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * uGain);
}
`;

// ---------- 水洼 ----------
const PUDDLE_V = `
precision highp float;
varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const PUDDLE_F = `
precision highp float;
uniform float uTime;
uniform vec2 uCenter;
uniform vec2 uRad;
uniform float uRot;
uniform float uSeed;
uniform vec3 uTintA;
uniform vec3 uTintB;
uniform float uTintS;
uniform float uAlpha;
varying vec3 vW;
${GLSL_HASH}
void main() {
  float ca = cos(uRot), sa = sin(uRot);
  vec2 dd = vW.xz - uCenter;
  vec2 q = vec2(dd.x * ca - dd.y * sa, dd.x * sa + dd.y * ca) / uRad;
  float r = length(q);
  if (r > 1.35) discard;
  float ang = atan(q.y, q.x);
  float wob = 1.0 + 0.115 * sin(ang * 3.0 + uSeed * 6.1) + 0.06 * sin(ang * 5.0 - uSeed * 3.3) + 0.035 * sin(ang * 8.0 + uSeed * 9.0);
  float mask = 1.0 - smoothstep(wob - 0.30, wob + 0.03, r);
  if (mask < 0.004) discard;

  // 深水底色 + 隐约透出的地面斑纹
  float under = fbm2(q * 3.4 + uSeed * 7.3);
  vec3 col = mix(vec3(0.046, 0.074, 0.120), vec3(0.078, 0.112, 0.170), smoothstep(0.1, 1.0, r));
  col += vec3(0.028, 0.040, 0.058) * smoothstep(0.45, 0.85, under);
  // 天光：远侧略亮，冷色
  float grad = 0.55 - 0.45 * q.y;
  col += vec3(0.062, 0.094, 0.150) * grad * (0.65 + 0.5 * under);

  // 映着街灯的色带：沿 z 拉长、低饱和、偏模糊（不是荧光色块）
  float band = fbm2(vec2(q.x * 1.8, q.y * 0.85) + vec2(uSeed * 3.7, 1.3));
  float band2 = fbm2(vec2(q.x * 3.1, q.y * 1.45) + vec2(4.1 + uSeed, 2.3));
  vec3 tint = mix(uTintA, uTintB, smoothstep(0.34, 0.70, band));
  tint = mix(tint, vec3(0.60, 0.66, 0.76), 0.20);
  float tm = 0.30 + 0.70 * smoothstep(0.28, 0.78, band2);
  col += tint * uTintS * tm * (0.200 + 0.100 * grad);

  // 雨滴涟漪：4 个主环 + 2 个小环（半径/相位/亮度各自随机，避免等距成串）
  float rip = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 c = (vec2(h11(uSeed * 17.3 + fi * 7.77 + 1.3), h11(uSeed * 5.1 + fi * 13.9 + 2.7)) * 2.0 - 1.0) * 0.62;
    float per = 1.20 + 1.65 * h11(uSeed * 9.4 + fi * 3.1 + 5.2);
    float ph = h11(uSeed * 4.7 + fi * 9.3 + 8.8);
    float k = fract(uTime / per + ph);
    float rk = 0.52 + 0.72 * h11(uSeed * 13.1 + fi * 4.3 + 2.2);
    float rr = (0.025 + 0.40 * k) * rk;
    float dist = length(q - c);
    float wd = (0.010 + 0.018 * k) * (0.8 + 0.4 * rk);
    float ring = 1.0 - smoothstep(0.0, wd, abs(dist - rr));
    float ring2 = 1.0 - smoothstep(0.0, wd * 1.6, abs(dist - rr * 0.58));
    float fade = (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.12, k);
    rip += (ring * 0.85 + ring2 * 0.20) * fade * (0.50 + 0.50 * h11(uSeed * 23.7 + fi * 8.1 + 4.4));
  }
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 c = (vec2(h11(uSeed * 27.3 + fi * 5.17 + 3.1), h11(uSeed * 7.1 + fi * 11.9 + 6.7)) * 2.0 - 1.0) * 0.80;
    float per = 0.9 + 1.1 * h11(uSeed * 19.4 + fi * 2.1 + 0.2);
    float k = fract(uTime / per + h11(uSeed * 8.7 + fi * 6.3 + 3.8));
    float rr = (0.018 + 0.10 * k) * (0.7 + 0.6 * h11(uSeed * 31.3 + fi * 3.7 + 4.4));
    float dist = length(q - c);
    float wd = 0.009 + 0.011 * k;
    float ring = 1.0 - smoothstep(0.0, wd, abs(dist - rr));
    rip += ring * (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.12, k) * 0.7;
  }
  vec3 ripCol = mix(vec3(0.68, 0.80, 0.96), tint, 0.30);
  col += ripCol * rip * 0.24;

  // 边沿环境光勾边
  float rim = smoothstep(wob - 0.34, wob - 0.02, r);
  col += (tint * 0.22 + vec3(0.045, 0.065, 0.100)) * rim * 0.06;
  // 水线高光：断续的湿亮边（远侧略强，别做成整圈贴纸描边）
  float edgeLine = smoothstep(wob - 0.15, wob - 0.07, r) * (1.0 - smoothstep(wob - 0.055, wob + 0.02, r));
  edgeLine *= (0.30 + 0.70 * smoothstep(0.34, 0.76, fbm2(q * 2.3 + uSeed * 2.1)));
  edgeLine *= (0.45 + 0.55 * smoothstep(0.35, -0.65, q.y));
  col += (vec3(0.20, 0.29, 0.42) + tint * 0.22) * edgeLine * 0.09;

  // 细碎闪点
  vec2 gp = q * 11.0;
  vec2 gi = floor(gp), gf = fract(gp) - 0.5;
  float gh = h21(gi + 7.7);
  float tw = 0.5 + 0.5 * sin(uTime * (1.6 + gh * 2.4) + gh * 40.0);
  float glint = (1.0 - smoothstep(0.04, 0.22, length(gf))) * smoothstep(0.82, 0.98, gh) * tw * tw;
  col += vec3(0.75, 0.86, 1.0) * glint * 0.30;

  col = clamp(col, 0.0, 1.0);
  gl_FragColor = vec4(col, uAlpha * mask);
}
`;

// ---------- 玻璃雨痕 ----------
const GLASS_V = `
precision highp float;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const GLASS_F = `
precision highp float;
uniform float uTime;
uniform float uSeed;
uniform vec2 uSize;
uniform float uCols;
uniform float uFineCols;
uniform float uGain;
uniform float uBeadGain;
uniform float uSheen;
uniform float uVis;
uniform vec3 uCool;
varying vec2 vUv;
${GLSL_HASH}
// 一列沿玻璃滑落的水痕：头部小水珠 + 渐淡拖尾 + 分节小珠
float trail(vec2 p, float cx, float seed, float t, float wMul, float lenMul) {
  float h1 = h11(seed * 1.13 + 0.7);
  float h2 = h11(seed * 2.31 + 4.2);
  float h3 = h11(seed * 3.77 + 9.1);
  float h4 = h11(seed * 5.19 + 1.7);
  float sp = 0.10 + 0.15 * h2;
  float len = (0.26 + 0.40 * h4) * lenMul;
  float span = uSize.y + len + 0.14;
  float hd = uSize.y + 0.06 - mod(t * sp + h3 * span, span);
  float dy = p.y - hd;
  if (dy < -0.05 || dy > len) return 0.0;
  float q = clamp(dy / len, 0.0, 1.0);
  float wob = 0.0075 * sin(dy * 12.0 + h3 * 30.0) * (0.35 + 0.8 * q) + 0.003 * sin(dy * 29.0 + h1 * 11.0);
  float dx = p.x - (cx + wob);
  float w = (0.0040 + 0.0012 * h1) * wMul * (1.0 - 0.70 * q) + 0.0007;
  float core = exp(-(dx * dx) / (w * w));
  float glow = exp(-(dx * dx) / (w * w * 5.0));
  float fall = pow(max(0.0, 1.0 - q), 2.0);
  float hb = length(vec2(dx, dy)) / (0.011 * wMul + 0.004);
  float bead = 1.0 - smoothstep(0.5, 1.0, hb);
  float seg = 0.5 + 0.5 * sin(dy * 36.0 - t * 1.1 + h1 * 20.0);
  float a = core * fall * 0.70 + glow * fall * 0.10 + bead * 0.90 + core * fall * seg * 0.55;
  a += exp(-(pow(dx + 0.004, 2.0) + pow(dy - 0.003, 2.0)) / 0.000030) * 0.9;
  return a;
}
void main() {
  vec2 p = vUv * uSize;
  float t = uTime;
  float tr = 0.0;
  for (int i = 0; i < 18; i++) {
    float ci = float(i);
    if (ci >= uCols) break;
    float rx = (ci + 0.5 + (h11(ci * 7.3 + uSeed * 3.0) - 0.5) * 0.62) / uCols * uSize.x;
    tr += trail(p, rx, ci + uSeed * 13.0, t, 1.0, 1.0);
  }
  for (int i = 0; i < 34; i++) {
    float ci = float(i);
    if (ci >= uFineCols) break;
    float rx = (ci + 0.5 + (h11(ci * 5.7 + uSeed * 7.0 + 40.0) - 0.5) * 0.8) / uFineCols * uSize.x;
    tr += trail(p, rx, ci + 50.0 + uSeed * 17.0, t, 0.68, 0.66) * 0.62;
  }
  // 静态小水珠（细密附着）
  vec2 sc = vec2(0.058, 0.064);
  vec2 g = p / sc;
  vec2 gi = floor(g);
  vec2 gf = fract(g) - 0.5;
  float gh = h21(gi + 21.7 + uSeed);
  float bd = 0.0;
  if (gh > 0.87) {
    vec2 off = (vec2(h21(gi + 3.1), h21(gi + 7.7)) - 0.5) * 0.62;
    float rad = 0.07 + 0.10 * h21(gi + 11.9);
    vec2 d = (gf - off) * vec2(0.78, 1.0);
    float rr = length(d) / rad;
    float body = 1.0 - smoothstep(0.50, 1.0, rr);
    vec2 sp = d - vec2(-0.16, 0.22) * rad;
    float spec = exp(-dot(sp, sp) / (rad * rad * 0.07));
    float tw = 0.55 + 0.45 * sin(t * (0.6 + gh * 1.8) + gh * 40.0);
    bd += (body * 0.22 + spec * 0.48) * tw;
  }
  // 玻璃底：冷色斜向反光带 + 顶部天光 + 湿气云纹
  float diag = vUv.x * 0.74 + vUv.y * 0.52;
  float band = exp(-pow((diag - 0.55) / 0.17, 2.0)) + 0.6 * exp(-pow((diag - 0.92) / 0.10, 2.0));
  float fogN = fbm2(vec2(p.x * 0.85 + 2.0, p.y * 0.65 + t * 0.012));
  float topG = smoothstep(0.4, 1.0, vUv.y);
  float baseA = (0.024 * band * (0.45 + 0.55 * fogN) + 0.026 * topG * (0.45 + 0.55 * fogN) + 0.008 * fogN) * uSheen;
  vec3 col = uCool * baseA;
  // 雨痕重心偏向两侧窗边与下沿（中央更透，露出室内）
  float edgeX = abs(vUv.x - 0.5) * 2.0;
  float wgt = mix(0.78, 1.0, smoothstep(0.42, 0.92, edgeX));
  wgt *= mix(1.0, 0.80, smoothstep(0.30, 0.90, vUv.y));
  col += vec3(0.80, 0.90, 1.0) * tr * uGain * wgt * (0.75 + 0.25 * fogN);
  col += vec3(0.92, 0.97, 1.0) * bd * uBeadGain * (0.72 + 0.28 * wgt);
  vec2 e = smoothstep(vec2(0.0), vec2(0.008), vUv) * smoothstep(vec2(0.0), vec2(0.008), 1.0 - vUv);
  col *= e.x * e.y * uVis;
  gl_FragColor = vec4(col, 1.0);
}
`;

// ---------- 雨棚滴水（billboard 水滴） ----------
const DROP_V = `
precision highp float;
uniform float uTime;
uniform float uHang;
uniform float uGrav;
uniform float uSize;
attribute vec3 aPos;   // x, 檐口 y, z
attribute vec4 aData;  // period, phase, fallT, size
attribute vec2 aKind;  // mode(0 滴落发射器 / 1 静态挂珠), seed
varying vec2 vUv;
varying float vA;
varying float vEl;
void main() {
  float size = aData.w * uSize;
  float age = mod(uTime + aData.y, aData.x);
  float fallT = aData.z;
  vec3 c = aPos;
  float w = 0.016 * size, h = 0.030 * size;
  float vis = 0.0, el = 0.9;
  if (aKind.x < 0.5) {
    if (age < uHang) {
      float k = age / uHang;
      c = vec3(aPos.x, aPos.y - 0.030 - 0.010 * k, aPos.z);
      w = 0.015 * size * mix(0.62, 1.0, k);
      h = 0.027 * size * mix(0.62, 1.0, k);
      vis = smoothstep(0.0, 0.35, k) * 0.9;
      el = 0.82;
    } else if (age < uHang + fallT) {
      float tt = age - uHang;
      float u = tt / fallT;
      float drop = 0.35 * tt + 0.5 * uGrav * tt * tt;
      c = vec3(aPos.x + 0.034 * tt, aPos.y - 0.030 - drop, aPos.z + 0.016 * tt);
      w = 0.016 * size;
      h = 0.032 * size * mix(1.15, 2.35, u);
      vis = 1.0;
      el = mix(1.2, 2.3, u);
    }
  } else {
    float tw = 0.55 + 0.45 * sin(uTime * 1.7 + aKind.y);
    c = vec3(aPos.x, aPos.y - 0.016 * aData.w - 0.003 * sin(uTime * 0.9 + aKind.y * 2.0), aPos.z);
    w = 0.013 * size;
    h = 0.026 * size;
    vis = 0.42 * tw + 0.18;
    el = 0.82;
  }
  vec3 toCam = normalize(cameraPosition - c);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  vec3 wp = c + right * (position.x * w) + vec3(0.0, 1.0, 0.0) * (position.y * h);
  vUv = position.xy;
  vA = vis;
  vEl = el;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
const DROP_F = `
precision highp float;
uniform vec3 uColor;
uniform float uGain;
varying vec2 vUv;
varying float vA;
varying float vEl;
void main() {
  if (vA < 0.003) discard;
  vec2 q = vUv;
  float r = length(vec2(q.x, q.y + 0.28));
  float head = 1.0 - smoothstep(0.50, 1.0, r);
  float ty = clamp((q.y + 0.30) / 1.25, 0.0, 1.0);
  float tw = mix(0.62, 0.08, ty);
  float tail = (1.0 - smoothstep(tw * 0.55, tw, abs(q.x))) * (1.0 - smoothstep(0.72, 1.0, ty));
  tail *= smoothstep(1.02, 1.35, vEl);
  float body = max(head, tail);
  float spec = exp(-(pow(q.x + 0.20, 2.0) + pow(q.y + 0.12, 2.0)) / 0.035);
  vec3 col = uColor * (0.85 + 1.1 * spec);
  gl_FragColor = vec4(col, clamp(body, 0.0, 1.0) * vA * uGain);
}
`;

// ---------- 雨棚滴水落点溅环 ----------
const SPLAT_V = `
precision highp float;
uniform float uTime;
uniform float uHang;
uniform float uDur;
attribute vec3 aPos;   // 落点 x, 地面 y, z
attribute vec4 aData;  // period, phase, fallT, size
varying vec2 vUv;
varying float vK;
varying float vOn;
void main() {
  float age = mod(uTime + aData.y, aData.x) - uHang - aData.z;
  float k = age / uDur;
  vOn = step(0.0, age) * step(age, uDur);
  vK = clamp(k, 0.0, 1.0);
  vUv = position.xy;
  float s = aData.w * 0.22;
  vec3 wp = aPos + vec3(position.x * s, 0.0, position.y * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
const SPLAT_F = `
precision highp float;
uniform vec3 uColor;
uniform float uGain;
varying vec2 vUv;
varying float vK;
varying float vOn;
void main() {
  if (vOn < 0.5) discard;
  float r = length(vUv);
  float k = vK;
  float rad = mix(0.10, 0.88, 1.0 - pow(1.0 - k, 2.0));
  float wd = mix(0.15, 0.05, k);
  float ring = 1.0 - smoothstep(0.0, wd, abs(r - rad));
  float ring2 = 1.0 - smoothstep(0.0, wd * 1.8, abs(r - rad * 0.55));
  float fade = (1.0 - k) * (1.0 - k);
  float core = (1.0 - smoothstep(0.0, 0.38, r)) * (1.0 - smoothstep(0.0, 0.22, k)) * 0.8;
  float a = (ring * 0.95 + ring2 * 0.3 + core) * fade;
  gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * uGain);
}
`;

// ---------- 湿亮点 + 微尘（Points） ----------
const POINT_V = `
precision highp float;
uniform float uTime;
uniform float uPR;
attribute vec4 aData; // kind(0 湿亮点 / 1 微尘), phase, size, alpha
attribute vec3 aColor;
varying vec3 vCol;
varying float vA;
void main() {
  vec3 p = position;
  float kind = aData.x;
  if (kind > 0.5) {
    float ph = aData.y * 6.28318;
    p.x += sin(uTime * 0.27 + ph) * 0.42 + sin(uTime * 0.11 + ph * 2.3) * 0.20;
    p.y += sin(uTime * 0.21 + ph * 1.7) * 0.24;
    p.z += cos(uTime * 0.24 + ph * 1.3) * 0.42;
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float a;
  if (kind > 0.5) {
    a = aData.w * (0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 0.8 + aData.y * 17.0)));
  } else {
    float tw = 0.5 + 0.5 * sin(uTime * (1.6 + aData.y * 3.0) + aData.y * 31.0);
    a = aData.w * (0.3 + 0.7 * tw * tw);
  }
  vA = a;
  vCol = aColor;
  gl_PointSize = aData.z * uPR * clamp(13.0 / max(-mv.z, 1.0), 0.5, 2.0);
}
`;
const POINT_F = `
precision highp float;
varying vec3 vCol;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  if (r > 1.0) discard;
  float a = pow(1.0 - r, 2.0);
  gl_FragColor = vec4(vCol * (0.85 + 0.25 * a), a * vA);
}
`;

// ---------- 光锥 ----------
const CONE_V = `
precision highp float;
uniform float uH;
varying float vH;
varying float vU;
varying vec3 vN;
varying vec3 vV;
void main() {
  vH = position.y / uH + 0.5;
  vU = uv.x;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const CONE_F = `
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
varying float vH;
varying float vU;
varying vec3 vN;
varying vec3 vV;
void main() {
  float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float vert = smoothstep(0.0, 0.18, vH) * (0.18 + 0.82 * vH);
  float n = 0.78 + 0.22 * sin(vU * 46.0 + vH * 15.0 + uTime * 0.9) * sin(vH * 22.0 - uTime * 0.55);
  gl_FragColor = vec4(uColor, rim * vert * n * uOpacity);
}
`;

// ============================================================================
// 主入口
// ============================================================================
export function buildFx(ctx) {
  const { root: sceneRoot, renderer } = ctx;
  const fx = new THREE.Group();
  fx.name = 'fx';
  sceneRoot.add(fx);
  const rng = mulberry32(20261215);
  const timeMats = []; // 全部需要更新 uTime 的 ShaderMaterial

  const tex = makeReflectTextures();
  const refs = ctx.refs || {};
  const sf = refs.storeFront || { glassZ: 0.362, glassX0: L.glass.x0, glassX1: L.glass.x1, glassY0: L.glass.y0, glassY1: L.glass.y1 };
  const ae = refs.awningEdge || { x0: -2.82, x1: 2.2, y: 2.31, z: 1.49 };
  const EDGE = { x0: ae.x0 + 0.08, x1: ae.x1 - 0.08, y: ae.y - 0.004, z: ae.z + 0.022 };

  // -------------------------------------------------------------------------
  // 1. 持续降雨（InstancedBufferGeometry：相机朝向 ribbon，两层）
  // -------------------------------------------------------------------------
  {
    const layers = [
      { n: 800, len: [0.58, 1.10], alpha: [0.32, 0.54], wid: 0.0260, speed: [9.6, 14.0], color: new THREE.Color(0.80, 0.89, 1.0), order: 8.2 },
      { n: 1600, len: [0.32, 0.66], alpha: [0.17, 0.34], wid: 0.0130, speed: [8.2, 12.2], color: new THREE.Color(0.58, 0.72, 0.97), order: 8.1 },
    ];
    const wind = new THREE.Vector3(-0.12, -1, 0.06);
    for (const ly of layers) {
      const base = new Float32Array(ly.n * 3);
      const data = new Float32Array(ly.n * 4);
      for (let i = 0; i < ly.n; i++) {
        base[i * 3] = -5.25 + rng() * 11.15;     // x：略偏左留出风向漂移空间
        base[i * 3 + 1] = rng() * 9.4;            // y 起点（相位）
        base[i * 3 + 2] = -5.9 + rng() * 11.6;    // z
        data[i * 4] = ly.speed[0] + rng() * (ly.speed[1] - ly.speed[0]);
        data[i * 4 + 1] = ly.len[0] + rng() * (ly.len[1] - ly.len[0]);
        data[i * 4 + 2] = ly.alpha[0] + rng() * (ly.alpha[1] - ly.alpha[0]);
        data[i * 4 + 3] = rng();
      }
      const geo = instQuadGeometry({ aBase: { data: base, size: 3 }, aData: { data, size: 4 } });
      const mat = new THREE.ShaderMaterial({
        vertexShader: RAIN_V,
        fragmentShader: RAIN_F,
        uniforms: {
          uTime: { value: 0 }, uWid: { value: ly.wid }, uSpan: { value: 9.4 },
          uWind: { value: wind }, uColor: { value: ly.color },
        },
        transparent: true, depthWrite: false, depthTest: true,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      timeMats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = ly.order;
      fx.add(mesh);
    }
  }

  // -------------------------------------------------------------------------
  // 地面随机取样工具
  // -------------------------------------------------------------------------
  const inBlocked = (x, z) => {
    for (let i = 0; i < BLOCKED.length; i++) {
      const b = BLOCKED[i];
      if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) return true;
    }
    return false;
  };
  const sampleGround = () => {
    for (let tries = 0; tries < 24; tries++) {
      let r = rng(), zi = 0;
      for (let i = 0; i < ZONES.length; i++) { if (r < ZONES[i].w) { zi = i; break; } r -= ZONES[i].w; }
      const zn = ZONES[zi];
      const x = zn.x0 + rng() * (zn.x1 - zn.x0);
      const z = zn.z0 + rng() * (zn.z1 - zn.z0);
      if (!inBlocked(x, z)) return { x, y: zn.y, z };
    }
    return { x: 0, y: Y.splashRoad, z: 4.8 };
  };

  // -------------------------------------------------------------------------
  // 2. 地面水花（instanced 平铺 quad：扩张环 + 中心闪点 + 短辐条）
  // -------------------------------------------------------------------------
  {
    const N = 100;
    const pos = new Float32Array(N * 3);
    const dat = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      let x, y, z, size;
      if (rng() < 0.2) {
        // 落在水洼上
        const p = PUDDLES[Math.floor(rng() * PUDDLES.length)];
        const a = rng() * TAU, rr = Math.sqrt(rng()) * 0.66;
        x = p.x + Math.cos(a) * p.rx * rr;
        z = p.z + Math.sin(a) * p.rz * rr;
        y = p.y + 0.008;
        size = 0.036 + rng() * 0.032;
      } else {
        const g = sampleGround();
        x = g.x; y = g.y; z = g.z;
        size = 0.050 + rng() * 0.062;
      }
      const period = 0.62 + rng() * 0.85;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      dat[i * 4] = period;
      dat[i * 4 + 1] = rng() * period;
      dat[i * 4 + 2] = 0.25 + rng() * 0.11;
      dat[i * 4 + 3] = size;
    }
    const geo = instQuadGeometry({ aPos: { data: pos, size: 3 }, aData: { data: dat, size: 4 } });
    const mat = new THREE.ShaderMaterial({
      vertexShader: SPLASH_V, fragmentShader: SPLASH_F,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0.72, 0.84, 1.0) }, uGain: { value: 0.50 } },
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    timeMats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3.9;
    fx.add(mesh);
  }

  // -------------------------------------------------------------------------
  // 3. 积水水洼 + 程序化涟漪
  // -------------------------------------------------------------------------
  {
    const geo = new THREE.PlaneGeometry(1, 1);
    for (const p of PUDDLES) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: PUDDLE_V, fragmentShader: PUDDLE_F,
        uniforms: {
          uTime: { value: 0 },
          uCenter: { value: new THREE.Vector2(p.x, p.z) },
          uRad: { value: new THREE.Vector2(p.rx, p.rz) },
          uRot: { value: p.rot },
          uSeed: { value: p.seed },
          uTintA: { value: new THREE.Vector3(p.a[0], p.a[1], p.a[2]) },
          uTintB: { value: new THREE.Vector3(p.b[0], p.b[1], p.b[2]) },
          uTintS: { value: p.ts },
          uAlpha: { value: p.al * 0.80 },
        },
        transparent: true, depthWrite: false, depthTest: true,
        blending: THREE.NormalBlending, side: THREE.DoubleSide,
      });
      timeMats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(p.rx * 2 * 1.28, p.rz * 2 * 1.28, 1);
      m.rotation.set(-Math.PI / 2, 0, p.rot);
      m.position.set(p.x, p.y, p.z);
      m.renderOrder = 3.2;
      fx.add(m);
    }
  }

  // -------------------------------------------------------------------------
  // 4. 湿路面灯光倒影（additive：sheen 天光 + 拉长光带 + 光斑）
  // -------------------------------------------------------------------------
  const sigMats = [];
  const tealMats = [];
  let doorPool, doorGlassMat;
  {
    const addQuad = (map, x, y, z, w, h, color, opacity, rot, order) => {
      const mat = new THREE.MeshBasicMaterial({
        map, color, transparent: true, opacity, blending: THREE.AdditiveBlending,
        depthWrite: false, depthTest: true, toneMapped: false, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.rotation.set(-Math.PI / 2, 0, rot);
      m.position.set(x, y, z);
      m.renderOrder = order;
      fx.add(m);
      return m;
    };
    const pool = (x, z, w, h, color, op, y, rot = 0) => addQuad(tex.texPool, x, y, z, w, h, color, op, rot, 3.62);
    const sheen = (x, z, w, h, color, op, y, rot = 0) => addQuad(tex.texSheen, x, y, z, w, h, color, op, rot, 2.2);
    const streak = (bx, bz, dx, dz, len, wid, color, op, y) => {
      const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const cx = bx + dx * len * 0.5, cz = bz + dz * len * 0.5;
      return addQuad(tex.texStreak, cx, y, cz, wid, len, color, op, Math.atan2(-dx, -dz), 3.62);
    };
    const streakT = (bx, bz, dx, dz, len, wid, color, op, y) => {
      const m = streak(bx, bz, dx, dz, len, wid, color, op, y);
      m.userData.baseOp = op; tealMats.push(m);
      return m;
    };

    // ---- 湿沥青天光（很淡的冷色云纹，大面积） ----
    sheen(0.0, 4.9, 11.5, 2.62, 0x8fa9e8, 0.105, Y.sheenRoad, 0.01);
    sheen(4.92, 0.55, 2.6, 10.6, 0x88a2dd, 0.095, Y.sheenRoad, 0.02);
    sheen(0.35, 1.92, 6.4, 2.9, 0xa8b4dd, 0.082, Y.sheenWalk, 0.0);
    sheen(2.9, -2.7, 1.26, 6.0, 0xa8b4dd, 0.072, Y.sheenWalk, 0.0);
    sheen(-4.45, 1.9, 3.05, 3.0, 0xb2a8d6, 0.082, Y.sheenLot, 0.0);
    sheen(-3.6, -2.45, 1.42, 5.5, 0xc8a6c2, 0.072, Y.sheenLot, 0.0);

    // ---- 橱窗 / 雨棚暖金（最显眼；沿 z 拉长、噪声打散，保持克制） ----
    pool(0.18, 2.30, 5.4, 2.9, K.warm, 0.18, Y.sheenWalk, 0.05);
    streak(0.35, 1.05, 0.10, 1, 3.1, 2.5, K.warmDeep, 0.27, Y.sheenWalk);
    streak(-1.35, 1.05, -0.07, 1, 2.8, 2.0, K.warm, 0.21, Y.sheenWalk);
    streak(1.55, 1.10, 0.05, 1, 2.8, 1.85, K.warm, 0.20, Y.sheenWalk);
    pool(2.25, 4.62, 3.5, 4.0, K.warmDeep, 0.23, Y.sheenRoad, -0.05);
    streak(2.20, 3.10, 0.08, 1, 4.6, 2.5, K.warmDeep, 0.32, Y.sheenRoad);
    streak(0.65, 3.15, -0.04, 1, 3.9, 1.8, K.warm, 0.22, Y.sheenRoad);
    streak(3.55, 3.15, 0.20, 1, 3.6, 1.5, K.warm, 0.20, Y.sheenRoad);
    doorPool = pool(1.54, 1.62, 2.0, 1.9, 0xffd28e, 0.18, Y.sheenWalk, 0.02);

    // ---- 大招牌青绿（主色之一，强度约 0.75×） ----
    pool(0.10, 3.45, 4.6, 2.6, K.teal, 0.12, Y.sheenRoad, 0.0);
    streakT(0.15, 3.12, 0.05, 1, 3.8, 2.5, K.teal, 0.21, Y.sheenRoad);
    streakT(-1.85, 3.12, -0.06, 1, 3.0, 1.45, K.teal, 0.16, Y.sheenRoad);
    streakT(1.85, 3.12, 0.10, 1, 2.9, 1.35, K.teal, 0.15, Y.sheenRoad);
    streakT(2.95, 0.38, 0.10, 1, 3.0, 0.85, K.tealDeep, 0.12, Y.sheenRoad); // 右竖招 → 右路
    pool(2.86, -0.42, 1.9, 2.3, K.teal, 0.10, Y.sheenWalk, 0.0);

    // ---- 路灯冷白（street：灯头 (2.45,4.92,3.72)，地面光斑约 (2.35,3.7)） ----
    pool(2.52, 4.20, 3.2, 3.6, K.lamp, 0.23, Y.sheenRoad, 0.0);
    streak(2.45, 3.72, 0.10, 1, 4.2, 1.15, K.lamp, 0.33, Y.sheenRoad);

    // ---- 贩卖机冷青白（正面 x≈2.90，z -2.22..-1.26） ----
    pool(3.12, -1.58, 1.7, 2.5, 0xd2ecff, 0.17, Y.sheenWalk, 0.0);
    streak(3.25, -1.05, 0.26, 1, 1.8, 0.95, K.vending, 0.20, Y.sheenWalk);
    streak(3.74, -1.22, 0.46, 1, 3.6, 1.15, K.vending, 0.24, Y.sheenRoad);
    pool(4.55, -1.25, 1.5, 2.8, K.vending, 0.14, Y.sheenRoad, 0.0);

    // ---- 邻楼霓虹粉（-4.22, 3.45, -0.02，只做点缀）+ 巷口 A 字灯箱暖黄 ----
    pool(-4.35, 1.30, 1.9, 2.9, K.neon, 0.12, Y.sheenLot, 0.0);
    streak(-4.12, 0.46, 0.08, 1, 3.1, 1.15, K.neon, 0.27, Y.sheenLot);
    streak(-4.55, 0.52, -0.10, 1, 2.3, 0.85, K.neon, 0.18, Y.sheenLot);
    pool(-4.06, 0.76, 0.95, 1.25, K.amber, 0.21, Y.sheenLot, 0.0);
    pool(-3.62, -0.92, 1.45, 1.9, 0xffbf78, 0.12, Y.sheenLot, 0.0);
    pool(1.72, -3.62, 1.7, 1.4, 0xffc27a, 0.15, Y.sheenLot, 0.0);

    // ---- 远处信号灯红 / 黄 / 绿（动态，与 street 相位同步；很淡） ----
    sigMats.push(streak(4.86, -3.65, 0.08, 1, 2.9, 0.85, 0x4cf0b4, 0.24, Y.sheenRoad).material);
    sigMats.push(pool(4.60, -3.86, 2.3, 2.1, 0x4cf0b4, 0.15, Y.sheenRoad, 0.0).material);
  }

  // -------------------------------------------------------------------------
  // 5. 橱窗 / 门玻璃雨痕（additive shader，不遮室内）
  // -------------------------------------------------------------------------
  {
    const glassZ = sf.glassZ + 0.038; // 0.400：在店壳玻璃(0.362)/贴纸(0.371)之前、窗框前沿(0.42)之后
    const mkGlassMat = (opts) => new THREE.ShaderMaterial({
      vertexShader: GLASS_V, fragmentShader: GLASS_F,
      uniforms: {
        uTime: { value: 0 }, uSeed: { value: opts.seed },
        uSize: { value: new THREE.Vector2(opts.w, opts.h) },
        uCols: { value: opts.cols }, uFineCols: { value: opts.fine },
        uGain: { value: opts.gain }, uBeadGain: { value: opts.bead },
        uSheen: { value: opts.sheen }, uVis: { value: 1 },
        uCool: { value: new THREE.Color(0.58, 0.74, 0.98) },
      },
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    // 橱窗
    const w = sf.glassX1 - sf.glassX0, h = sf.glassY1 - sf.glassY0;
    const wc = { x: (sf.glassX0 + sf.glassX1) / 2, y: (sf.glassY0 + sf.glassY1) / 2 };
    const wMat = mkGlassMat({ seed: 3.1, w, h, cols: 15, fine: 28, gain: 0.88, bead: 0.72, sheen: 1.0 });
    timeMats.push(wMat);
    const wMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wMat);
    wMesh.position.set(wc.x, wc.y, glassZ);
    wMesh.renderOrder = 7.2;
    fx.add(wMesh);

    // 门（随自动门开合淡出，避免雨痕悬在打开的门洞上）
    const dw = L.door.x1 - L.door.x0 - 0.04, dh = L.door.y1 - L.door.y0 - 0.1;
    const dc = { x: (L.door.x0 + L.door.x1) / 2, y: (L.door.y0 + L.door.y1) / 2 };
    doorGlassMat = mkGlassMat({ seed: 9.4, w: dw, h: dh, cols: 5, fine: 9, gain: 0.78, bead: 0.60, sheen: 0.9 });
    timeMats.push(doorGlassMat);
    const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), doorGlassMat);
    dMesh.position.set(dc.x, dc.y, glassZ);
    dMesh.renderOrder = 7.2;
    fx.add(dMesh);
  }

  // -------------------------------------------------------------------------
  // 6. 雨棚滴水 + 静态挂珠 + 落点溅环
  // -------------------------------------------------------------------------
  {
    const nEm = 14;
    const nBead = 28;
    const n = nEm + nBead;
    const pos = new Float32Array(n * 3);
    const dat = new Float32Array(n * 4);
    const kind = new Float32Array(n * 2);
    const spos = new Float32Array(nEm * 3);
    const sdat = new Float32Array(nEm * 4);
    const grav = 7.0, v0 = 0.35, hang = 0.34;
    const fallH = EDGE.y - 0.030 - 0.148;
    const fallT = (-v0 + Math.sqrt(v0 * v0 + 2 * grav * fallH)) / grav;
    for (let i = 0; i < nEm; i++) {
      const x = EDGE.x0 + ((i + 0.2 + rng() * 0.6) / nEm) * (EDGE.x1 - EDGE.x0);
      const period = 1.55 + rng() * 1.95;
      const phase = rng() * period;
      const size = 0.8 + rng() * 0.45;
      const z = EDGE.z;
      pos[i * 3] = x; pos[i * 3 + 1] = EDGE.y; pos[i * 3 + 2] = z;
      dat[i * 4] = period; dat[i * 4 + 1] = phase; dat[i * 4 + 2] = fallT; dat[i * 4 + 3] = size;
      kind[i * 2] = 0; kind[i * 2 + 1] = rng() * 10;
      // 落点（与 vertex shader 的漂移一致）
      const gx = x + 0.034 * fallT, gz = z + 0.016 * fallT;
      spos[i * 3] = gx; spos[i * 3 + 1] = 0.149; spos[i * 3 + 2] = gz;
      sdat[i * 4] = period; sdat[i * 4 + 1] = phase; sdat[i * 4 + 2] = fallT; sdat[i * 4 + 3] = size;
    }
    for (let i = 0; i < nBead; i++) {
      const j = nEm + i;
      const x = EDGE.x0 + rng() * (EDGE.x1 - EDGE.x0);
      pos[j * 3] = x; pos[j * 3 + 1] = EDGE.y; pos[j * 3 + 2] = EDGE.z + 0.004;
      dat[j * 4] = 1; dat[j * 4 + 1] = 0; dat[j * 4 + 2] = 1; dat[j * 4 + 3] = 0.55 + rng() * 0.5;
      kind[j * 2] = 1; kind[j * 2 + 1] = rng() * 10;
    }
    const dropGeo = instQuadGeometry({ aPos: { data: pos, size: 3 }, aData: { data: dat, size: 4 }, aKind: { data: kind, size: 2 } });
    const dropMat = new THREE.ShaderMaterial({
      vertexShader: DROP_V, fragmentShader: DROP_F,
      uniforms: {
        uTime: { value: 0 }, uHang: { value: hang }, uGrav: { value: grav }, uSize: { value: 1 },
        uColor: { value: new THREE.Color(0.78, 0.90, 1.0) }, uGain: { value: 0.82 },
      },
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    timeMats.push(dropMat);
    const dropMesh = new THREE.Mesh(dropGeo, dropMat);
    dropMesh.frustumCulled = false;
    dropMesh.renderOrder = 7.6;
    fx.add(dropMesh);

    const splatGeo = instQuadGeometry({ aPos: { data: spos, size: 3 }, aData: { data: sdat, size: 4 } });
    const splatMat = new THREE.ShaderMaterial({
      vertexShader: SPLAT_V, fragmentShader: SPLAT_F,
      uniforms: {
        uTime: { value: 0 }, uHang: { value: hang }, uDur: { value: 0.42 },
        uColor: { value: new THREE.Color(0.74, 0.86, 1.0) }, uGain: { value: 0.64 },
      },
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    timeMats.push(splatMat);
    const splatMesh = new THREE.Mesh(splatGeo, splatMat);
    splatMesh.frustumCulled = false;
    splatMesh.renderOrder = 7.3;
    fx.add(splatMesh);
  }

  // -------------------------------------------------------------------------
  // 7. 薄雾 / 光锥 / 湿亮点 + 微尘
  // -------------------------------------------------------------------------
  const mists = [];
  {
    const defs = [
      { x: 0.1, z: 5.25, h: 1.9, w: 7.6, c: 0x8aa9d8, op: 0.075, ax: 0.55, az: 0.20, ph: 0.4, sp: 0.13 },
      { x: 1.5, z: 4.95, h: 1.5, w: 6.2, c: 0x9fb2d8, op: 0.055, ax: 0.45, az: 0.16, ph: 2.1, sp: 0.10 },
      { x: -4.7, z: 1.7, h: 1.7, w: 4.4, c: 0xb69ad8, op: 0.065, ax: 0.28, az: 0.22, ph: 1.3, sp: 0.12 },
      { x: 4.9, z: 3.2, h: 1.6, w: 4.6, c: 0x86a4d0, op: 0.065, ax: 0.24, az: 0.24, ph: 3.4, sp: 0.11 },
      { x: -0.9, z: 2.55, h: 1.15, w: 5.0, c: 0xffc98a, op: 0.045, ax: 0.32, az: 0.14, ph: 0.9, sp: 0.16 },
      { x: 3.9, z: -3.7, h: 1.7, w: 5.0, c: 0x7f9cc8, op: 0.07, ax: 0.30, az: 0.22, ph: 4.2, sp: 0.10 },
      { x: -4.1, z: -3.5, h: 1.7, w: 4.4, c: 0xb28fd0, op: 0.06, ax: 0.26, az: 0.20, ph: 5.3, sp: 0.10 },
      { x: -3.5, z: 0.6, h: 1.15, w: 2.0, c: 0xffc98a, op: 0.05, ax: 0.18, az: 0.22, ph: 2.8, sp: 0.14 },
    ];
    for (const d of defs) {
      const mat = new THREE.SpriteMaterial({
        map: tex.texMist, color: d.c, transparent: true, opacity: d.op,
        blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false,
      });
      const s = new THREE.Sprite(mat);
      s.scale.set(d.w, d.h, 1);
      s.position.set(d.x, d.h * 0.5 + 0.04, d.z);
      s.renderOrder = 8.8;
      fx.add(s);
      mists.push({ s, x: d.x, y: d.h * 0.5 + 0.04, z: d.z, op: d.op, ax: d.ax, az: d.az, ph: d.ph, sp: d.sp });
    }
  }

  {
    // 光锥：路灯冷白 + 雨棚下暖光
    const mkCone = (rt, rb, h, x, yc, z, color, op) => {
      const geo = new THREE.CylinderGeometry(rt, rb, h, 30, 6, true);
      const mat = new THREE.ShaderMaterial({
        vertexShader: CONE_V, fragmentShader: CONE_F,
        uniforms: { uTime: { value: 0 }, uH: { value: h }, uColor: { value: new THREE.Color(color[0], color[1], color[2]) }, uOpacity: { value: op } },
        transparent: true, depthWrite: false, depthTest: true,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      timeMats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, yc, z);
      m.renderOrder = 8.5;
      fx.add(m);
    };
    mkCone(0.10, 2.15, 4.84, 2.45, 0.07 + 4.84 * 0.5, 3.72, [0.78, 0.87, 1.0], 0.105); // 路灯
    mkCone(0.95, 2.75, 2.36, 0.02, 0.12 + 2.36 * 0.5, 1.62, [1.0, 0.80, 0.54], 0.052); // 雨棚暖光
  }

  {
    // 湿亮点（地面闪烁）+ 微尘（灯锥/店前漂浮）
    const glints = 170, motes = 36;
    const n = glints + motes;
    const pos = new Float32Array(n * 3);
    const dat = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < glints; i++) {
      const g = sampleGround();
      pos[i * 3] = g.x; pos[i * 3 + 1] = g.y + 0.012; pos[i * 3 + 2] = g.z;
      dat[i * 4] = 0; dat[i * 4 + 1] = rng(); dat[i * 4 + 2] = 1.1 + rng() * 1.9; dat[i * 4 + 3] = 0.22 + rng() * 0.5;
      // 配色：冷白为主，店前暖金、右侧冷青、停车位粉
      let r = 0.72, gg = 0.84, b = 1.0;
      const warmW = clamp(1 - Math.hypot(g.x - 0.5, (g.z - 3.8) * 0.8) / 3.6, 0, 1);
      const pinkW = clamp(1 - Math.hypot(g.x + 4.4, g.z - 1.2) / 2.6, 0, 1) * 0.8;
      if (rng() < warmW * 0.85) { r = 1.0; gg = 0.84; b = 0.60; }
      else if (rng() < pinkW) { r = 1.0; gg = 0.62; b = 0.82; }
      else if (rng() < 0.18) { r = 0.62; gg = 0.95; b = 0.9; }
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
    }
    for (let i = 0; i < motes; i++) {
      const j = glints + i;
      let x, y, z;
      if (i < 14) {
        // 路灯锥内
        const a = rng() * TAU, rr = Math.sqrt(rng()) * 1.9;
        x = 2.45 + Math.cos(a) * rr;
        z = 3.72 + Math.sin(a) * rr;
        y = 0.5 + rng() * 3.8;
      } else if (i < 26) {
        x = -2.4 + rng() * 5.4; z = 1.2 + rng() * 2.6; y = 0.5 + rng() * 2.0;
      } else {
        x = -4.2 + rng() * 2.6; z = -3.0 + rng() * 3.2; y = 0.5 + rng() * 2.2;
      }
      pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z;
      dat[j * 4] = 1; dat[j * 4 + 1] = rng(); dat[j * 4 + 2] = 2.4 + rng() * 2.6; dat[j * 4 + 3] = 0.10 + rng() * 0.22;
      if (rng() < 0.55) { col[j * 3] = 1.0; col[j * 3 + 1] = 0.86; col[j * 3 + 2] = 0.64; }
      else { col[j * 3] = 0.72; col[j * 3 + 1] = 0.84; col[j * 3 + 2] = 1.0; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(dat, 4));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 1), 14);
    const mat = new THREE.ShaderMaterial({
      vertexShader: POINT_V, fragmentShader: POINT_F,
      uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.AdditiveBlending,
    });
    timeMats.push(mat);
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 8.35;
    fx.add(pts);
  }

  // -------------------------------------------------------------------------
  // 统一动画
  // -------------------------------------------------------------------------
  const sigCols = [new THREE.Color(0x4cf0b4), new THREE.Color(0xffd45a), new THREE.Color(0xff6a5a)];
  const sigInit = new THREE.Color(0x4cf0b4);
  const sigBase = sigMats.map((m) => m.opacity);
  for (const m of sigMats) m.color.copy(sigInit);

  ctx.updaters.push((t) => {
    for (let i = 0; i < timeMats.length; i++) timeMats[i].uniforms.uTime.value = t;

    // 信号灯倒影颜色（0-6 绿 / 6-8 黄 / 8-14 红；与 street 的周期一致，带极轻呼吸闪烁）
    const tc = t % 14;
    const ci = tc < 6 ? 0 : (tc < 8 ? 1 : 2);
    const sigBreath = 0.88 + 0.12 * Math.sin(t * 2.6) * Math.sin(t * 4.7 + 0.8);
    for (let i = 0; i < sigMats.length; i++) {
      sigMats[i].color.copy(sigCols[ci]);
      sigMats[i].opacity = sigBase[i] * sigBreath;
    }

    // 自动门开合（与 store.js 同公式）：门口暖光倒影增强，门玻璃雨痕淡出
    const p = (t + 1.8) % 13.5;
    let open = 0;
    if (p >= 7.8 && p < 8.8) open = smooth(p - 7.8);
    else if (p >= 8.8 && p < 11.0) open = 1;
    else if (p >= 11.0 && p < 12.2) open = 1 - smooth((p - 11.0) / 1.2);
    if (doorPool) doorPool.material.opacity = 0.18 + 0.30 * open;
    if (doorGlassMat) doorGlassMat.uniforms.uVis.value = 1 - open;

    // 大招牌轻微闪烁同步到青绿倒影
    const ph = t % 11.7;
    let f = 1 + Math.sin(t * 1.35) * 0.02;
    if (ph > 6.05 && ph < 6.12) f *= 0.72;
    else if (ph > 6.19 && ph < 6.25) f *= 0.9;
    else if (ph > 6.32 && ph < 6.38) f *= 0.78;
    else if (ph > 9.62 && ph < 9.67) f *= 0.86;
    for (let i = 0; i < tealMats.length; i++) tealMats[i].material.opacity = tealMats[i].userData.baseOp * f;

    // 薄雾缓慢漂移 + 呼吸
    for (let i = 0; i < mists.length; i++) {
      const m = mists[i];
      m.s.position.x = m.x + Math.sin(t * m.sp + m.ph) * m.ax;
      m.s.position.z = m.z + Math.cos(t * m.sp * 0.8 + m.ph * 1.7) * m.az;
      m.s.position.y = m.y + Math.sin(t * 0.19 + m.ph * 2.1) * 0.05;
      m.s.material.opacity = m.op * (0.82 + 0.18 * Math.sin(t * 0.23 + m.ph * 3.1));
    }
  });

  ctx.refs.fx = {
    puddles: PUDDLES.map((q) => ({ x: q.x, z: q.z, rx: q.rx, rz: q.rz, y: q.y })),
    glass: { z: sf.glassZ + 0.038 },
    awningEdge: EDGE,
  };
  return fx;
}
