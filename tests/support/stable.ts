import type { Page } from '@playwright/test';

/**
 * 让页面可以稳定截图：
 * - 时间由 Playwright 的假时钟接管（Date、performance.now、requestAnimationFrame 都走它），动画停在固定时刻；
 * - Math.random 换成固定种子的伪随机，随机插画、云朵、星星每次都一样；
 * - 等字体和插画加载完再推进时间，画布按同样的帧序列画出来。
 * 页面脚本不需要为测试留任何后门。
 */
export const FIXED_TIME = new Date('2026-12-13T08:00:00Z');

export async function openStable(page: Page, path = './', opts: { theme?: 'light' | 'dark' } = {}) {
  await page.addInitScript((theme) => {
    let s = 20261213;
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    try {
      if (theme) localStorage.setItem('theme', theme);
    } catch {}
  }, opts.theme);
  await page.clock.install({ time: FIXED_TIME });
  await page.goto(path);
  // 字体是按需下载的：浏览器排版时才发现要用某个字重、某片中文字符，fonts.ready 可能在那之前就完成了。
  // 这里把页面上实际用到的字重和文字全部显式加载一遍，截图时不会偶尔拍到后备字体。
  await page.evaluate(async () => {
    const text = document.body.textContent ?? '';
    const weights = [200, 300, 400, 500, 600, 700];
    const loadAll = () =>
      Promise.all(
        weights.flatMap((w) => [
          document.fonts.load(`${w} 16px "Geist Variable"`, text),
          document.fonts.load(`${w} 16px "Noto Sans SC Variable"`, text),
        ]),
      );
    // 两个测试进程同时向本地预览服务器要几十个字体分片时，偶尔有一片返回 NetworkError（单独跑复现不出来）。
    // 只对这一步重试，最多三次；三次都失败就让测试失败，不掩盖真正的字体问题。
    for (let attempt = 1; ; attempt++) {
      try {
        await loadAll();
        break;
      } catch (e) {
        if (attempt >= 3) throw e;
      }
    }
    await document.fonts.ready;
  });
  await page.waitForLoadState('networkidle');
  // 随机插画：等它真正解码出来
  await page
    .waitForFunction(
      () => {
        if (!document.querySelector('#portrait')) return true; // 子页面没有插画
        const im = document.querySelector<HTMLImageElement>('#portrait img');
        return !!im && im.complete && im.naturalWidth > 0;
      },
      null,
      { timeout: 15_000 },
    )
    .catch(() => {});
  await settle(page, 3000);
}

/** 推进假时钟，让动画按固定帧序列走到某个时刻。 */
export async function settle(page: Page, ms: number) {
  await page.clock.runFor(ms);
}

/** 瞬间滚到某个位置（页面默认是平滑滚动），再推进时间让滚动相关的效果走完。 */
export async function scrollToY(page: Page, y: number | string) {
  await page.evaluate((target) => {
    document.documentElement.style.scrollBehavior = 'auto';
    const top =
      typeof target === 'number'
        ? target
        : (document.querySelector(target)?.getBoundingClientRect().top ?? 0) + scrollY;
    window.scrollTo(0, top);
    document.documentElement.style.scrollBehavior = '';
  }, y);
  await settle(page, 2000);
}
