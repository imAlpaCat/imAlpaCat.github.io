import { describe, expect, it } from 'vitest';
import { type MarkStateInput, resolveFace } from '../../src/motion/mark-state';

const baseState = (overrides: Partial<MarkStateInput> = {}): MarkStateInput => ({
  now: 10_000,
  calm: false,
  bootAt: 0,
  lastInput: 9_000,
  pokeT: -1e4,
  pokes: 0,
  scrollT: -1e4,
  wakeT: -1e4,
  themeT: -1e4,
  themeFace: '',
  hover: false,
  blinkAt: 20_000,
  ...overrides,
});

describe('>_< 标志表情状态机 resolveFace', () => {
  it('开场 1.6 秒内显示命令行提示符 prompt，减少动态效果时直接进入 idle', () => {
    expect(resolveFace(baseState({ now: 800, bootAt: 0 }))).toBe('prompt');
    expect(resolveFace(baseState({ now: 800, bootAt: 0, calm: true }))).toBe('idle');
  });

  it('连着戳时按 poke0 → poke1 → poke2 → poke3 递增并封顶', () => {
    expect(resolveFace(baseState({ pokeT: 9_800, pokes: 1 }))).toBe('poke0');
    expect(resolveFace(baseState({ pokeT: 9_800, pokes: 2 }))).toBe('poke1');
    expect(resolveFace(baseState({ pokeT: 9_800, pokes: 3 }))).toBe('poke2');
    expect(resolveFace(baseState({ pokeT: 9_800, pokes: 9 }))).toBe('poke3');
  });

  it('快速滚动变晕、切主题反应、悬停开心、一分钟无操作睡着', () => {
    expect(resolveFace(baseState({ scrollT: 9_500 }))).toBe('dizzy');
    expect(resolveFace(baseState({ themeT: 9_500, themeFace: 'lightsOff' }))).toBe('lightsOff');
    expect(resolveFace(baseState({ hover: true }))).toBe('happy');
    expect(resolveFace(baseState({ now: 100_000, lastInput: 10_000 }))).toBe('sleep');
    expect(resolveFace(baseState({ wakeT: 9_600 }))).toBe('wake');
  });

  it('减少动态效果时不自动眨眼', () => {
    expect(resolveFace(baseState({ now: 25_000, blinkAt: 20_000, calm: false }))).toBe('blink');
    expect(resolveFace(baseState({ now: 25_000, blinkAt: 20_000, calm: true }))).toBe('idle');
  });
});
