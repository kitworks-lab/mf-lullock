const KEYS = [
  {
    at: 0.08,
    bgInner: [82, 53, 33], bgOuter: [22, 14, 10], tray: [38, 25, 18], groove: [20, 11, 7],
    walnut: [112, 70, 41], walnutDark: [58, 34, 20], grain: [34, 18, 10],
    clay: [176, 140, 108], clayDark: [112, 84, 63],
    filament: [255, 196, 96], filamentCore: [255, 232, 170], glow: [255, 146, 48],
    brass: [226, 182, 104], text: [244, 226, 198], lamp: [255, 170, 84], moon: [236, 222, 192],
    bridge: [255, 206, 120], lampAlpha: 0.24, shade: 0, mote: 0.34, light: 0.16,
  },
  {
    at: 0.48,
    bgInner: [56, 35, 23], bgOuter: [15, 10, 8], tray: [28, 18, 13], groove: [14, 8, 5],
    walnut: [82, 50, 30], walnutDark: [42, 25, 15], grain: [26, 14, 8],
    clay: [128, 98, 76], clayDark: [80, 58, 44],
    filament: [238, 152, 62], filamentCore: [255, 206, 138], glow: [226, 118, 38],
    brass: [188, 146, 84], text: [226, 202, 168], lamp: [236, 138, 62], moon: [220, 200, 168],
    bridge: [250, 188, 104], lampAlpha: 0.15, shade: 0.04, mote: 0.26, light: 0.12,
  },
  {
    at: 0.82,
    bgInner: [34, 26, 22], bgOuter: [11, 9, 8], tray: [20, 15, 13], groove: [9, 6, 5],
    walnut: [58, 40, 30], walnutDark: [31, 21, 16], grain: [18, 11, 8],
    clay: [92, 74, 62], clayDark: [56, 44, 37],
    filament: [226, 148, 84], filamentCore: [244, 190, 136], glow: [190, 100, 50],
    brass: [150, 118, 76], text: [204, 178, 150], lamp: [200, 112, 64], moon: [204, 184, 158],
    bridge: [240, 172, 100], lampAlpha: 0.08, shade: 0.08, mote: 0.18, light: 0.08,
  },
  {
    at: 1,
    bgInner: [16, 12, 12], bgOuter: [6, 5, 5], tray: [12, 9, 9], groove: [6, 4, 4],
    walnut: [34, 25, 21], walnutDark: [18, 13, 11], grain: [10, 7, 6],
    clay: [54, 44, 40], clayDark: [32, 26, 23],
    filament: [170, 108, 66], filamentCore: [210, 156, 112], glow: [150, 84, 46],
    brass: [104, 82, 58], text: [188, 160, 134], lamp: [150, 88, 54], moon: [196, 176, 150],
    bridge: [220, 154, 96], lampAlpha: 0.03, shade: 0.1, mote: 0.1, light: 0.05,
  },
];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

function blend(a, b, t) {
  if (Array.isArray(a)) return a.map((v, i) => v + (b[i] - v) * t);
  return a + (b - a) * t;
}

export function paletteAt(stillness) {
  const s = clamp01(stillness);
  let i = 0;
  while (i < KEYS.length - 2 && s > KEYS[i + 1].at) i++;
  const from = KEYS[i];
  const to = KEYS[i + 1];
  const t = smooth(clamp01((s - from.at) / (to.at - from.at)));
  const out = { stillness: s };
  for (const key of Object.keys(from)) {
    if (key !== 'at') out[key] = blend(from[key], to[key], t);
  }
  return out;
}

export function css(rgb, alpha = 1) {
  return `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
}

export function luma(rgb) {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

export function mixRgb(a, b, t) {
  return blend(a, b, t);
}

