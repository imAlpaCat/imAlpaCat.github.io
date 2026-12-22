import { expect, type Page, test } from '@playwright/test';
import config from '../../astro.config.mjs';
import { site } from '../../src/site.config';
import { projectsInOrder, publishedPosts } from '../support/content';

// 首页以外的页面：中英文文章、目录、项目详情、404、双语 RSS、hreflang、站点地图、robots.txt 与 JSON-LD。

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

test('中英文子页面都能打开，没有脚本报错，动效照常运行', async ({ page }) => {
  const errors = watchErrors(page);
  const paths = [
    'writing/',
    'en/',
    'en/writing/',
    ...posts.map((p) => `writing/${p.id}/`),
    ...posts.map((p) => `en/writing/${p.id}/`),
    ...projects.map((p) => `projects/${p.id}/`),
    ...projects.map((p) => `en/projects/${p.id}/`),
  ];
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

test('文章页：标题、日期、导航选中、前后篇、hreflang、结构化数据与语言直切正确', async ({ page }) => {
  test.skip(!posts.length, '暂无札记');
  const post = posts[1] ?? posts[0];
  await page.goto(`writing/${post.id}/`);
  await expect(page.locator('h1')).toHaveText(post.title);
  await expect(page.locator('.doc-when')).toHaveAttribute('datetime', String(post.date));
  await expect(page.locator('.doc-body p').first()).toBeVisible();
  await expect(page.locator('.nav [aria-current]')).toHaveAttribute('data-id', 'writing');
  if (posts.length === 1) await expect(page.locator('.doc-pager')).toHaveCount(0);
  else await expect(page.locator('.doc-pager a[rel="next"]')).toContainText(posts[0].title);
  if (posts[2]) await expect(page.locator('.doc-pager a[rel="prev"]')).toContainText(posts[2].title);
  await expect(page).toHaveTitle(`${post.title} · ~/AlpaCat`);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(ld['@type']).toBe('BlogPosting');
  expect(ld.headline).toBe(post.title);
  // hreflang 双语互链与语言直切到对应英文译文
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    'href',
    abs(`en/writing/${post.id}/`),
  );
  await page.locator('[data-lang-switch]').click();
  await expect(page).toHaveURL(new RegExp(`/en/writing/${post.id}/$`));
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.crumb').click();
  await expect(page).toHaveURL(/\/en\/writing\/$/);
  await expect(page.locator(`.posts a[href$="/writing/${post.id}/"]`)).toBeVisible();
});

test('子页面的顶栏：栏目指回对应语言首页位置，札记指向目录', async ({ page }) => {
  await page.goto(`projects/${projects[0].id}/`);
  await expect(page.locator('.nav [aria-current]')).toHaveAttribute('data-id', 'projects');
  await expect(page.locator('.nav a[data-id="experience"]')).toHaveAttribute(
    'href',
    new RegExp(`${esc(base)}#experience$`),
  );
  const writing = page.locator('.nav a[data-id="writing"]');
  if (posts.length) await expect(writing).toHaveAttribute('href', new RegExp(`${esc(base)}writing/$`));
  else await expect(writing).toHaveCount(0);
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
  await expect(page.locator('h1')).toHaveText(site.i18n.zh.ui.notFoundTitle);
  await expect(page).toHaveTitle('~/AlpaCat/404');
  await expect(page.locator('#missing-path')).toHaveText(/no-such-page/);
  await expect(page.locator('.nav [aria-current]')).toHaveCount(0);
});

test('中英文 RSS、站点地图与 robots.txt 完整且地址绝对正确', async ({ request }) => {
  const rss = await (await request.get('rss.xml')).text();
  for (const p of posts) expect(rss).toContain(abs(`writing/${p.id}/`));
  expect(rss.match(/<item>/g) ?? []).toHaveLength(posts.length);

  const rssEn = await (await request.get('en/rss.xml')).text();
  for (const p of posts) expect(rssEn).toContain(abs(`en/writing/${p.id}/`));
  expect(rssEn.match(/<item>/g) ?? []).toHaveLength(posts.length);

  const sitemap = await (await request.get('sitemap-0.xml')).text();
  for (const p of posts) {
    expect(sitemap).toContain(abs(`writing/${p.id}/`));
    expect(sitemap).toContain(abs(`en/writing/${p.id}/`));
  }
  for (const p of projects) expect(sitemap).toContain(abs(`projects/${p.id}/`));
  expect(sitemap).not.toContain(abs('404'));

  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${abs('sitemap-index.xml')}`);
});

test('中英文分享信息：每页有自己的标题、描述与对应语言的卡片图', async ({ page, request }) => {
  const entry = posts[0] ?? projects[0];
  await page.goto(`${posts.length ? 'writing' : 'projects'}/${entry.id}/`);
  const meta = (p: string) => page.locator(`meta[property="${p}"]`);
  await expect(meta('og:title')).toHaveAttribute('content', entry.title);
  await expect(meta('og:description')).toHaveAttribute('content', entry.summary);
  await expect(meta('og:type')).toHaveAttribute('content', posts.length ? 'article' : 'website');
  expect(await meta('og:image').getAttribute('content')).toBe(abs('og.png'));
  expect((await request.get('og.png')).status()).toBe(200);

  await page.goto('en/');
  expect(await meta('og:image').getAttribute('content')).toBe(abs('og-en.png'));
  expect((await request.get('og-en.png')).status()).toBe(200);
});

test('打印时只留正文，深色主题也用浅色', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(`projects/${projects[0].id}/`);
  await page.emulateMedia({ colorScheme: 'dark', media: 'print' });
  for (const selector of ['#waves', '.top', '#runner', '#totop']) await expect(page.locator(selector)).toBeHidden();
  await expect(page.locator('.doc-body')).toBeVisible();
  expect(await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
});
