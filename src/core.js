// 雨夜便利店街角 —— 通用工具：三渲二材质、描边、发光、画布贴图、几何脚手架
import * as THREE from 'three';
import { C } from './layout.js';

export const TAU = Math.PI * 2;
export const JP = '"Yu Gothic", "Yu Gothic UI", "Meiryo", "MS Gothic", "Noto Sans JP", sans-serif';
export const EN = '"Segoe UI", "Bahnschrift", "Arial", sans-serif';
export const JP_BRUSH = '"Yu Mincho", "Yu Gothic", "MS Mincho", serif';

// ---------- 随机 / 数学 ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// ---------- 卡通渐变 ----------
function makeGradient(steps) {
  const data = new Uint8Array(steps.length);
  steps.forEach((v, i) => (data[i] = Math.round(v * 255)));
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
// 三阶柔光 + 四阶；给不同材质用
export const GRAD_SOFT = makeGradient([0.52, 0.72, 0.9, 1.0]);
export const GRAD_HARD = makeGradient([0.42, 0.68, 0.94, 1.0]);
export const GRAD_DARK = makeGradient([0.34, 0.58, 0.86, 1.0]);

const outlineMat = new THREE.LineBasicMaterial({ color: C.outline, transparent: true, opacity: 0.92 });
const outlineMatSoft = new THREE.LineBasicMaterial({ color: 0x1c2233, transparent: true, opacity: 0.62 });

// v2 写实版：toon() 保留调用名，但返回 PBR 标准材质（颜色/贴图/自发光参数不变）。
// 材质按「看起来像什么」给不同的粗糙度/金属度：默认 0.78 粗糙，可用 opts.roughness / metalness 覆盖。
export function toon(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    map: opts.map || null,
    roughness: opts.roughness !== undefined ? opts.roughness : 0.78,
    metalness: opts.metalness !== undefined ? opts.metalness : 0.0,
    emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
    emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 1,
    emissiveMap: opts.emissiveMap || null,
    transparent: !!opts.transparent,
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : true,
    alphaTest: opts.alphaTest || 0,
    envMapIntensity: opts.envMapIntensity !== undefined ? opts.envMapIntensity : 0.6,
  });
  return m;
}

export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    map: opts.map || null,
    transparent: !!opts.transparent,
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : true,
    blending: opts.blending !== undefined ? opts.blending : THREE.NormalBlending,
    toneMapped: false,
    alphaTest: opts.alphaTest || 0,
  });
}

// ---------- 描边 ----------
export function addOutline(mesh, opts = {}) {
  if (true) return null; // v2 写实版：不要卡通描边线
  const geo = mesh.geometry;
  const edges = new THREE.EdgesGeometry(geo, opts.threshold !== undefined ? opts.threshold : 32);
  if (!edges.attributes.position || edges.attributes.position.count === 0) return null;
  const mat = opts.color !== undefined
    ? new THREE.LineBasicMaterial({ color: opts.color, transparent: true, opacity: opts.opacity !== undefined ? opts.opacity : 0.92 })
    : (opts.soft ? outlineMatSoft : outlineMat);
  const line = new THREE.LineSegments(edges, mat);
  line.renderOrder = 2;
  line.userData.isOutline = true;
  mesh.add(line);
  return line;
}

// ---------- 几何脚手架（中心坐标） ----------
function resolveMat(mat) {
  return typeof mat === 'number' ? toon(mat) : mat;
}

export function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, resolveMat(mat));
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  if (opts.scale) {
    if (Array.isArray(opts.scale)) m.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    else m.scale.setScalar(opts.scale);
  }
  if (opts.name) m.name = opts.name;
  if (opts.castShadow) m.castShadow = true;
  parent.add(m);
  if (opts.outline === true || (opts.outline !== false && opts.outline !== undefined)) {
    addOutline(m, typeof opts.outline === 'object' ? opts.outline : {});
  }
  return m;
}

export function addBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, resolveMat(mat));
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  if (opts.name) m.name = opts.name;
  parent.add(m);
  if (opts.outline !== false) addOutline(m, typeof opts.outline === 'object' ? opts.outline : { threshold: opts.threshold !== undefined ? opts.threshold : 32, soft: opts.soft });
  return m;
}

// 圆柱/圆台：r 为底半径，opts.rTop 可覆盖顶半径
export function addCyl(parent, r, h, mat, x = 0, y = 0, z = 0, opts = {}) {
  const geo = new THREE.CylinderGeometry(opts.rTop !== undefined ? opts.rTop : r, opts.rBot !== undefined ? opts.rBot : r, h, opts.seg || 18, 1, !!opts.open);
  const m = new THREE.Mesh(geo, resolveMat(mat));
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  if (opts.name) m.name = opts.name;
  parent.add(m);
  if (opts.outline === true) addOutline(m, typeof opts.outline === 'object' ? opts.outline : { threshold: 40 });
  return m;
}

export function addSphere(parent, r, mat, x = 0, y = 0, z = 0, opts = {}) {
  const geo = new THREE.SphereGeometry(r, opts.seg || 18, opts.seg2 || 12);
  const m = new THREE.Mesh(geo, resolveMat(mat));
  m.position.set(x, y, z);
  if (opts.scale) {
    if (Array.isArray(opts.scale)) m.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    else m.scale.setScalar(opts.scale);
  }
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  parent.add(m);
  if (opts.outline === true) addOutline(m, typeof opts.outline === 'object' ? opts.outline : { threshold: 45 });
  return m;
}

// 平面：默认竖立朝 +Z；opts.flat=true 则平躺朝上
export function addPlane(parent, w, h, mat, x = 0, y = 0, z = 0, opts = {}) {
  const geo = new THREE.PlaneGeometry(w, h, opts.segW || 1, opts.segH || 1);
  const m = new THREE.Mesh(geo, resolveMat(mat));
  m.position.set(x, y, z);
  if (opts.flat) m.rotation.x = -Math.PI / 2;
  if (opts.rx) m.rotation.x += opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  if (opts.renderOrder !== undefined) m.renderOrder = opts.renderOrder;
  parent.add(m);
  return m;
}

export function addCylBetween(parent, a, b, r, mat, opts = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(opts.rTop !== undefined ? opts.rTop : r, r, len, opts.seg || 10, 1, !!opts.open);
  const m = new THREE.Mesh(geo, resolveMat(mat));
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(m);
  if (opts.outline === true) addOutline(m, typeof opts.outline === 'object' ? opts.outline : { threshold: 40 });
  return m;
}

// 悬链线管：用于电线、车架弯管
export function addTube(parent, pts, r, mat, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, opts.seg || 24, r, opts.radial || 5, false);
  const m = new THREE.Mesh(geo, resolveMat(mat));
  parent.add(m);
  return m;
}

// 悬垂电线：a、b 为端点，sag 下垂量
export function addWire(parent, a, b, sag, r, mat, opts = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const pts = [];
  const n = opts.n || 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = new THREE.Vector3().lerpVectors(A, B, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    pts.push(p);
  }
  return addTube(parent, pts.map((p) => [p.x, p.y, p.z]), r, mat, { seg: opts.seg || 30, radial: 4 });
}

// ---------- 画布贴图 ----------
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.aniso || 8;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (opts.clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export function roundRect(g, x, y, w, h, r) {
  const rr = typeof r === 'number' ? Math.min(r, w / 2, h / 2) : r;
  g.beginPath();
  if (typeof rr === 'number') {
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }
}

export function drawText(g, str, x, y, o = {}) {
  const size = o.size || 48;
  const weight = o.weight || 700;
  const font = o.font || JP;
  g.save();
  g.font = `${o.italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
  g.textAlign = o.align || 'center';
  g.textBaseline = o.baseline || 'middle';
  try { g.letterSpacing = `${o.spacing || 0}px`; } catch (e) { /* ignore */ }
  if (o.stroke) {
    g.lineJoin = 'round';
    g.lineWidth = o.strokeWidth || 8;
    g.strokeStyle = o.stroke;
    g.strokeText(str, x, y);
  }
  if (o.shadow) {
    g.shadowColor = o.shadow;
    g.shadowBlur = o.shadowBlur || 10;
    g.shadowOffsetY = o.shadowY || 0;
  }
  g.fillStyle = o.color || '#fff';
  g.fillText(str, x, y);
  g.restore();
}

// ---------- 发光 / 光斑 / 阴影 ----------
let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  _glowTex = canvasTex(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.82)');
    grad.addColorStop(0.42, 'rgba(255,255,255,0.36)');
    grad.addColorStop(0.72, 'rgba(255,255,255,0.1)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { clamp: true });
  return _glowTex;
}

const glowMatCache = new Map();
export function addGlow(parent, x, y, z, size, color, opacity = 0.7, opts = {}) {
  const key = `${color}|${opacity}|${opts.depthTest === false ? 0 : 1}`;
  let mat = glowMatCache.get(key);
  if (!mat) {
    mat = new THREE.SpriteMaterial({
      map: glowTexture(), color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
      depthTest: opts.depthTest !== false, toneMapped: false,
    });
    glowMatCache.set(key, mat);
  }
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size * (opts.aspect || 1), 1);
  s.renderOrder = opts.renderOrder !== undefined ? opts.renderOrder : 6;
  parent.add(s);
  return s;
}

// 地面光斑（加色）
export function addLightPool(parent, x, y, z, w, d, color, opacity = 0.5, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const m = addPlane(parent, w, d, mat, x, y, z, { flat: true, ry: opts.ry || 0, rx: opts.rx || 0 });
  m.renderOrder = opts.renderOrder !== undefined ? opts.renderOrder : 3;
  if (opts.scaleX) m.scale.x = opts.scaleX;
  return m;
}

let _blobTex = null;
export function blobShadowTexture() {
  if (_blobTex) return _blobTex;
  _blobTex = canvasTex(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.5)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { clamp: true });
  return _blobTex;
}
export function addBlobShadow(parent, x, y, z, w, d, opacity = 0.45, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({
    map: blobShadowTexture(), transparent: true, opacity, depthWrite: false,
    color: opts.color !== undefined ? opts.color : 0x05070d, toneMapped: false,
  });
  const m = addPlane(parent, w, d, mat, x, y, z, { flat: true, ry: opts.ry || 0 });
  m.renderOrder = 2;
  return m;
}

// 小工具：给一组对象统一设置渲染顺序
export function setRenderOrder(obj, order) {
  obj.traverse((o) => { o.renderOrder = order; });
}

export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material.dispose) o.material.dispose();
  });
}
