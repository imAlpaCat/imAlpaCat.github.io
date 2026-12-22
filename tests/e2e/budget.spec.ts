import { expect, type Page, test } from '@playwright/test';
import { projectsInOrder, publishedPosts } from '../support/content';

// 性能预算：打开一个页面要下载多少东西（未压缩口径；线上 gzip 后更小）。超预算直接失败，防止无意引入重型依赖。
const BUDGET_KB = {
  document: 30, // 实测首页 ~13 KB
  script: 72, // 全站动效合包实测 ~68 KB（gzip ~26 KB），含可拖动的玻璃滑块
  stylesheet: 160, // 含 @fontsource @font-face 声明约 127 KB；选 system 字体时仅 ~26 KB
  font: 1200, // 思源黑体按字符分片实测 ~0.9 MB；选 system 字体时 0 KB
  fetch: 110, // 精简后的图池清单 pool.json 约 75 KB（旧版含冗余字段达 210 KB）
};
/** 单张配图的上限；随机挑图，所以按张算，不按页面总量算 */
const IMAGE_KB = 600;

async function weigh(page: Page, path: string) {
  const sizes: Record<string, number> = {};
  const images: [string, number][] = [];
  const pending: Promise<void>[] = [];
  page.on('response', (res) => {
    const type = res.request().resourceType();
    const job = res
      .body()
      .then((buf) => {
        const kb = buf.length / 1024;
        if (type === 'image') images.push([res.url(), kb]);
        else sizes[type] = (sizes[type] ?? 0) + kb;
      })
      .catch(() => {});
    pending.push(job);
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await Promise.all(pending);
  return { sizes, images };
}

const pages = [
  ['首页（中）', './'],
  ['首页（英）', 'en/'],
  ...publishedPosts()
    .slice(0, 1)
    .map((post) => ['文章页', `writing/${post.id}/`] as const),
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
