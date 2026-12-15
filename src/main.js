// 雨夜便利店街角 —— 入口：渲染器 / 相机 / 轨道控制 / 灯光 / 构建与动画循环
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { L, C } from './layout.js';
import { buildGround } from './ground.js';
import { buildStore } from './store.js';
import { buildInterior } from './interior.js';
import { buildStreet } from './street.js';
import { buildFx } from './fx.js';

const canvas = document.getElementById('scene');
const fallback = document.getElementById('fallback');
const loadingEl = document.getElementById('loading');
const hintEl = document.getElementById('hint');

// 手机 / 平板：限制渲染分辨率，首屏给一个几秒后淡出的手势提示
const isMobile = (window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0)
  && Math.min(window.innerWidth, window.innerHeight) < 900;
const dprCap = () => (isMobile ? 1.5 : 2);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
} catch (err) {
  if (fallback) fallback.style.display = 'flex';
  if (loadingEl) loadingEl.classList.add('hide');
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.34;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(C.fog, 0.0125);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(10.6, 8.6, 12.6);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0.05, 1.0, 0.15);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.85;
controls.panSpeed = 0.62;
controls.screenSpacePanning = false;
controls.zoomToCursor = !isMobile;
controls.minDistance = 5.2;
controls.maxDistance = 80;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI * 0.487;
controls.enablePan = true;

// 默认机位：按窗口宽高比自适应取景（竖屏 / 小窗自动后退，避免底座被裁）
const HOME_TARGET = new THREE.Vector3(0.05, 1.0, 0.15);
const HOME_OFFSET = new THREE.Vector3(8.55, 8.4, 16.45);
const HOME_LEN = HOME_OFFSET.length();
let userMoved = false;
function fitLen() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  // 横屏 = 默认机位；竖屏按宽度取景后退，保证整个方形底座都在画面里
  return HOME_LEN * Math.max(1, Math.min(3.4, 1.52 / aspect));
}
function resetView() {
  controls.target.copy(HOME_TARGET);
  camera.position.copy(HOME_TARGET).addScaledVector(HOME_OFFSET, fitLen() / HOME_LEN);
  controls.update();
}
resetView();
controls.addEventListener('start', () => {
  userMoved = true;
  if (hintEl) hintEl.classList.remove('show');
});
// 隐藏手势：双击画面回到默认视角
canvas.addEventListener('dblclick', () => { userMoved = false; resetView(); });
// 触屏双击复位（部分手机浏览器不会给 canvas 合成 dblclick，这里手动识别两下轻触）
let tapStart = null, lastTapAt = 0, lastTapPos = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  if (tapStart) { tapStart = null; return; } // 多指（缩放 / 平移）不算轻触
  tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
});
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch' || !tapStart) return;
  const s = tapStart;
  tapStart = null;
  const now = performance.now();
  if (now - s.t > 320 || Math.hypot(e.clientX - s.x, e.clientY - s.y) > 12) { lastTapAt = 0; return; }
  if (lastTapAt && now - lastTapAt < 380 && lastTapPos && Math.hypot(e.clientX - lastTapPos.x, e.clientY - lastTapPos.y) < 40) {
    lastTapAt = 0;
    userMoved = false;
    resetView();
  } else {
    lastTapAt = now;
    lastTapPos = { x: e.clientX, y: e.clientY };
  }
});
canvas.addEventListener('pointercancel', () => { tapStart = null; });

// ---------------- 环境光 ----------------
const hemi = new THREE.HemisphereLight(0x8aa2d8, 0x1b1c2b, 1.05);
scene.add(hemi);

// 冷色主光（高处、偏右前，让体积转折清楚）
const key = new THREE.DirectionalLight(0xa9c4ff, 1.45);
key.position.set(7.5, 12, 9.5);
scene.add(key);

// 左侧冷补光，避免暗部死黑
const fill = new THREE.DirectionalLight(0x5a6fae, 0.62);
fill.position.set(-9, 6, 5);
scene.add(fill);

// 背侧一点冷光，勾出屋顶与后巷轮廓
const rim = new THREE.DirectionalLight(0x6f8dd6, 0.42);
rim.position.set(-4, 7, -10);
scene.add(rim);

const ctx = {
  THREE,
  scene,
  camera,
  renderer,
  controls,
  C,
  L,
  refs: {},
  updaters: [],
  lights: { hemi, key, fill, rim },
  root: new THREE.Group(),
  time: 0,
};
scene.add(ctx.root);

buildGround(ctx);
buildStore(ctx);
buildInterior(ctx);
buildStreet(ctx);
buildFx(ctx);

// ---------------- 交互约束：平移不飞出底座 ----------------
function clampTarget() {
  const t = controls.target;
  t.x = Math.max(-3.6, Math.min(3.6, t.x));
  t.z = Math.max(-3.6, Math.min(3.6, t.z));
  t.y = Math.max(0.25, Math.min(3.2, t.y));
}

// ---------------- 尺寸变化 ----------------
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!userMoved) resetView();
}
window.addEventListener('resize', onResize);

// ---------------- 动画循环 ----------------
const clock = new THREE.Clock();
let time = 0;
let frameCount = 0;
let perfT0 = 0, perfN = 0, qualityStage = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.06);
  if (window.__freezeTime !== undefined && window.__freezeTime !== null) {
    time = Number(window.__freezeTime) || 0;
  } else {
    time += dt;
  }
  ctx.time = time;
  for (const update of ctx.updaters) update(time, dt);
  clampTarget();
  controls.update();
  renderer.render(scene, camera);
  frameCount++;
  window.__frames = frameCount;
  if (frameCount === 3) {
    window.__sceneReady = true;
    if (loadingEl) loadingEl.classList.add('hide');
    if (isMobile && hintEl) {
      hintEl.classList.add('show');
      setTimeout(() => hintEl.classList.remove('show'), 4600);
    }
  }
  // 手机端自适应：若前几秒就明显掉帧，自动把渲染分辨率降到 1×
  if (isMobile && frameCount >= 20 && qualityStage < 2) {
    if (perfT0 === 0) perfT0 = performance.now();
    perfN++;
    const elapsed = performance.now() - perfT0;
    if (elapsed > 2400) {
      const fps = (perfN * 1000) / elapsed;
      window.__fps = Math.round(fps * 10) / 10;
      if (fps < 26 && renderer.getPixelRatio() > 1.01) {
        renderer.setPixelRatio(1);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      }
      qualityStage++;
      perfT0 = performance.now();
      perfN = 0;
    }
  }
}
frame();

// 调试/截图辅助（不属于界面）
window.__app = { scene, camera, renderer, controls, ctx, THREE };
const params = new URLSearchParams(location.search);
if (params.has('still')) window.__freezeTime = parseFloat(params.get('still')) || 0;
if (params.has('cam')) {
  const p = params.get('cam').split(',').map(Number);
  if (p.length === 3) {
    camera.position.set(p[0], p[1], p[2]);
    userMoved = true;
    controls.update();
  }
}
