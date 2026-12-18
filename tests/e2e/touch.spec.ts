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
