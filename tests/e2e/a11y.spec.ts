import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { projectsInOrder, publishedPosts } from '../support/content';

// 无障碍检查：用 axe 扫中英文各类页面（WCAG 2.1 A/AA + best-practice 地标/结构规则），浅色和深色各一遍。

const pages = [
  ['首页（中）', './'],
  ['首页（英）', 'en/'],
  ['札记目录（中）', 'writing/'],
  ['札记目录（英）', 'en/writing/'],
  ...publishedPosts()
    .slice(0, 1)
    .map((post) => ['文章', `writing/${post.id}/`] as const),
  ['项目', `projects/${projectsInOrder()[0].id}/`],
  ['404', '404.html'],
] as const;

const runAxe = async (page: import('@playwright/test').Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze();
  return violations.map((v) => `${v.id}（${v.help}）：${v.nodes.map((n) => n.target.join(' ')).join('、')}`);
};

for (const theme of ['light', 'dark'] as const) {
  for (const [name, path] of pages) {
    test(`${name}（${theme}）没有 WCAG A/AA 与最佳实践问题`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await runAxe(page)).toEqual([]);
    });
  }

  test(`首页滚动浮起液态玻璃顶栏后（${theme}）无障碍与对比度正常`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#projects').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await expect(page.locator('html')).toHaveClass(/lifted/);
    expect(await runAxe(page)).toEqual([]);
  });
}
