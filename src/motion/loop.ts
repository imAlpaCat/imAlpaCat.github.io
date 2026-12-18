// 所有动效共用的绘制循环。

/**
 * 按需运行的绘制循环：画面在变就每帧画，静止了就停，等 wake() 再唤醒。
 *
 * - frame(now, dt) 返回 true 表示下一帧还要画，返回 false 就停下。
 * - dt 是距上一帧绘制的秒数，上限 maxDt：切回标签页、掉帧之后不会一步跨太远。
 *   停下再唤醒时，第一帧的 dt 从唤醒那一刻算起，不会把静止的那段时间也算进去。
 * - fps（可选）限制最高绘制帧率：背景氛围动画在 120 Hz / 144 Hz 屏幕上可节流到 30 fps，省电且平滑。
 * - 页面在后台时不排下一帧；回到前台自动唤醒一次，由 frame 决定要不要继续。
 *
 * 返回 wake：重复调用没关系，已经在跑就什么都不做。
 */
export function loop(
  frame: (now: number, dt: number) => boolean,
  { maxDt = 0.05, fps = 0, fullRate }: { maxDt?: number; fps?: number; fullRate?: (now: number) => boolean } = {},
) {
  let raf = 0;
  let last = 0;
  let fresh = true;
  const minInterval = fps > 0 ? 1000 / fps : 0;
  let next = 0;

  const tick = (now: number) => {
    raf = 0;
    const elapsedMs = Math.max(0, now - last);
    const limited = minInterval > 0 && !fullRate?.(now);
    if (!fresh && limited && now < next - 0.5) {
      if (!document.hidden) raf = requestAnimationFrame(tick);
      return;
    }
    // 保留未用完的时间，避免 144 Hz 等屏幕累积舍入误差。卡顿后不补画。
    next = (fresh || !limited || now - next >= minInterval ? now : next) + minInterval;
    fresh = false;
    const dt = Math.min(maxDt, elapsedMs / 1000);
    last = now;
    if (frame(now, dt) && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    fresh = true;
    raf = requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake();
  });
  return wake;
}

/**
 * 平滑跟随的系数：原本“每帧向目标靠近 k”的写法，在 120 Hz 屏幕上会快一倍。
 * 按实际帧间隔换算成同样的快慢：在 fps 帧/秒时正好等于 k。
 */
export const follow = (k: number, dt: number, fps = 60) => 1 - (1 - k) ** (dt * fps);
