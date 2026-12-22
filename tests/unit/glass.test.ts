import { describe, expect, it } from 'vitest';
import {
  bezelDisplacement,
  elasticPull,
  encodeDisplacement,
  flatWeight,
  pickTone,
  toneCurve,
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

describe('液态玻璃的调光与翻面', () => {
  it('中间全部柔化，最外圈保持锐利', () => {
    expect(flatWeight(100, 22, 200, 44, 22, 14)).toBe(1);
    expect(flatWeight(100, 1, 200, 44, 22, 14)).toBe(0);
  });

  it('浅色页面遇到暗画面翻成深色，深色页面遇到亮画面翻成浅色', () => {
    expect(pickTone(0.2, 'light', 'light')).toBe('dark');
    expect(pickTone(0.9, 'light', 'light')).toBe('light');
    expect(pickTone(0.9, 'dark', 'dark')).toBe('light');
    expect(pickTone(0.1, 'dark', 'dark')).toBe('dark');
  });

  it('临界亮度附近保持当前状态，滚动时不会来回闪', () => {
    expect(pickTone(0.5, 'light', 'light')).toBe('light');
    expect(pickTone(0.5, 'light', 'dark')).toBe('dark');
    expect(pickTone(0.55, 'dark', 'dark')).toBe('dark');
    expect(pickTone(0.55, 'dark', 'light')).toBe('light');
  });

  it('调光曲线给两种玻璃都留出文字反差', () => {
    expect(toneCurve(0).low).toBeGreaterThan(0.5);
    expect(toneCurve(1).low + toneCurve(1).range).toBeLessThan(0.42);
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
