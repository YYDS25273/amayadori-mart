// 雨夜便利店街角 · 写实版（v2）—— 入口：渲染器 / 相机 / 轨道控制 / 灯光 / 后处理 / 构建与动画循环
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { L, C } from './layout.js';
import { buildSky } from './sky.js';
import { buildGround } from './ground.js';
import { buildStore } from './store.js';
import { buildInterior } from './interior.js';
import { buildStreet } from './street.js';
import { applyRealism } from './realism.js';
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
    antialias: false,
    alpha: false,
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
renderer.toneMappingExposure = 1.33;
renderer.setClearColor(0x060b15, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c1424, 0.0105);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 140);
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
controls.minDistance = 2.4; // v3：可以一直拉近，看清 2F 猫窗里的 3D 猫与 3D 贩卖机商品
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
  // 竖屏手机留白更少一点，让模型在窄屏里也有存在感（四角仍完整在画面内）
  return HOME_LEN * Math.max(1, Math.min(3.4, (isMobile ? 1.36 : 1.52) / aspect));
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

// ---------------- 环境光 / 主光 / 补光 ----------------
// 夜空 + 城市光晕的 PMREM 环境：给 PBR 材质提供反射与柔和补光
let skyRT = null;
try {
  skyRT = buildSky(renderer, scene, { envIntensity: 0.8, bgIntensity: 0.92 });
} catch (err) { console.warn('sky env failed', err); }

// 夜空漫射：偏冷，压低一点，让点光源/发光面更突出
const hemi = new THREE.HemisphereLight(0x8aa2d8, 0x1b1c2b, 0.8);
scene.add(hemi);

// 冷色月光主光（唯一的方向光，负责主要投影）
const key = new THREE.DirectionalLight(0xa9c4ff, 1.55);
key.position.set(7.5, 12, 9.5);
key.target.position.set(-0.3, 0.5, -0.2);
scene.add(key);
scene.add(key.target);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -10.5; key.shadow.camera.right = 10.5;
key.shadow.camera.top = 10.5; key.shadow.camera.bottom = -10.5;
key.shadow.camera.near = 2; key.shadow.camera.far = 42;
key.shadow.bias = -0.00045;
key.shadow.normalBias = 0.035;
key.shadow.radius = 2.2;

// 左侧冷补光（来自城市天光）
const fill = new THREE.DirectionalLight(0x5a6fae, 0.38);
fill.position.set(-9, 6, 5);
scene.add(fill);

// 背侧冷光，勾出屋顶与后巷轮廓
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
  isMobile,
  skyRT,
};
scene.add(ctx.root);

buildGround(ctx);
buildStore(ctx);
buildInterior(ctx);
buildStreet(ctx);
applyRealism(ctx);
buildFx(ctx);

// ---------------- 写实光照：投影 + 环境遮蔽 + 泛光 ----------------
// 让不透明实体都参与阴影；透明玻璃 / 发光面 / 贴花不投影
ctx.root.traverse((o) => {
  if (!o.isMesh && !o.isInstancedMesh) return;
  const m = o.material;
  if (!m || Array.isArray(m)) return;
  if (m.transparent === true || m.blending === THREE.AdditiveBlending || m.isShaderMaterial) return;
  if (m.isMeshBasicMaterial) return; // 灯箱面/贴纸：只受光，不投影
  const isFlat = o.geometry && o.geometry.type === 'PlaneGeometry';
  o.castShadow = !isFlat;
  o.receiveShadow = true;
});
try {
  ctx.root.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
      if (o.geometry && o.geometry.type === 'PlaneGeometry') o.receiveShadow = true;
    }
  });
} catch (e) { /* ignore */ }
// 阴影是静态场景：只渲染一次
key.shadow.autoUpdate = false;
key.shadow.needsUpdate = true;

let composer = null;
let bloomPass = null;
let gtaoPass = null;
const qp = new URLSearchParams(location.search);
// GTAO 很吃性能（约 -30% 帧率）：默认交互关闭，截图/静态模式（?still=）与 ?ao=1 时开启。
const wantAO = !isMobile && (qp.has('still') || qp.has('ao'));
const usePost = true;
try {
  const w = window.innerWidth, h = window.innerHeight;
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(Math.floor(w * pr), Math.floor(h * pr), {
    type: THREE.HalfFloatType,
    samples: isMobile ? 0 : 4,
  });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));

  if (wantAO) {
    gtaoPass = new GTAOPass(scene, camera, w, h);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.blendIntensity = 0.42;
    gtaoPass.updateGtaoMaterial({
      radius: 0.2, distanceExponent: 1.0, thickness: 1.2, scale: 1.0,
      samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false,
    });
    gtaoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 12 });
    composer.addPass(gtaoPass);
  }

  bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.5, 0.95);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
} catch (err) {
  console.warn('postprocessing unavailable, fallback to direct render', err);
  composer = null;
}

// ---------------- 交互约束：平移不飞出底座 ----------------
function clampTarget() {
  const t = controls.target;
  // 允许把观察中心移到邻楼 2F 猫窗 / 屋顶等细节上（仍然不会飞出底座太远）
  t.x = Math.max(-5.8, Math.min(5.8, t.x));
  t.z = Math.max(-5.8, Math.min(5.8, t.z));
  t.y = Math.max(0.25, Math.min(4.5, t.y));
}

// ---------------- 尺寸变化 ----------------
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (composer) {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
  if (gtaoPass) gtaoPass.setSize(w, h);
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
  if (composer) composer.render(dt);
  else renderer.render(scene, camera);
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
        if (composer) { composer.setPixelRatio(1); composer.setSize(window.innerWidth, window.innerHeight); }
      }
      qualityStage++;
      perfT0 = performance.now();
      perfN = 0;
    }
  }
}
frame();

// 调试/截图辅助（不属于界面）
window.__app = { scene, camera, renderer, controls, ctx, THREE, composer, bloomPass, gtaoPass };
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
if (params.has('target')) {
  // 可选：指定观察中心（配合 ?cam= 拍特写，例如猫窗 / 3D 贩卖机）；双击仍可复位
  const tg = params.get('target').split(',').map(Number);
  if (tg.length === 3) {
    controls.target.set(tg[0], tg[1], tg[2]);
    userMoved = true;
    controls.update();
  }
}
