// 点阵图（小恐龙、仙人掌、翼龙、数字）的构造和碰撞判断：纯计算，单元测试直接测。

/** 点阵图：每个点的 [列, 行]，以及总宽高（格数） */
export interface Sprite {
  pts: [number, number][];
  w: number;
  h: number;
}

/** 把 '#' 和 '.' 画的字符串行转成点阵图。 */
export const bitmap = (rows: string[]): Sprite => {
  const pts: [number, number][] = [];
  rows.forEach((r, y) => {
    [...r].forEach((c, x) => {
      if (c === '#') pts.push([x, y]);
    });
  });
  return { pts, w: rows[0].length, h: rows.length };
};

/** 几张点阵图底边对齐、中间空一列，拼成一张（一丛仙人掌）。 */
export const pile = (...ss: string[][]) => {
  const h = Math.max(...ss.map((s) => s.length)),
    rows = Array.from({ length: h }, () => '');
  ss.forEach((s, k) => {
    for (let y = 0; y < h; y++) {
      const r = y - (h - s.length);
      rows[y] += (r >= 0 ? s[r] : '.'.repeat(s[0].length)) + (k < ss.length - 1 ? '.' : '');
    }
  });
  return rows;
};

/**
 * 两张点阵图是否真的碰上：先看外框有没有重叠，重叠了再逐点比，两个点的中心在横竖两个方向都相距不到 0.9 个点距才算。
 * 这样看着没碰到就不会判死。x 是左边缘，bottom 是底边，P 是点距（px）。
 */
export function spritesTouch(
  a: Sprite,
  ax: number,
  aBottom: number,
  b: Sprite,
  bx: number,
  bBottom: number,
  P: number,
) {
  if (ax + a.w * P < bx || bx + b.w * P < ax || aBottom < bBottom - b.h * P || bBottom < aBottom - a.h * P)
    return false;
  for (const [c, q] of a.pts) {
    const x = ax + (c + 0.5) * P,
      y = aBottom - (a.h - q - 0.5) * P;
    for (const [c2, q2] of b.pts) {
      if (Math.abs(bx + (c2 + 0.5) * P - x) < P * 0.9 && Math.abs(bBottom - (b.h - q2 - 0.5) * P - y) < P * 0.9)
        return true;
    }
  }
  return false;
}
