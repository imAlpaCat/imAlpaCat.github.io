import { expect, test } from '@playwright/test';
import { openStable, scrollToY } from '../support/stable';

// 截图基准最初拍自单文件版 v1.0；迁移后的页面必须和它一致。
// 有意改样式时，用 `npx playwright test tests/visual --update-snapshots` 更新基准，并在提交里说明改了什么。

for (const theme of ['light', 'dark'] as const) {
  test.describe(`首页（${theme}）`, () => {
    test('首屏', async ({ page }) => {
      await openStable(page, './', { theme });
      await expect(page).toHaveScreenshot(`home-top-${theme}.png`);
    });

    test('滚到项目：玻璃顶栏浮起', async ({ page }) => {
      await openStable(page, './', { theme });
      await scrollToY(page, '#projects');
      await expect(page).toHaveScreenshot(`home-projects-${theme}.png`);
    });

    test('页尾', async ({ page }) => {
      await openStable(page, './', { theme });
      await scrollToY(page, 1e6);
      await expect(page).toHaveScreenshot(`home-footer-${theme}.png`);
    });
  });
}
