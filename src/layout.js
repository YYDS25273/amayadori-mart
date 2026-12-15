// 雨夜便利店街角 —— 全局尺寸与配色（单位约等于米，底座 12m × 12m）
export const L = {
  half: 6,
  baseH: 0.52,
  sidewalkY: 0.12,
  roadY: 0.005,

  // 前路：z >= 3.4 ；右路：x >= 3.6
  road: { z: 3.4, x: 3.6 },

  store: {
    x0: -2.8, x1: 2.2, z0: -3.0, z1: 0.4,
    wallTop: 3.78,      // 女儿墙顶
    roofY: 3.5,
    floorY: 0.18,
    ceilY: 2.84,
    inner: { x0: -2.72, x1: 2.12, z0: -2.9, z1: 0.32 },
    wallT: 0.1,
  },

  glass: { x0: -2.62, x1: 1.04, y0: 0.55, y1: 2.42 },
  door: { x0: 1.12, x1: 1.96, y0: 0.18, y1: 2.34 },

  awning: { y: 2.54, depth: 1.05, x0: -2.82, x1: 2.2, z0: 0.4, z1: 1.45 },
  sign: { x0: -2.8, x1: 2.2, y0: 2.72, y1: 3.52, z: 0.47 },

  neighbor: { x0: -6.0, x1: -4.4, z0: -5.2, z1: -0.4, h: 4.75 },

  alley: { x0: -4.4, x1: -2.8, z0: -5.4, z1: 0.4 },
  parking: { x0: -6.0, x1: -2.9, z0: 0.4, z1: 3.4 },
  sidewalkFront: { x0: -2.9, x1: 3.6, z0: 0.4, z1: 3.4 },
  sidewalkRight: { x0: 2.2, x1: 3.6, z0: -6.0, z1: 0.4 },

  utilityPole: { x: 3.32, z: 3.16, h: 6.3 },
  farPole: { x: -5.72, z: -5.3, h: 5.6 },
};

export const C = {
  outline: 0x121522,

  night: 0x0b1220,
  fog: 0x0d1526,

  asphalt: 0x2c3448,
  asphaltDark: 0x232a3b,
  concrete: 0x4b5366,
  sidewalk: 0x6e7689,
  curb: 0x9aa2b4,
  paint: 0xe9eef8,

  wallCream: 0xece5d3,
  wallWarm: 0xf4eddc,
  teal: 0x0e6a64,
  tealDeep: 0x0a4f4c,
  tealLight: 0x2b9a8c,
  orange: 0xf08a3c,
  orangeDeep: 0xd96f25,
  awning: 0x0e625d,
  awningStripe: 0xece2c8,
  metal: 0x9aa3b2,
  metalDark: 0x555d6e,
  white: 0xf5f2e8,
  warmLight: 0xffd9a2,
  coolLight: 0xcfe2ff,
  neonPink: 0xff5fa8,
  neonCyan: 0x5fe6ff,
  red: 0xe8483f,
  green: 0x37c98b,
  yellow: 0xf5c542,
};
