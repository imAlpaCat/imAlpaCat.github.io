import { describe, expect, it } from 'vitest';
import { canvasScale, dominantHue, hsl, MAX_CANVAS_PIXELS, wave } from '../../src/motion/field';

/** 一张 n 个像素的图，像素颜色依次取自 colors（循环） */
const image = (colors: [number, number, number][], n = 24 * 32) =>
  Uint8ClampedArray.from({ length: n * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : colors[Math.floor(i / 4) % colors.length][i % 4],
  );
const deg = (rad: number) => (rad * 180) / Math.PI;

describe('海浪高度 wave', () => {
  it('始终在 -1..1 之间', () => {
    for (let i = 0; i < 2000; i++) {
      const h = wave(Math.random() * 4000, Math.random() * 3000, Math.random() * 600);
      expect(Math.abs(h)).toBeLessThanOrEqual(1);
    }
  });

  it('随时间连续变化：相隔一帧的高度差很小（不会闪）', () => {
    for (let t = 0; t < 60; t += 0.7)
      expect(Math.abs(wave(500, 300, t + 1 / 60) - wave(500, 300, t))).toBeLessThan(0.05);
  });
});

describe('插画主色 dominantHue', () => {
  it('纯红的图：色相是 0°', () => {
    expect(deg(dominantHue(image([[220, 30, 30]]))!)).toBeCloseTo(0, 0);
  });

  it('红多蓝少：取红，而不是平均成紫色', () => {
    const h = deg(
      dominantHue(
        image([
          [220, 30, 30],
          [220, 30, 30],
          [30, 30, 220],
        ]),
      )!,
    );
    expect(Math.min(h, 360 - h)).toBeLessThan(10);
  });

  it('灰度图、太暗或太亮的图：没有主色', () => {
    expect(dominantHue(image([[128, 128, 128]]))).toBeNull();
    expect(dominantHue(image([[40, 10, 10]]))).toBeNull();
    expect(dominantHue(image([[255, 250, 250]]))).toBeNull();
  });

  it('鲜艳的像素太少（只有几个）：没有主色', () => {
    const px = image([[128, 128, 128]]);
    px.set([220, 30, 30, 255], 0);
    expect(dominantHue(px)).toBeNull();
  });
});

describe('hsl', () => {
  it('三原色', () => {
    const near = (a: number[], b: number[]) => {
      for (const [i, v] of a.entries()) expect(v).toBeCloseTo(b[i], 5);
    };
    near(hsl(0, 1, 0.5), [255, 0, 0]);
    near(hsl((2 * Math.PI) / 3, 1, 0.5), [0, 255, 0]);
    near(hsl((4 * Math.PI) / 3, 1, 0.5), [0, 0, 255]);
  });
});

describe('canvasScale', () => {
  it('普通屏幕按屏幕倍率画，不超过给定上限', () => {
    expect(canvasScale(1440, 900, 1, 2)).toBe(1);
    expect(canvasScale(1440, 900, 2, 2)).toBe(2);
    expect(canvasScale(390, 844, 3, 2)).toBe(2);
    expect(canvasScale(390, 844, 3, 1.5)).toBe(1.5);
  });

  it('4K、5K 屏的画布总像素不超过上限', () => {
    for (const [w, h, dpr] of [
      [1920, 1080, 2],
      [2560, 1440, 2],
      [3840, 2160, 1],
    ]) {
      const k = canvasScale(w, h, dpr, 2);
      expect(w * h * k * k).toBeLessThanOrEqual(MAX_CANVAS_PIXELS + 1);
    }
  });
});
