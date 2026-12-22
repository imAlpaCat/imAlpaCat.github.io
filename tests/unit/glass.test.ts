import { describe, expect, it } from 'vitest';
import {
  bezelDisplacement,
  elasticPull,
  encodeDisplacement,
  inkCost,
  pickInk,
  refraction,
} from '../../src/motion/glass-math';

describe('液态玻璃凸透镜位移场 bezelDisplacement', () => {
  it('胶囊中心平坦区偏移为 0（中间保持清透）', () => {
    expect(bezelDisplacement(100, 22, 200, 44, 22, 14)).toEqual([0, 0]);
  });

  it('边缘像素朝圆角中心方向偏移，且越靠边缘偏移越大', () => {
    const inner = bezelDisplacement(10, 22, 200, 44, 22, 14);
    const outer = bezelDisplacement(1, 22, 200, 44, 22, 14);
    expect(inner[0]).toBeGreaterThan(0);
    expect(outer[0]).toBeGreaterThan(inner[0]);
    expect(Math.abs(outer[1])).toBeLessThan(1e-6);
  });

  it('左右边缘位移方向严格对称', () => {
    const left = bezelDisplacement(2, 22, 200, 44, 22, 14);
    const right = bezelDisplacement(198, 22, 200, 44, 22, 14);
    expect(left[0]).toBeCloseTo(-right[0], 6);
    expect(left[1]).toBeCloseTo(right[1], 6);
  });

  it('像素编码落在 0..255，零偏移编码为 128', () => {
    expect(encodeDisplacement(0, 0)).toEqual([128, 128]);
    const [r, g] = encodeDisplacement(1, -1);
    expect(r).toBe(255);
    expect(g).toBe(1);
  });
});

describe('液态玻璃的折射剖面 refraction', () => {
  it('平坦区不折射，越靠边缘折得越厉害且不超过 1', () => {
    expect(refraction(1)).toBe(0);
    const steps = [0.9, 0.6, 0.3, 0.1, 0].map(refraction);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThanOrEqual(steps[i - 1]);
    expect(steps[0]).toBeGreaterThanOrEqual(0);
    expect(steps.at(-1)).toBeLessThanOrEqual(1);
  });
});

describe('玻璃上的字选黑还是白', () => {
  it('暗画面上白字不用压暗，亮画面上黑字不用提亮', () => {
    expect(inkCost(0, 0.2).light).toBe(0);
    expect(inkCost(0.8, 1).dark).toBe(0);
    expect(inkCost(0.8, 1).light).toBeGreaterThan(0.5);
    expect(inkCost(0, 0.2).dark).toBeGreaterThan(0.5);
  });

  it('整块玻璃选总代价小的一种', () => {
    expect(pickInk([inkCost(0, 0.2), inkCost(0.1, 0.3)], null)).toBe('light');
    expect(pickInk([inkCost(0.8, 1), inkCost(0.7, 0.9)], null)).toBe('dark');
  });

  it('两种差不多时保持当前颜色，滚动时不会来回闪', () => {
    const even = [{ light: 0.3, dark: 0.3 }];
    expect(pickInk(even, 'light')).toBe('light');
    expect(pickInk(even, 'dark')).toBe('dark');
  });
});

describe('液态玻璃鼠标弹性吸引 elasticPull', () => {
  const box = { left: 100, top: 20, right: 200, bottom: 64, width: 100, height: 44 };

  it('鼠标超过 90px 时无弹性位移与拉伸', () => {
    const p = elasticPull(400, 400, box, false);
    expect(p.ex).toBe(0);
    expect(p.sx).toBe(1);
  });

  it('鼠标贴近右侧时向右轻微拉动（≤ 2px）', () => {
    const p = elasticPull(210, 42, box, false);
    expect(p.ex).toBeGreaterThan(0);
    expect(p.ex).toBeLessThanOrEqual(2);
    expect(p.sx).toBeGreaterThan(1);
  });

  it('长导航的横向拉伸也不超过 4px', () => {
    const wide = { ...box, width: 450, right: 550 };
    const p = elasticPull(550, 42, wide, false);
    expect((p.sx - 1) * wide.width).toBeCloseTo(4);
  });

  it('减少动态效果时关闭弹性变形但仍计算亮边角度', () => {
    const p = elasticPull(210, 42, box, true);
    expect(p.ex).toBe(0);
    expect(p.sx).toBe(1);
    expect(Number.isFinite(p.angleDeg)).toBe(true);
  });
});
