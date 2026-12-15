import { describe, expect, it } from 'vitest';
import { computeSnapTarget, isSnapSize, leaveEaseFactor } from '../../src/motion/pointer-math';

describe('自适应指针几何与脱离连续性', () => {
  it('只吸附小按钮/链接，整行卡片不吸附', () => {
    expect(isSnapSize({ left: 0, top: 0, width: 64, height: 32 })).toBe(true);
    expect(isSnapSize({ left: 0, top: 0, width: 420, height: 240 })).toBe(false);
    expect(isSnapSize({ left: 0, top: 0, width: 120, height: 80 })).toBe(false);
  });

  it('吸附框略大于按钮并朝鼠标做 12% 轻微偏移', () => {
    const rc = { left: 100, top: 50, width: 40, height: 24 };
    const snap = computeSnapTarget(rc, 130, 62, 8);
    expect(snap.tw).toBe(52); // 40 + 6*2
    expect(snap.th).toBe(32); // 24 + 4*2
    expect(snap.tx).toBeCloseTo(120 + (130 - 120) * 0.12, 6);
    expect(snap.ty).toBeCloseTo(62, 6);
    expect(snap.tr).toBeLessThanOrEqual(snap.th / 2);
  });

  it('离开按钮后插值系数在 140ms 内单调连续涨到 1（不跳变）', () => {
    const f0 = leaveEaseFactor(0.3, 0);
    const f70 = leaveEaseFactor(0.3, 70);
    const f140 = leaveEaseFactor(0.3, 140);
    expect(f0).toBeCloseTo(0.3, 6);
    expect(f70).toBeCloseTo(0.65, 6);
    expect(f140).toBe(1);
    expect(leaveEaseFactor(0.3, 300)).toBe(1);
  });
});
