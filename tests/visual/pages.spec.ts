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

// 子页面：文章（首屏、表格和代码块）、札记目录、项目详情、404。
// 代码高亮和表格在深浅两种主题下各拍一张；其余页面版式和首页共用，一种主题够了。
for (const theme of ['light', 'dark'] as const) {
  test.describe(`文章页（${theme}）`, () => {
    test('标题和开头', async ({ page }) => {
      await openStable(page, 'writing/vla-under-perturbation/', { theme });
      await expect(page).toHaveScreenshot(`post-top-${theme}.png`);
    });

    test('表格和代码块', async ({ page }) => {
      await openStable(page, 'writing/vla-under-perturbation/', { theme });
      await scrollToY(page, '.doc-body h2:nth-of-type(3)');
      await expect(page).toHaveScreenshot(`post-code-${theme}.png`);
    });
  });
}

test('札记目录', async ({ page }) => {
  await openStable(page, 'writing/', { theme: 'light' });
  await expect(page).toHaveScreenshot('writing-light.png');
});

test('项目详情', async ({ page }) => {
  await openStable(page, 'projects/personal-site/', { theme: 'dark' });
  await expect(page).toHaveScreenshot('project-dark.png');
});

test('404', async ({ page }) => {
  await openStable(page, '404.html', { theme: 'light' });
  await expect(page).toHaveScreenshot('404-light.png');
});
