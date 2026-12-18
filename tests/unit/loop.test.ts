import { afterEach, describe, expect, it, vi } from 'vitest';
import { follow, loop } from '../../src/motion/loop';

describe('follow：平滑系数按帧间隔换算', () => {
  it('60 帧/秒时正好等于给定的系数', () => {
    expect(follow(0.3, 1 / 60)).toBeCloseTo(0.3, 10);
  });

  it('不随刷新率变：120 Hz 走两帧 = 60 Hz 走一帧', () => {
    const step = (x: number, k: number) => x + (1 - x) * k;
    const at120 = step(step(0, follow(0.2, 1 / 120)), follow(0.2, 1 / 120));
    expect(at120).toBeCloseTo(step(0, follow(0.2, 1 / 60)), 10);
  });
});

describe('loop：按需运行的绘制循环', () => {
  // 一个最小的浏览器环境：手动推进的 requestAnimationFrame
  const setup = () => {
    let queue: FrameRequestCallback[] = [];
    let now = 1000;
    const listeners: Record<string, () => void> = {};
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => queue.push(cb));
    vi.stubGlobal('performance', { now: () => now });
    vi.stubGlobal('document', { hidden: false, addEventListener: (t: string, f: () => void) => (listeners[t] = f) });
    const frame = (ms = 16) => {
      now += ms;
      const q = queue;
      queue = [];
      for (const cb of q) cb(now);
      return q.length;
    };
    return { frame, listeners, pending: () => queue.length };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('frame 返回 false 就停；wake 重复调用只排一帧', () => {
    const env = setup();
    let left = 3;
    const wake = loop(() => --left > 0);
    wake();
    wake();
    expect(env.pending()).toBe(1);
    while (env.frame()) {}
    expect(left).toBe(0);
  });

  it('dt 从唤醒那一刻算起，并且有上限', () => {
    const env = setup();
    const dts: number[] = [];
    const wake = loop(
      (_, dt) => {
        dts.push(dt);
        return false;
      },
      { maxDt: 0.05 },
    );
    wake();
    env.frame(16);
    expect(dts[0]).toBeCloseTo(0.016, 6);
    wake();
    env.frame(500); // 掉帧或切回标签页：一步最多走 0.05 秒
    expect(dts[1]).toBe(0.05);
  });

  it('支持 fps 节流：120 Hz 屏幕上按 30 fps 跳过多余帧', () => {
    const env = setup();
    let draws = 0;
    const wake = loop(
      () => {
        draws++;
        return true;
      },
      { fps: 30 },
    );
    wake();
    // 唤醒后的第一帧立即画
    env.frame(8);
    expect(draws).toBe(1);
    // 接下来 3 帧（8ms * 3 = 24ms < 33.3ms）应跳过
    env.frame(8);
    env.frame(8);
    env.frame(8);
    expect(draws).toBe(1);
    // 再过 10ms（累计 34ms >= 33.3ms）触发下一次绘制
    env.frame(10);
    expect(draws).toBe(2);
  });

  it('交互开始在下一帧解除节流，结束后恢复原来的帧率', () => {
    const env = setup();
    let active = false;
    const draw = vi.fn(() => true);
    loop(draw, { fps: 30, fullRate: () => active })();
    env.frame(8);
    env.frame(8);
    expect(draw).toHaveBeenCalledTimes(1);
    active = true;
    for (let i = 0; i < 12; i++) env.frame(8);
    expect(draw).toHaveBeenCalledTimes(13);
    active = false;
    env.frame(16);
    expect(draw).toHaveBeenCalledTimes(13);
    env.frame(18);
    expect(draw).toHaveBeenCalledTimes(14);
  });

  it('在 144 Hz 屏幕上静置时不会因取整逐渐偏离 30 fps', () => {
    const env = setup();
    const draw = vi.fn(() => true);
    loop(draw, { fps: 30 })();
    for (let i = 0; i < 1440; i++) env.frame(1000 / 144);
    expect(draw).toHaveBeenCalledTimes(300);
  });

  it('页面在后台时不排下一帧，回到前台自动唤醒', () => {
    const env = setup();
    let n = 0;
    const wake = loop(() => {
      n++;
      return true;
    });
    wake();
    (document as { hidden: boolean }).hidden = true;
    env.frame();
    expect(env.pending()).toBe(0);
    (document as { hidden: boolean }).hidden = false;
    env.listeners.visibilitychange();
    env.frame();
    expect(n).toBe(2);
  });
});
