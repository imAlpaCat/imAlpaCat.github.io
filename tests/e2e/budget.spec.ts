import { expect, type Page, test } from '@playwright/test';
import { projectsInOrder, publishedPosts } from '../support/content';

// 性能预算：打开一个页面要下载多少东西。超了就失败，逼着先想清楚值不值得。
// 口径：浏览器收到的未压缩大小（本地预览服务器不压缩；线上 GitHub Pages 会 gzip，HTML、脚本、样式、JSON 实际传输小得多）。
// 定在 2026-12-14 实测值之上留两三成余量：正常加内容不会碰线，引入一个大依赖才会。
// 大头是中文字体（按字符分片，一页要用到几十片），见 PLAN.md 第 4 阶段的说明。
const BUDGET_KB = {
  document: 30, // 实测：首页 12
  script: 50, // 35
  stylesheet: 160, // 126，大部分是字体分片的 @font-face 声明
  font: 1200, // 首页 908，文章页 946
  fetch: 260, // 图池清单 pool.json，215
};
/** 单张配图的上限；随机挑图，所以按张算，不按页面总量算 */
const IMAGE_KB = 600;

async function weigh(page: Page, path: string) {
  const sizes: Record<string, number> = {};
  const images: [string, number][] = [];
  page.on('response', async (res) => {
    const type = res.request().resourceType();
    const kb = (await res.body().catch(() => Buffer.alloc(0))).length / 1024;
    if (type === 'image') images.push([res.url(), kb]);
    else sizes[type] = (sizes[type] ?? 0) + kb;
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  return { sizes, images };
}

const pages = [
  ['首页', './'],
  ['文章页', `writing/${publishedPosts()[0].id}/`],
  ['项目页', `projects/${projectsInOrder()[0].id}/`],
] as const;

for (const [name, path] of pages) {
  test(`${name}不超出下载预算`, async ({ page }) => {
    const { sizes, images } = await weigh(page, path);
    for (const [type, kb] of Object.entries(sizes)) {
      const limit = BUDGET_KB[type as keyof typeof BUDGET_KB];
      expect(limit, `没有给 ${type} 类请求定预算`).toBeDefined();
      expect(Math.round(kb), `${type}（KB）`).toBeLessThanOrEqual(limit);
    }
    for (const [url, kb] of images) expect(Math.round(kb), url).toBeLessThanOrEqual(IMAGE_KB);
  });
}
