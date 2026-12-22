// 背景海浪和插画取色里的纯计算：不碰页面，单元测试直接测。

const TAU = Math.PI * 2;

/**
 * 海面在 (x, y) 处、第 t 秒的高度，范围 -1..1。
 * 三道波叠加：主浪斜着往右上走、被一道慢波扭弯；一道交叉浪；一道细碎的短波。
 */
export const wave = (x: number, y: number, t: number) =>
  0.55 * Math.sin(x * 0.0055 - y * 0.0032 + t * 0.55 + 1.4 * Math.sin(y * 0.0035 + x * 0.001 - t * 0.18)) +
  0.3 * Math.sin((x + y * 1.6) * 0.0042 - t * 0.8) +
  0.15 * Math.sin(x * 0.013 + y * 0.009 + t * 1.1);

/**
 * 一张小图的主色相（弧度，0..2π），没有足够鲜艳的像素就返回 null。
 * 只看饱和、不太暗也不太亮的像素，按饱和度平方加权统计 24 档色相直方图，
 * 取连同左右邻档最多的那一档，再在档内取加权平均。
 * 不直接对色相取平均：一张红蓝两色的画平均出来是发灰的紫，哪个颜色都不像。
 */
export function dominantHue(rgba: ArrayLike<number>): number | null {
  const bins = new Float32Array(24),
    hs = new Float32Array(24);
  let sw = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] / 255,
      gg = rgba[i + 1] / 255,
      b = rgba[i + 2] / 255,
      mx = Math.max(r, gg, b),
      mn = Math.min(r, gg, b),
      sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.22 || mx < 0.25 || mx > 0.97) continue;
    let h = mx === r ? (gg - b) / (mx - mn) : mx === gg ? 2 + (b - r) / (mx - mn) : 4 + (r - gg) / (mx - mn);
    h = ((h * Math.PI) / 3 + TAU) % TAU;
    const w = sat * sat,
      k = Math.floor((h / TAU) * 24) % 24;
    bins[k] += w;
    hs[k] += h * w;
    sw += w;
  }
  let best = 0;
  for (let k = 1; k < 24; k++)
    if (
      bins[k] + 0.5 * (bins[(k + 1) % 24] + bins[(k + 23) % 24]) >
      bins[best] + 0.5 * (bins[(best + 1) % 24] + bins[(best + 23) % 24])
    )
      best = k;
  return sw > 3 ? hs[best] / bins[best] : null;
}

/** 色相（弧度）、饱和度、亮度（0..1）转成 [r, g, b]（0..255）。 */
export const hsl = (h: number, S: number, L: number) => {
  const f = (n: number) => {
    const k = (n + h / (Math.PI / 6)) % 12;
    return 255 * (L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
};

/** 背景画布最多画这么多像素，约等于 1440×900 的 2 倍屏。4K、5K 屏按比例降低清晰度，否则静置时也会掉帧。 */
export const MAX_CANVAS_PIXELS = 5_200_000;

/** 背景画布每个 CSS 像素画几个实际像素：不超过屏幕倍率、给定上限和总像素上限。 */
export const canvasScale = (w: number, h: number, dpr: number, cap: number) =>
  Math.min(dpr, cap, Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, w * h)));
