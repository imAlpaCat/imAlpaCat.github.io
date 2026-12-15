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
 * 90px 以内开始被吸向鼠标（最多 3px），并沿对应方向拉长最多 5%；减少动态效果时关闭弹性变形。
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
  const uy = -dy / l;
  return {
    angleDeg,
    ex: pull ? ux * pull * 3 : 0,
    ey: pull ? uy * pull * 3 : 0,
    sx: 1 + Math.abs(ux) * pull * 0.05,
    sy: 1 + Math.abs(uy) * pull * 0.05,
  };
}
