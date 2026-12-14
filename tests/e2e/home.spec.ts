import { expect, test } from '@playwright/test';
import { projectsInOrder, publishedPosts, yamlList } from '../support/content';

const news = yamlList<{ text: string }>('news');
const projects = projectsInOrder();
const posts = publishedPosts();

// 首页的交互行为。截图测试管“长得对不对”，这里管“用起来对不对”。

test('打开页面没有脚本报错，配图和内容都在', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./');
  await expect(page.locator('#portrait img')).toBeVisible();
  // 每张图至少链回 Wallhaven；有原作出处的再多一个链接
  await expect(page.locator('#credit a').first()).toHaveText('Wallhaven');
  await expect(page.locator('#news-list li')).toHaveCount(news.length);
  await expect(page.locator('#proj .banner').first()).toHaveCSS('background-image', /art\/img\/.+\.webp/);
  expect(errors).toEqual([]);
});

test('内容按顺序显示：近事按文件顺序，项目按 order，札记最新的四篇', async ({ page }) => {
  await page.goto('./');
  const plain = (html: string) => html.replace(/<[^>]+>/g, '');
  await expect(page.locator('#news-list li > span')).toHaveText(news.map((n) => plain(n.text)));
  await expect(page.locator('#proj h3 a')).toHaveText(projects.map((p) => p.title));
  await expect(page.locator('#posts b')).toHaveText(posts.slice(0, 4).map((p) => p.title));
});

test('项目卡片和札记都能点进详情页', async ({ page }) => {
  await page.goto('./');
  // 点卡片上半部的配图（不是标题文字）：整张卡片都应该能点
  await page
    .locator('#proj .proj')
    .first()
    .click({ position: { x: 40, y: 40 } });
  await expect(page).toHaveURL(new RegExp(`/projects/${projects[0].id}/$`));
  await expect(page.locator('h1')).toHaveText(projects[0].title);
  await page.goBack();
  await page.locator('#posts a').first().click();
  await expect(page).toHaveURL(new RegExp(`/writing/${posts[0].id}/$`));
  await expect(page.locator('h1')).toHaveText(posts[0].title);
});

test('深浅色开关：切换后记住，刷新还在', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  await page.locator('#theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme')).toHaveAttribute('aria-label', '切换到浅色');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('导航胶囊跟着滚动走，顶栏滚过之后浮起', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.nav a[aria-current]')).toHaveText('其人');
  await page.locator('#projects').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.nav a[aria-current]')).toHaveText('所作');
  await expect(page.locator('html')).toHaveClass(/lifted/);
});

test('液态玻璃：Chromium 上给每块看得见的玻璃生成一个位移滤镜', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium', '只在 Chromium 上跑');
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/\blg\b/);
  // 窄屏上左上角的标志收起来了，没有它的滤镜
  const ids = isMobile ? ['nav', 'theme'] : ['nav', 'mono', 'theme'];
  for (const id of ids) await expect(page.locator(`filter#lg-${id}`)).toHaveCount(1);
  await expect(page.locator('.nav')).toHaveCSS('--lgf', 'url(#lg-nav)');
});

test('液态玻璃：Firefox 上通过 -moz-element 实时折射，顶部休眠、滚动对齐', async ({ page, browserName }) => {
  test.skip(browserName !== 'firefox', '只在 Firefox 上跑');
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/\blg-ff\b/);
  for (const id of ['nav', 'mono', 'theme']) {
    await expect(page.locator(`filter#lg-${id}`)).toHaveCount(1);
    await expect(page.locator(`filter#lg-${id} feGaussianBlur`)).toHaveAttribute('edgeMode', 'duplicate');
  }
  await expect(page.locator('.nav')).toHaveCSS('--lgf', 'url(#lg-nav)');
  // 顶部未浮起时折射层休眠，避免空挂渲染观察器
  await expect(page.locator('.nav > .lg-clip')).toBeHidden();
  // 滚到项目区：折射层激活、位置对齐、凝结动画推满折射强度
  await page.locator('#projects').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('html')).toHaveClass(/\blifted\b/);
  await expect(page.locator('.nav > .lg-clip')).toBeVisible();
  const alignment = await page.evaluate(() => {
    const pr = document.getElementById('page')!.getBoundingClientRect();
    const nr = document.querySelector('.nav')!.getBoundingClientRect();
    const feed = document.querySelector<HTMLElement>('.nav .lg-feed')!;
    const fx = parseFloat(feed.style.getPropertyValue('--fx'));
    const fy = parseFloat(feed.style.getPropertyValue('--fy'));
    return { dx: Math.abs(fx - (pr.left - nr.left)), dy: Math.abs(fy - (pr.top - nr.top)) };
  });
  expect(alignment.dx).toBeLessThan(1.5);
  expect(alignment.dy).toBeLessThan(1.5);
  await expect
    .poll(() =>
      page
        .locator('filter#lg-nav feDisplacementMap')
        .first()
        .evaluate((el) => Number(el.getAttribute('scale'))),
    )
    .toBeGreaterThan(35);
  // 滚回顶部后自动重新休眠
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('.nav > .lg-clip')).toBeHidden({ timeout: 3000 });
});

test.describe('自定义指针（鼠标）', () => {
  test.skip(({ isMobile }) => isMobile, '触屏不显示');

  test('跟着鼠标走，点击时不跑偏', async ({ page }) => {
    await page.goto('./');
    await page.mouse.move(1000, 600);
    const ptr = page.locator('.ptr');
    await expect(ptr).toHaveClass(/\bon\b/);
    const center = () =>
      ptr.evaluate((el) => {
        const b = el.getBoundingClientRect();
        return [Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)];
      });
    await expect.poll(center).toEqual([1000, 600]);
    await page.mouse.down();
    await expect(ptr).toHaveClass(/\bdown\b/);
    // 按下时圆点缩小，但中心不动（之前的 bug：scale 把位置一起缩向左上角）
    await expect.poll(center).toEqual([1000, 600]);
    await page.mouse.up();
  });

  test('移到小按钮上会吸附成按钮的形状', async ({ page }) => {
    await page.goto('./');
    const link = page.locator('.nav a').nth(1);
    const b = (await link.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
    await expect(page.locator('.ptr')).toHaveClass(/\bsnap\b/);
    await expect
      .poll(() => page.locator('.ptr').evaluate((el) => el.getBoundingClientRect().width))
      .toBeGreaterThan(b.width);
  });
});

test('页尾小恐龙：选中后按空格开跑，分数出现', async ({ page }) => {
  await page.goto('./');
  const runner = page.locator('#runner');
  await runner.scrollIntoViewIfNeeded();
  await runner.focus();
  await page.keyboard.press('Space');
  // 跑起来以后右上角有分数：画布右上角那块会有点
  await expect
    .poll(
      () =>
        runner.evaluate((cv: HTMLCanvasElement) => {
          const g = cv.getContext('2d')!;
          const k = cv.width / cv.getBoundingClientRect().width;
          const d = g.getImageData(cv.width - 70 * k, 8 * k, 64 * k, 16 * k).data;
          let n = 0;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
          return n;
        }),
      { timeout: 5000 },
    )
    .toBeGreaterThan(20);
});

test('开了“减少动态效果”：正常显示，画面静止不动', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('./');
  await expect(page.locator('#portrait img')).toBeVisible();
  await page.clock.runFor(2000);
  // 背景海浪、左上角标志、右上角开关：隔一秒前后各取一次画面，应该完全一样
  const frames = () =>
    page.evaluate(() =>
      ['#waves', '#mark', '#sunmoon'].map((s) => document.querySelector<HTMLCanvasElement>(s)!.toDataURL()),
    );
  const before = await frames();
  await page.mouse.move(300, 300);
  await page.clock.runFor(1000);
  expect(await frames()).toEqual(before);
  expect(errors).toEqual([]);
});

test('手机宽度下没有横向滚动条', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
