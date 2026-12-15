// 写实版天空 / 环境光照：程序化生成夜景全景 → PMREM 环境贴图
// 夜空：深蓝到地平线城市光晕 + 薄云 + 一轮被云遮住的冷月；下半球是暗地面，避免金属反射出白天。
import * as THREE from 'three';

function h2(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function pn(x, y, p, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const wx0 = ((x0 % p) + p) % p, wy0 = ((y0 % p) + p) % p;
  const wx1 = (wx0 + 1) % p, wy1 = (wy0 + 1) % p;
  const a = h2(wx0, wy0, s), b = h2(wx1, wy0, s);
  const c = h2(wx0, wy1, s), d = h2(wx1, wy1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y, p, oct, s) {
  let amp = 0.5, sum = 0, norm = 0, pp = p;
  for (let o = 0; o < oct; o++) {
    sum += amp * pn(x * pp, y * pp, pp, s + o * 17);
    norm += amp; amp *= 0.5; pp *= 2;
  }
  return sum / norm;
}

export function buildSky(renderer, scene, opts = {}) {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;

  // 月光方向（与 key 方向大致一致：右上、偏前）
  const MU = 0.615, MV = 0.235;

  for (let y = 0; y < H; y++) {
    const v = y / (H - 1); // 0 天顶 → 1 天底
    for (let x = 0; x < W; x++) {
      const u = x / W;
      // --- 天空基础渐变 ---
      const t = Math.min(1, v / 0.5); // 0 顶 → 1 地平线
      let r = 5 + 16 * Math.pow(t, 2.2);
      let gg = 9 + 24 * Math.pow(t, 2.1);
      let b = 18 + 40 * Math.pow(t, 1.9);

      // 地平线城市光晕（只在天际附近）
      const hb = Math.exp(-Math.pow((v - 0.478) / 0.055, 2));
      const az = Math.cos((u - 0.12) * Math.PI * 2);
      const warm = Math.max(0, 0.62 + 0.38 * Math.cos((u - 0.88) * Math.PI * 2));
      const cool = Math.max(0, 0.5 + 0.5 * az);
      r += hb * (30 * warm + 10 * cool);
      gg += hb * (22 * warm + 16 * cool);
      b += hb * (13 * warm + 30 * cool);

      // 云层：横向拉长的 fbm，地平线附近更厚
      const cl = fbm(u * 5.2, v * 5.6 + 0.4, 4, 4, 11);
      const cl2 = fbm(u * 11 + 3, v * 12, 5, 3, 41);
      const cloudMask = Math.pow(Math.max(0, cl - 0.44) * 2.1, 1.25) * (0.4 + 0.6 * (1 - t)) * (0.65 + 0.35 * cl2);
      r += cloudMask * 30;
      gg += cloudMask * 36;
      b += cloudMask * 48;

      // 月亮：亮斑 + 大范围柔光（被薄云遮一点）
      let du = u - MU; if (du > 0.5) du -= 1; if (du < -0.5) du += 1;
      const dv = (v - MV) * 2.0;
      const dm = Math.sqrt(du * du * 9.5 + dv * dv * 9.5);
      const moon = Math.exp(-dm * dm * 140);
      const halo = Math.exp(-dm * 5.2);
      r += halo * 20 + moon * 150;
      gg += halo * 25 + moon * 158;
      b += halo * 34 + moon * 170;

      // 天顶几颗很淡的星（会被 PMREM 糊掉，只留一点闪烁感）
      if (v < 0.36) {
        const sx = Math.floor(u * 260), sy = Math.floor(v * 150);
        const ss = h2(sx, sy, 7);
        if (ss > 0.992) {
          const sb = (ss - 0.992) / 0.008 * (1 - v / 0.36);
          r += sb * 70; gg += sb * 78; b += sb * 95;
        }
      }

      // 下半球：暗的地面反光（路灯映出的城市余光偏低）
      if (v > 0.52) {
        const k = Math.min(1, (v - 0.52) / 0.1);
        const e = 1 - k; // 1 地平线 → 0 天底
        const gr = 14 + 26 * e * e, gg2 = 16 + 26 * e * e, b2 = 20 + 34 * e * e;
        r = r * (1 - k) + gr * k;
        gg = gg * (1 - k) + gg2 * k;
        b = b * (1 - k) + b2 * k;
      }

      const i = (y * W + x) * 4;
      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, gg));
      d[i + 2] = Math.max(0, Math.min(255, b));
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();

  scene.environment = rt.texture;
  scene.environmentIntensity = opts.envIntensity !== undefined ? opts.envIntensity : 0.62;
  scene.background = rt.texture;
  scene.backgroundBlurriness = 0.32;
  scene.backgroundIntensity = opts.bgIntensity !== undefined ? opts.bgIntensity : 0.9;
  return rt;
}
