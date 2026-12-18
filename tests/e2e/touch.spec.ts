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

test('触屏关闭页面快照时，明暗有过渡帧，双语切换保留原文档并渐变', async ({ page, hasTouch }) => {
  test.skip(!hasTouch || site.locales.length < 2, '只测双语站的触屏设备');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
  });
  await page.goto('./');
  const original = await page.locator('#portrait').elementHandle();
  const samples = await page.evaluateHandle(() => {
    const colors = new Set<string>();
    const fades = new Set<string>();
    let frame = 0;
    function sample() {
      colors.add(getComputedStyle(document.body).backgroundColor);
      const opacity = Number(getComputedStyle(document.querySelector('.hero > div')!).opacity);
      if (opacity > 0 && opacity < 1) fades.add(document.documentElement.lang);
      frame = requestAnimationFrame(sample);
    }
    sample();
    return { colors, fades, stop: () => cancelAnimationFrame(frame) };
  });

  await page.locator('#theme').tap();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).not.toHaveClass(/theme-fade/);
  expect(await samples.evaluate(({ colors }) => colors.size)).toBeGreaterThan(2);

  await page.locator('[data-lang-switch]').tap();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.hero > div')).toHaveCSS('opacity', '1');
  expect(await original!.evaluate((el) => el === document.getElementById('portrait'))).toBe(true);
  expect(
    await samples.evaluate(({ fades, stop }) => {
      stop();
      return [...fades];
    }),
  ).toEqual(['zh-CN', 'en']);
  await expect(page.locator('.contact a[aria-label="RSS"]')).toHaveAttribute('href', /\/en\/rss.xml$/);
  await expect(page.locator('#theme')).toHaveAttribute('aria-label', site.i18n.en.ui.switchToLightLabel);
  await expect(page.locator('#portrait img').first()).toHaveAttribute('alt', site.i18n.en.ui.portraitAlt);
});
