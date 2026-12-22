import { expect, test } from '@playwright/test';
import { site } from '../../src/site.config';
import { publishedPosts } from '../support/content';

test('触屏横竖屏：点按主题、导航和语言开关，切换文章后仍可操作', async ({ page, hasTouch }) => {
  test.skip(!hasTouch || site.locales.length < 2, '仅在双语站的触屏设备上运行');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const root = page.locator('html');
  const theme = page.locator('#theme');
  const language = page.locator('[data-lang-switch]');
  const portrait = page.locator('#portrait img').first();
  const image = await portrait.getAttribute('src');
  await theme.tap();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).not.toHaveClass(/theme-reveal/);
  await language.tap();
  await expect(root).toHaveAttribute('lang', 'en');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(portrait).toHaveAttribute('src', image!);

  const projects = page.locator('.nav [data-id="projects"]');
  await projects.tap();
  await expect(projects).toHaveAttribute('aria-current');
  await language.tap();
  await expect(page).toHaveURL(/\/#projects$/);
  await expect(root).toHaveAttribute('lang', 'zh-CN');
  await expect(projects).toHaveAttribute('aria-current');
  await expect(portrait).toHaveAttribute('src', image!);

  if (publishedPosts().length) {
    await page.locator('#posts a').first().tap();
    await expect(page.locator('.doc-body')).toBeVisible();
    await language.tap();
    await expect(root).toHaveAttribute('lang', 'en');
    await language.tap();
    await expect(root).toHaveAttribute('lang', 'zh-CN');
  }
  await theme.tap();
  await expect(root).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});

test('触屏导航提前停止后仍能定位到目标区块', async ({ page, hasTouch }) => {
  test.skip(!hasTouch);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const projects = page.locator('.nav [data-id="projects"]');
  // 保留原生锚点导航，再模拟浏览器停在目标上方的情况。
  const interrupted = page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.addEventListener(
          'hashchange',
          () => {
            scrollBy({ top: -160, behavior: 'instant' });
            resolve();
          },
          { once: true },
        );
      }),
  );
  await projects.tap();
  await expect(page).toHaveURL(/#projects$/);
  await interrupted;
  await expect
    .poll(() =>
      page
        .locator('#projects')
        .evaluate((el) =>
          Math.abs(
            el.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
          ),
        ),
    )
    .toBeLessThan(2);
  await expect(projects).toHaveAttribute('aria-current');
});

test('触屏关闭页面快照时，明暗有过渡帧，双语切换保留原文档并渐变', async ({ page, hasTouch }) => {
  test.skip(!hasTouch || site.locales.length < 2, '只测双语站的触屏设备');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
  });
  await page.goto('./');
  const original = await page.locator('#portrait').elementHandle();
  const theme = page.locator('#theme');
  // CI 忙时，WebKit 的两次绘制可能跨过整段过渡。点按触发样式更新后，
  // 在同一事件中读取真实 CSS 过渡的三个中间色，再还原时间让它正常播放。
  const colors = await theme.evaluateHandle((button) => {
    const read = () => getComputedStyle(document.body).backgroundColor;
    const values = [read()];
    button.addEventListener(
      'click',
      () => {
        const fade = document.body
          .getAnimations()
          .find((a) => a instanceof CSSTransition && a.transitionProperty === 'background-color');
        if (!fade?.effect) return;
        const time = fade.currentTime;
        const duration = Number(fade.effect.getTiming().duration);
        for (const fraction of [0.25, 0.5, 0.75]) {
          fade.currentTime = duration * fraction;
          values.push(read());
        }
        fade.currentTime = time ?? 0;
      },
      { once: true },
    );
    return values;
  });
  await theme.tap();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).not.toHaveClass(/theme-fade/);
  // 清理定时器和浏览器的渲染时钟不同步，等实际底色到达暗色终点。
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 16, 18)');
  const palette = await colors.evaluate((values) => [...values, getComputedStyle(document.body).backgroundColor]);
  expect(new Set(palette).size, `主题过渡颜色：${palette.join(' → ')}`).toBe(5);

  const samples = await page.evaluateHandle(() => {
    // 译文替换会移除旧节点。在两次原生动画创建时分别读取透明度，避免漏掉短暂的淡出。
    const fades: { lang: string; start: number; end: number }[] = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.matches('.hero > div') && animation.effect) {
        const time = animation.currentTime;
        const duration = Number(animation.effect.getTiming().duration);
        const read = (fraction: number) => {
          animation.currentTime = duration * fraction;
          return Number(getComputedStyle(this).opacity);
        };
        fades.push({ lang: document.documentElement.lang, start: read(0.25), end: read(0.75) });
        animation.currentTime = time ?? 0;
      }
      return animation;
    };
    return fades;
  });
  await page.locator('[data-lang-switch]').tap();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.hero > div')).toHaveCSS('opacity', '1');
  expect(await original!.evaluate((el) => el === document.getElementById('portrait'))).toBe(true);
  const fades = await samples.jsonValue();
  expect(fades.map((fade) => fade.lang)).toEqual(['zh-CN', 'en']);
  expect(fades[0].start).toBeGreaterThan(fades[0].end);
  expect(fades[1].start).toBeLessThan(fades[1].end);
  await expect(page.locator('.contact a[aria-label="RSS"]')).toHaveAttribute('href', /\/en\/rss.xml$/);
  await expect(page.locator('#theme')).toHaveAttribute('aria-label', site.i18n.en.ui.switchToLightLabel);
  await expect(page.locator('#portrait img').first()).toHaveAttribute('alt', site.i18n.en.ui.portraitAlt);
});

test('触屏上小按钮的可点高度有 44px，外观尺寸不变', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, '仅在触屏设备上运行');
  // 关掉入场动画，否则头像还没完全展开时按钮会被裁掉一截
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.locator('#shuffle')).toBeVisible();
  const small = await page.evaluate(() => {
    const out: string[] = [];
    // 玻璃滑块盖在当前栏目上，点它等于点这个栏目
    const hit = (x: number, y: number) => {
      const top = document.elementFromPoint(x, y);
      return top?.closest('.bead') ? document.querySelector('.nav a[aria-current]') : top?.closest('a, button');
    };
    for (const el of document.querySelectorAll('.nav a, .controls > :is(a, button), #shuffle, .ic, .mail')) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      let hits = 0;
      for (let y = Math.floor(r.top) - 24; y < r.bottom + 24; y++) if (hit(x, y + 0.5) === el) hits++;
      // 位置可能落在半个像素上，允许差 1px
      if (hits < 43) out.push(`${el.getAttribute('aria-label') ?? el.textContent}: ${hits}px`);
    }
    return out;
  });
  expect(small).toEqual([]);
});

test('手指从选中滑块上竖滑，页面照常滚动', async ({ page, hasTouch, browserName }) => {
  test.skip(!hasTouch || browserName !== 'chromium' || !site.features.glass, '需要能发送真实触摸事件的浏览器');
  await page.goto('./');
  await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
  await expect(page.locator('html')).toHaveClass(/lifted/);
  const box = (await page.locator('.bead').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await send('touchStart', [{ x, y }]);
  for (let i = 1; i <= 10; i++) await send('touchMove', [{ x, y: y + i * 20 }]);
  await send('touchEnd', []);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(400);
});

test('导航放不下要横滑时，选中项露在外面，滑块跟着一起走', async ({ page, hasTouch }) => {
  test.skip(!hasTouch || !site.features.glass, '仅在触屏设备上运行');
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.addStyleTag({ content: '.nav a { font-size: 24px !important; }' });
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  const gap = () =>
    page.evaluate(() => {
      const link = document.querySelector('.nav a[aria-current]')!.getBoundingClientRect();
      const bead = document.querySelector('.bead')!.getBoundingClientRect();
      return Math.abs(link.left + link.width / 2 - bead.left - bead.width / 2);
    });
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  const last = page.locator('.nav a[data-id="awards"]');
  await expect(last).toHaveAttribute('aria-current', '');
  await expect(last).toBeInViewport({ ratio: 0.9 });
  await expect.poll(gap).toBeLessThan(2);
  await page.locator('.nav').evaluate((el) => el.scrollTo({ left: 20, behavior: 'instant' }));
  await expect.poll(gap).toBeLessThan(2);
});
