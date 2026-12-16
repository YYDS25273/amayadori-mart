// v2 写实化后处理：给 v1 遗留的「一套 0.78 粗糙度」PBR 材质分配合理的
// 粗糙度 / 金属度 / 环境反射强度；并把 v1 的 additive 光晕、光斑压一档，
// 让氛围保留但不再糊成一片。在 buildStreet 之后、buildFx 之前调用。
import * as THREE from 'three';

function srgbHSL(hexStr) {
  const n = parseInt(hexStr, 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const l = (mx + mn) / 2;
  let h = 0;
  if (d > 1e-6) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const s = d < 1e-6 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

export function applyRealism(ctx) {
  const { root } = ctx;
  root.updateMatrixWorld(true);
  const stats = new Map();
  const box = new THREE.Box3();

  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const m = o.material;
    if (Array.isArray(m) || m.isInstancedMeshMaterial) return;
    if (!m.isMeshStandardMaterial) return;
    // v3：模块自带 PBR 参数（如 3D 贩卖机 / 3D 猫等）的材质标记 userData.fixed，跳过自动分配
    if (m.userData && m.userData.fixed) return;
    // 玻璃 / 半透明介质：保留自己的物理参数，只调环境反射
    if (m.isMeshPhysicalMaterial || (m.transparent && m.opacity < 0.6)) {
      m.envMapIntensity = 2.4;
      return;
    }
    let s = stats.get(m);
    if (!s) { s = { n: 0, ground: 0 }; stats.set(m, s); }
    s.n++;
    try {
      box.setFromObject(o);
      // 贴地的水平面（路面 / 人行道 / 标线 / 井盖 / 路缘…）：bbox 贴地且很薄
      if (box.max.y > 0.0 && box.max.y < 0.5 && box.min.y > -0.07 && (box.max.y - box.min.y) < 0.5) s.ground++;
    } catch (e) { /* ignore */ }
  });

  for (const [m, s] of stats) {
    let hex = 'ffffff';
    try { hex = m.color.getHexString(); } catch (e) { /* ignore */ }
    const { h, s: sat, l: lum } = srgbHSL(hex);

    // 1) 潮湿地面：低粗糙度 + 稍强环境反射（雨天被雨打湿的石材 / 沥青 / 漆面）
    if (s.ground / s.n > 0.55) {
      m.roughness = 0.27 + Math.min(0.1, sat * 0.12);
      m.metalness = 0.02;
      m.envMapIntensity = 1.3;
      continue;
    }

    const gray = sat < 0.17;
    const coolGray = sat < 0.36 && h >= 190 && h <= 285;
    const brass = h >= 36 && h <= 48 && sat > 0.38 && lum > 0.48 && lum < 0.68;

    if (((gray || coolGray) && lum >= 0.14 && lum <= 0.84)) {
      // 2) 金属：护栏 / 灯杆 / 窗框 / 金属管 / 空调外壳 / 自行车架…
      m.metalness = 0.72;
      m.roughness = 0.34;
      m.envMapIntensity = 1.35;
    } else if (brass) {
      // 3) 黄铜件：底座饰线、铭牌
      m.metalness = 0.85;
      m.roughness = 0.28;
      m.envMapIntensity = 1.45;
    } else if (lum > 0.8 && sat < 0.4) {
      // 4) 奶油 / 白墙面与浅色漆件：半光墙面
      m.roughness = 0.62;
      m.metalness = 0.0;
      m.envMapIntensity = 0.55;
    } else if (h >= 18 && h <= 44 && sat > 0.25 && lum < 0.62) {
      // 5) 木 / 纸箱：哑光
      m.roughness = 0.7;
      m.metalness = 0.0;
      m.envMapIntensity = 0.45;
    } else if (sat > 0.3 && lum < 0.76) {
      // 6) 彩色漆面 / 塑料：湿亮的半光泽
      m.roughness = 0.42;
      m.metalness = 0.04;
      m.envMapIntensity = 0.8;
    } else {
      m.roughness = 0.56;
      m.metalness = 0.0;
      m.envMapIntensity = 0.65;
    }
  }

  // 7) v2 写实：v1 的 Sprite 光晕、additive 光斑贴片 / 玻璃 sheen 全部隐藏。
  //    发光交给 bloom + 真实点光源与环境反射；雨/水/雾由 v2 的 fx 模块用真 3D 负责。
  let hidden = 0;
  root.traverse((o) => {
    if (o.isSprite) { o.visible = false; hidden++; return; }
    if (o.isMesh && o.material && !Array.isArray(o.material)) {
      const m = o.material;
      if (m.isMeshBasicMaterial && m.blending === THREE.AdditiveBlending) { o.visible = false; hidden++; }
    }
  });
  ctx.stats = ctx.stats || {};
  ctx.stats.hidden2d = hidden;
}
