import { describe, expect, it, vi } from 'vitest';
import { pickReset, resetDurations, resetScene } from '../../src/motion/reset';

describe('Reset 动画', () => {
  it('按 40、30、20、9、1 分配抽样区间，包含每段的左端点', () => {
    const tally = { wind: 0, water: 0, scan: 0, meteors: 0, secret: 0 };
    for (let i = 0; i < 1000; i++) tally[pickReset(i / 1000)]++;
    expect(tally).toEqual({ wind: 400, water: 300, scan: 200, meteors: 90, secret: 10 });
    expect([0, 0.4, 0.7, 0.9, 0.99].map(pickReset)).toEqual(Object.keys(tally));
  });
  it('涟漪先推开点阵再回流，最终回到原位', () => {
    vi.stubGlobal('innerWidth', 800);
    vi.stubGlobal('innerHeight', 600);
    try {
      const { points } = resetScene('water', 0, 400, 300, false);
      const sample = (ms: number) => points!(ms, 0, 600, 300, 800, 600);
      expect(sample(0).x).toBe(600);
      expect(sample(440).x).toBeGreaterThan(600);
      expect(sample(670).x).toBeLessThan(600);
      expect(sample(resetDurations.water)).toMatchObject({ x: 600, y: 300, intensity: 0 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('斜向流光经过后保留新相位', () => {
    const { points, phase } = resetScene('scan', 0, 0, 0, false);
    expect(phase).toBeGreaterThan(0);
    expect(points!(815, 1, 100, 200, 1000, 800).phase).toBe(0);
    expect(points!(815, 1, 900, 200, 1000, 800).phase).toBe(phase);
    expect(points!(820, 1, 500, 300, 1000, 800).x).toBeGreaterThan(500);
    expect(points!(820, 1, 500, 500, 1000, 800).x).toBeLessThan(500);
    expect(points!(resetDurations.scan, 1, 0, 0, 1000, 800).phase).toBe(phase);
  });
  it('吹散的点从另一侧淡入，最终回到原位', () => {
    const { points } = resetScene('wind', 0, 230, 410, true);
    const sample = (ms: number) => points!(ms, 37, 230, 410, 390, 844);
    expect(sample(300).x).toBeLessThan(230);
    expect(sample(1000).x).toBeGreaterThan(230);
    expect(sample(resetDurations.wind).x).toBeCloseTo(230);
    expect(sample(resetDurations.wind).opacity).toBe(1);
  });
});
