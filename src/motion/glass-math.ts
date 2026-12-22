// 液态玻璃的纯数学计算：凸透镜边缘位移场与鼠标弹性吸引。不碰 DOM，可直接单元测试。

/**
 * 计算圆角矩形内部像素 (px, py) 的归一化位移向量 [dx, dy]（范围 -1..1）。
 * 中心平坦区域返回 [0, 0]；离边缘 bezel 以内朝中心偏移，越靠边越陡（平滑三次曲线）。
 */
export function bezelDisplacement(
  px: number,
  py: number,
  w: number,
  h: number,
  r: number,
  bezel: number,
): [number, number] {
  const cx = Math.min(Math.max(px, r), w - r);
  const cy = Math.min(Math.max(py, r), h - r);
  const vx = cx - px;
  const vy = cy - py;
  const l = Math.hypot(vx, vy);
  if (l <= 0 || bezel <= 0) return [0, 0];
  const t = Math.max(0, Math.min(1, 1 - (r - l) / bezel));
  const f = t * t * (1.6 - 0.6 * t);
  return [(vx / l) * f, (vy / l) * f];
}

/** 将归一化位移 [-1, 1] 编码到 SVG feDisplacementMap 像素通道（128 = 零偏移）。 */
export const encodeDisplacement = (dx: number, dy: number): [number, number] => [128 + dx * 127, 128 + dy * 127];

/** 玻璃中间平坦区的权重：边缘折射带为 0，往里平滑升到 1。中间柔化垫字，边缘保持锐利。 */
export function flatWeight(px: number, py: number, w: number, h: number, r: number, bezel: number): number {
  const cx = Math.min(Math.max(px, r), w - r);
  const cy = Math.min(Math.max(py, r), h - r);
  const depth = r - Math.hypot(cx - px, cy - py);
  const t = Math.max(0, Math.min(1, (depth - bezel * 0.35) / (bezel * 0.75)));
  return t * t * (3 - 2 * t);
}

export type Tone = 'light' | 'dark';

/**
 * 玻璃整块该用浅色还是深色。平时跟随页面主题；底下大片画面和主题反差明显时才翻面。
 * 翻面与翻回用不同门槛，滚动经过临界亮度时不会来回闪。luma 为 0（黑）到 1（白）。
 */
export function pickTone(luma: number, theme: Tone, current: Tone): Tone {
  const flipped = current !== theme;
  if (theme === 'light') return luma < (flipped ? 0.56 : 0.44) ? 'dark' : 'light';
  return luma > (flipped ? 0.5 : 0.62) ? 'light' : 'dark';
}

/**
 * 玻璃的调光曲线：out = low + range × in^gamma，把底下的明暗压进 [low, low + range]。
 * 浅色玻璃抬高暗部，深色玻璃压低亮部，字因此总有足够反差，颜色和细节仍透得过来。
 * 浅色玻璃的 gamma 小于 1，先展开暗部的层次，暗图上才不会只剩一片灰。
 * tone 为 0（浅色玻璃）到 1（深色玻璃），中间值用于翻面时的过渡。
 */
export function toneCurve(tone: number): { low: number; range: number; gamma: number } {
  const low = 0.52 + (0.03 - 0.52) * tone;
  const high = 1 + (0.41 - 1) * tone;
  return { low, range: high - low, gamma: 0.62 + (1.15 - 0.62) * tone };
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * 鼠标位于 (lx, ly) 时，玻璃块的亮边角度和弹性吸附偏移/拉伸。
 * 仅沿水平方向吸附，保持三块玻璃上下边缘对齐。拉伸量最多 4px，避免长导航两端摆动过大。
 */
export function elasticPull(lx: number, ly: number, b: Box, reduceMotion: boolean) {
  const dx = b.left + b.width / 2 - lx;
  const dy = b.top + b.height / 2 - ly;
  const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const ox = Math.max(b.left - lx, 0, lx - b.right);
  const oy = Math.max(b.top - ly, 0, ly - b.bottom);
  const d = Math.hypot(ox, oy);
  const pull = reduceMotion ? 0 : Math.max(0, 1 - d / 90) ** 2;
  const l = Math.hypot(dx, dy) || 1;
  const ux = -dx / l;
  return {
    angleDeg,
    ex: pull ? ux * pull * 2 : 0,
    sx: 1 + Math.abs(ux) * pull * Math.min(0.05, 4 / b.width),
  };
}
