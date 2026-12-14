import { expect, test } from '@playwright/test';
import { openStable, scrollToY } from '../support/stable';

// 截图基准最初拍自单文件版 v1.0；迁移后的页面必须和它一致。
// 有意改样式时，用 `npx playwright test tests/visual --update-snapshots` 更新基准，并在提交里说明改了什么。

// 页面字体目前来自 Google Fonts，网络偶尔超时会拍到后备字体：截图测试失败时重来一次。
// 只对截图测试这样做，行为测试不重试；第 2 阶段字体随站打包后去掉。
test.describe.configure({ retries: 1 });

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
