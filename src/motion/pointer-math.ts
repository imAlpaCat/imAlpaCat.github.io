// 自适应指针的纯几何与过渡计算：不碰 DOM，可直接单元测试。

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 判断一个可交互元素是否适合吸附（整行或大卡片不吸附，交给它自身的悬停样式）。 */
export const isSnapSize = (rc: RectLike) => rc.width <= 240 && rc.height <= 64;

/** 计算指针吸附到目标矩形时的中心位置、包裹尺寸与圆角（带 12% 轻微磁吸跟随）。 */
export function computeSnapTarget(rc: RectLike, mouseX: number, mouseY: number, baseRadius: number) {
  const px = rc.width < 48 ? 6 : 8;
  const py = rc.height < 28 ? 4 : 2;
  const tw = rc.width + px * 2;
  const th = rc.height + py * 2;
  const tr = Math.min(th / 2, (baseRadius || 4) + px / 2);
  const cx = rc.left + rc.width / 2;
  const cy = rc.top + rc.height / 2;
  return {
    tx: cx + (mouseX - cx) * 0.12,
    ty: cy + (mouseY - cy) * 0.12,
    tw,
    th,
    tr,
  };
}

/**
 * 刚离开按钮后的位置插值系数：在 durationMs（默认 140ms）内从 baseK 平滑涨到 1，
 * 保证脱离按钮时连续过渡回鼠标中心，不会在最后突然“跳”一下。
 */
export function leaveEaseFactor(baseK: number, sinceLeftMs: number, durationMs = 140) {
  if (sinceLeftMs <= 0) return baseK;
  return Math.min(1, baseK + ((1 - baseK) * sinceLeftMs) / durationMs);
}
