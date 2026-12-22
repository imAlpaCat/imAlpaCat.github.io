// 液态玻璃的纯数学计算：凸透镜边缘位移场与鼠标弹性吸引。不碰 DOM，可直接单元测试。

/** 玻璃折射率 1.5，边缘剖面是苹果常用的超椭圆：x 为离边缘的距离（0 边缘，1 平坦区），返回归一化偏移 0..1。 */
export function refraction(x: number): number {
  if (x >= 1) return 0;
  const u = 1 - Math.max(x, 0.02);
  const height = (1 - u ** 4) ** 0.25;
  const incidence = Math.atan(u ** 3 / (1 - u ** 4) ** 0.75);
  const bend = Math.tan(incidence - Math.asin(Math.sin(incidence) / 1.5));
  return Math.min(1, (bend * (0.75 + height)) / 1.05);
}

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
  const f = refraction(Math.max(0, (r - l) / bezel));
  return [(vx / l) * f, (vy / l) * f];
}

/** 将归一化位移 [-1, 1] 编码到 SVG feDisplacementMap 像素通道（128 = 零偏移）。 */
export const encodeDisplacement = (dx: number, dy: number): [number, number] => [128 + dx * 127, 128 + dy * 127];

export type Ink = 'light' | 'dark';

/** 字底下要压暗（白字）或提亮（黑字）多少才看得清。lo / hi 是字附近偏暗、偏亮处的亮度（0..1）。 */
export const inkCost = (lo: number, hi: number): Record<Ink, number> => ({
  light: Math.max(0, 1 - 0.42 / Math.max(hi, 0.01)),
  dark: lo < 0.58 ? (0.58 - lo) / (1 - lo) : 0,
});

/** 一块玻璃上的字统一用白或黑，选总代价小的；换色要明显更划算，滚动时才不会来回闪。 */
export function pickInk(costs: Record<Ink, number>[], current: Ink | null): Ink {
  const mean = (k: Ink) => costs.reduce((t, c) => t + c[k], 0) / costs.length;
  const bias = current === 'dark' ? -0.1 : 0.1;
  return mean('light') - bias <= mean('dark') ? 'light' : 'dark';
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
