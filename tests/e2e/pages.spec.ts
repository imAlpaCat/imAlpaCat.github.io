import { expect, type Page, test } from '@playwright/test';
import config from '../../astro.config.mjs';
import { site } from '../../src/site.config';
import { projectsInOrder, publishedPosts } from '../support/content';

// 首页以外的页面：文章、札记目录、项目详情、404、RSS、站点地图、robots.txt 与 JSON-LD。

const posts = publishedPosts();
const projects = projectsInOrder();
const base = `${config.base!.replace(/\/$/, '')}/`;
const abs = (p = '') => new URL(base + p, config.site).href;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

test('每个子页面都能打开，没有脚本报错，动效照常运行', async ({ page }) => {
  const errors = watchErrors(page);
  const paths = ['writing/', ...posts.map((p) => `writing/${p.id}/`), ...projects.map((p) => `projects/${p.id}/`)];
  for (const path of paths) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator('h1'), path).toBeVisible();
    if (site.features.waves) {
      expect(await page.locator('#waves').evaluate((c: HTMLCanvasElement) => c.width), path).toBeGreaterThan(0);
    }
  }
  expect(errors).toEqual([]);
});

test('文章页：标题、日期、导航选中、前后篇链接与结构化数据正确', async ({ page }) => {
  test.skip(posts.length < 2, '至少要有两篇札记才有前后篇');
  const [newest, second] = posts;
  await page.goto(`writing/${second.id}/`);
  await expect(page.locator('h1')).toHaveText(second.title);
  await expect(page.locator('.doc-when')).toHaveAttribute('datetime', String(second.date));
  await expect(page.locator('.nav [aria-current]')).toHaveAttribute('data-id', 'writing');
  await expect(page.locator('.doc-pager a[rel="next"]')).toContainText(newest.title);
  if (posts[2]) await expect(page.locator('.doc-pager a[rel="prev"]')).toContainText(posts[2].title);
  await expect(page).toHaveTitle(new RegExp(`^${esc(second.title)} \\| `));
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(ld['@type']).toBe('BlogPosting');
  expect(ld.headline).toBe(second.title);
});

test('子页面的顶栏：栏目指回首页对应位置，札记指向目录', async ({ page }) => {
  await page.goto(`projects/${projects[0].id}/`);
  await expect(page.locator('.nav [aria-current]')).toHaveAttribute('data-id', 'projects');
  await expect(page.locator('.nav a[data-id="experience"]')).toHaveAttribute(
    'href',
    new RegExp(`${esc(base)}#experience$`),
  );
  await expect(page.locator('.nav a[data-id="writing"]')).toHaveAttribute('href', new RegExp(`${esc(base)}writing/$`));
  await page.locator('.nav a[data-id="experience"]').click();
  await expect(page).toHaveURL(new RegExp(`${esc(base)}#experience$`));
  await expect(page.locator('#experience')).toBeInViewport();
});

test('札记目录列出全部文章，从新到旧', async ({ page }) => {
  await page.goto('writing/');
  await expect(page.locator('.posts b')).toHaveText(posts.map((p) => p.title));
});

test('不存在的地址显示 404 页', async ({ page }) => {
  const res = await page.goto('no-such-page/');
  expect(res?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText(site.ui.notFoundTitle);
  await expect(page.locator('.nav [aria-current]')).toHaveCount(0);
});

test('RSS、站点地图与 robots.txt 完整且地址绝对正确', async ({ request }) => {
  const rss = await (await request.get('rss.xml')).text();
  for (const p of posts) expect(rss).toContain(abs(`writing/${p.id}/`));
  expect(rss.match(/<item>/g)).toHaveLength(posts.length);

  const sitemap = await (await request.get('sitemap-0.xml')).text();
  for (const p of posts) expect(sitemap).toContain(abs(`writing/${p.id}/`));
  for (const p of projects) expect(sitemap).toContain(abs(`projects/${p.id}/`));
  expect(sitemap).not.toContain(abs('404'));

  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${abs('sitemap-index.xml')}`);
});

test('分享信息：每页有自己的标题、描述和绝对地址的卡片图', async ({ page, request }) => {
  const post = posts[0];
  await page.goto(`writing/${post.id}/`);
  const meta = (p: string) => page.locator(`meta[property="${p}"]`);
  await expect(meta('og:title')).toHaveAttribute('content', post.title);
  await expect(meta('og:description')).toHaveAttribute('content', post.summary);
  await expect(meta('og:type')).toHaveAttribute('content', 'article');
  const image = await meta('og:image').getAttribute('content');
  expect(image).toBe(abs('og.png'));
  expect((await request.get('og.png')).status()).toBe(200);
});
