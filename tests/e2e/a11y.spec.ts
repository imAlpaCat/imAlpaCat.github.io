import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { projectsInOrder, publishedPosts } from '../support/content';

// 无障碍检查：用 axe 扫每一类页面，浅色和深色各一遍（对比度在两套配色下都要够）。
// 只查 WCAG 2.1 A/AA 的规则；出了问题，报告里会写清是哪个元素、违反哪一条。

const pages = [
  ['首页', './'],
  ['札记目录', 'writing/'],
  ['文章', `writing/${publishedPosts()[0].id}/`],
  ['项目', `projects/${projectsInOrder()[0].id}/`],
  ['404', '404.html'],
] as const;

for (const theme of ['light', 'dark'] as const) {
  for (const [name, path] of pages) {
    test(`${name}（${theme}）没有 WCAG A/AA 问题`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const report = violations.map(
        (v) => `${v.id}（${v.help}）：${v.nodes.map((n) => n.target.join(' ')).join('、')}`,
      );
      expect(report).toEqual([]);
    });
  }
}
