import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { site } from '../../src/site.config';
import { projectsInOrder, publishedPosts, yamlList } from '../support/content';

const zh = site.i18n.zh;
const news = yamlList<{ text: string }>('news');
const projects = projectsInOrder();
const posts = publishedPosts();

// 首页的交互行为、中英双语切换与跨引擎验证。

/** 收起页面内容，在左侧铺一张指定宽度的画（SVG 内容），用来量玻璃和字的反应。 */
async function layArt(page: Page, width: string, art: string) {
  await page.addStyleTag({
    content: `#page > :not(#probe-art) { visibility: hidden !important; }
      #probe-art { position: absolute; z-index: 9; left: 0; top: 0; width: ${width}; max-width: none; height: 3000px; object-fit: cover; object-position: 0 0; }`,
  });
  await page.evaluate((body) => {
    const img = new Image();
    img.id = 'probe-art';
    img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="3000">${body}</svg>`)}`;
    const host = document.querySelector<HTMLElement>('#page')!;
    host.style.cssText = 'position: relative; width: 100vw; max-width: none; margin: 0; padding-inline: 0';
    host.prepend(img);
    return img.decode();
  }, art);
}

test('打开页面没有脚本报错，主地标、配图和内容都在', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./');
  await expect(page.locator('main#main')).toHaveCount(1);
  await expect(page.locator('#portrait img')).toBeVisible();
  if (site.portrait.mode === 'pool') {
    await expect(page.locator('#credit a').first()).toBeVisible();
    const banner = page.locator('#proj .banner img.banner-img').first();
    await expect(banner).toBeAttached();
    await banner.scrollIntoViewIfNeeded();
    await expect.poll(() => banner.evaluate((im: HTMLImageElement) => im.complete && im.naturalWidth > 0)).toBe(true);
    await expect(banner).toBeVisible();
  }
  await expect(page.locator('#news-list li')).toHaveCount(news.length);
  expect(errors).toEqual([]);
});

test('指定了首图时，图和署名直接写在 HTML 里，换图和切换语言照常', async ({ page, request, isMobile }) => {
  const { firstId } = site.portrait;
  test.skip(site.portrait.mode !== 'pool' || !firstId, '没有指定首图');
  const html = await (await request.get('./')).text();
  expect(html).toContain(`art/img/${firstId}.webp`);
  await page.goto('./');
  const portrait = page.locator('#portrait');
  await expect(portrait).toHaveAttribute('data-art', firstId);
  await expect(portrait.locator('img')).toHaveCount(1);
  await expect(portrait.locator('.ph')).toHaveCount(0);
  await expect(page.locator('#credit a').first()).toHaveAttribute('href', new RegExp(firstId));
  if (site.locales.length > 1) {
    await page.locator('[data-lang-switch]').click();
    await expect(page.locator('#credit')).toContainText(site.i18n.en.ui.creditPrefix.trim());
  }
  if (!isMobile) await portrait.hover();
  await page.locator('#shuffle').click();
  await expect(portrait).not.toHaveAttribute('data-art', firstId);
});

test('随机横幅左下角有署名，切换语言后跟着变，点署名不会进项目页', async ({ page }) => {
  test.skip(site.portrait.mode !== 'pool' || !(await page.goto('./')));
  const banner = page.locator('#proj .banner[data-random]').first();
  test.skip(!(await page.locator('#proj .banner[data-random]').count()), '项目都有自己的配图');
  const credit = banner.locator('.credit');
  await expect(credit).toHaveCount(1);
  await banner.scrollIntoViewIfNeeded();
  await page.locator('#proj .proj').first().hover();
  await expect(credit).toHaveCSS('opacity', '1');
  await expect(credit).toContainText(site.i18n.zh.ui.creditPrefix);
  const onTop = await credit
    .locator('a')
    .first()
    .evaluate((a) => {
      const r = a.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === a;
    });
  expect(onTop).toBe(true);
  if (site.locales.length > 1) {
    await page.locator('[data-lang-switch]').click();
    await expect(credit).toContainText(site.i18n.en.ui.creditPrefix.trim());
  }
});

test('内容按顺序显示：近事按文件顺序，项目按 order，札记按最新数量', async ({ page }) => {
  await page.goto('./');
  const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\[([^\]]+)\]\([\w-]+\)/g, '$1');
  await expect(page.locator('#news-list li > span')).toHaveText(news.map((n) => plain(n.text)));
  await expect(page.locator('#proj h3 a')).toHaveText(projects.map((p) => p.title));
  await expect(page.locator('#posts b')).toHaveText(
    posts.slice(0, zh.sections.writing.latestCount).map((p) => p.title),
  );
});

test('项目卡片和札记都能点进详情页', async ({ page }) => {
  await page.goto('./');
  await page
    .locator('#proj .proj')
    .first()
    .click({ position: { x: 40, y: 40 } });
  await expect(page).toHaveURL(new RegExp(`/projects/${projects[0].id}/$`));
  await expect(page.locator('h1')).toHaveText(projects[0].title);
  await page.goBack();
  if (!posts.length) {
    await expect(page.locator('#writing, .nav [data-id="writing"]')).toHaveCount(0);
    return;
  }
  await page.locator('#posts a').first().click();
  await expect(page).toHaveURL(new RegExp(`/writing/${posts[0].id}/$`));
  await expect(page.locator('h1')).toHaveText(posts[0].title);
});

for (const path of ['./', 'en/']) {
  test(`${path} 头像下方的 RSS 入口指向当前语言的订阅源`, async ({ page }) => {
    await page.goto(path);
    const rss = page.locator('.contact').getByRole('link', { name: 'RSS' });
    await expect(rss.locator('svg')).toBeVisible();
    await expect(rss).toHaveAttribute('href', new URL('rss.xml', page.url()).pathname);
  });

  test(`${path} 个人信息和项目的图标均从站内加载`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('#about .brand img')).toHaveCount(5);
    await expect(page.locator('#jobs img.logo')).toHaveCount(2);
    await expect(page.locator('#award-list .brand-xiaomi img')).toBeVisible();
    const icons = page.locator('img[src*="/logos/"]');
    await expect
      .poll(() =>
        icons.evaluateAll((imgs) =>
          imgs.every(
            (img) =>
              img instanceof HTMLImageElement && img.naturalWidth > 0 && new URL(img.src).origin === location.origin,
          ),
        ),
      )
      .toBe(true);
  });
}

test('中英双语切换：顶栏按钮互跳并保留首页当前阅读区块', async ({ page }) => {
  test.skip(site.locales.length < 2, '单语言模式下跳过');
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  const portrait = page.locator('#portrait img').first();
  const banner = page.locator('#proj .banner img').first();
  const portraitSrc = await portrait.getAttribute('src');
  const bannerSrc = await banner.getAttribute('src');
  // 保留段落内的偏移，不能仅对齐浏览器默认的锚点位置。
  const projectsTop = () => page.locator('#projects').evaluate((el) => el.getBoundingClientRect().top);
  await page.evaluate((top) => window.scrollBy({ top: top - 125, behavior: 'instant' }), await projectsTop());
  await expect(page.locator('.nav a[aria-current]')).toHaveAttribute('data-id', 'projects');
  await page.locator('[data-lang-switch]').click();
  await expect(page).toHaveURL(/\/en\/#projects$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#proj-h')).toContainText(site.i18n.en.sections.projects.title);
  await expect(page.locator('.nav a[aria-current]')).toHaveAttribute('data-id', 'projects');
  await expect.poll(async () => Math.abs((await projectsTop()) - 125)).toBeLessThan(2);
  await expect(portrait).toHaveAttribute('src', portraitSrc!);
  await expect(banner).toHaveAttribute('src', bannerSrc!);
  await expect(page.locator('#portrait')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.name .zh span').first()).toHaveCSS('animation-name', 'none');
  // 再切回中文
  await page.locator('[data-lang-switch]').click();
  await expect(page).toHaveURL(/\/#projects$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
});

test('连续切换明暗时保留最后一次选择，减少动态效果时立即切换', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const theme = page.locator('#theme');
  const root = page.locator('html');
  await theme.click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await theme.click();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).not.toHaveClass(/theme-reveal/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await theme.click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).not.toHaveClass(/theme-reveal/);
  expect(errors).toEqual([]);
});

test('深浅色开关：切换后记住，刷新还在', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  await page.locator('#theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme')).toHaveAttribute('aria-label', zh.ui.switchToLightLabel);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('导航胶囊跟着滚动走，顶栏滚过之后浮起', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.nav a[aria-current]')).toHaveAttribute('data-id', zh.nav[0].id);
  await page.locator('#projects').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.nav a[aria-current]')).toHaveAttribute('data-id', 'projects');
  await expect(page.locator('html')).toHaveClass(/lifted/);
});

test('顶栏悬停和按下时，导航与两个开关保持同高、反馈一致', async ({ page }) => {
  await page.goto('./');
  // 字色会随底下的画面变，收起图片，让三个按钮在同样的底色上比较
  await page.addStyleTag({ content: '#page img { display: none !important; }' });
  await page.evaluate(() => window.scrollTo({ top: 180, behavior: 'instant' }));
  await expect(page.locator('html')).toHaveClass(/lifted/);
  // 原地松开鼠标，避免把链接拖出顶栏。这里仅阻止链接跳转，跳转行为有独立测试。
  await page.locator('.top').evaluate((bar) => bar.addEventListener('click', (event) => event.preventDefault()));
  const controls = [page.locator('.nav a').nth(2), page.locator('.lang-btn'), page.locator('#theme')];
  const fills = async (target: (typeof controls)[number]) =>
    target.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(el).backgroundColor;
    });
  const states = [];
  for (const target of controls) {
    const box = (await target.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const hover = await fills(target);
    expect(await target.boundingBox()).toEqual(box);
    await page.mouse.down();
    const pressed = await fills(target);
    expect(await target.boundingBox()).toEqual(box);
    expect(pressed).not.toBe(hover);
    states.push({ hover, pressed });
    await page.mouse.up();
  }
  expect(states[1]).toEqual(states[0]);
  expect(states[2]).toEqual(states[0]);
});

test('液态玻璃：Chromium 上给三块看得见的玻璃生成位移滤镜', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || !site.features.glass, '只在 Chromium 开启液态玻璃时跑');
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/\blg\b/);
  const ids = isMobile ? ['nav', 'controls'] : ['nav', 'mono', 'controls'];
  for (const id of [...ids, 'bead']) await expect(page.locator(`filter#lg-${id}`)).toHaveCount(1);
  await expect(page.locator('.nav')).toHaveCSS('--lgf', 'url(#lg-nav)');
  await expect(page.locator('.controls')).toHaveCSS('--lgf', 'url(#lg-controls)');
});

test('液态玻璃：Firefox 上通过 -moz-element 实时折射，顶部休眠、滚动对齐', async ({ page, browserName }) => {
  test.skip(browserName !== 'firefox' || !site.features.glass, '只在 Firefox 开启液态玻璃时跑');
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/\blg-ff\b/);
  for (const id of ['nav', 'mono', 'controls']) {
    await expect(page.locator(`filter#lg-${id}`)).toHaveCount(1);
    await expect(page.locator(`filter#lg-${id} feGaussianBlur[edgeMode="duplicate"]`)).toHaveCount(1);
  }
  // 选中的玻璃珠里照原位摆了一份导航文字
  await expect(page.locator('.bead .bead-label')).toHaveText(await page.locator('.nav > a').allTextContents());
  await expect(page.locator('.nav')).toHaveCSS('--lgf', 'url(#lg-nav)');
  await expect(page.locator('.nav > .lg-clip')).toBeHidden();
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
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('.nav > .lg-clip')).toBeHidden({ timeout: 3000 });
});

test('液态玻璃：底下的画面透得过来，没有被底色盖住或糊成一片', async ({ page, browserName, isMobile }) => {
  test.skip(browserName === 'webkit' || isMobile || !site.features.glass, '只看有实时折射的桌面浏览器');
  await page.goto('./');
  // 底下铺一张黑白竖条的画，量导航玻璃中线上还剩多少明暗差；光有滤镜节点不代表看得见。
  await page.addStyleTag({
    content: `.nav > a, .bead { visibility: hidden !important; }`,
  });
  await layArt(
    page,
    '100%',
    '<defs><pattern id="s" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="12" height="24"/><rect x="12" width="12" height="24" fill="#fff"/></pattern></defs><rect width="1280" height="3000" fill="url(#s)"/>',
  );
  await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
  await expect(page.locator('html')).toHaveClass(/\blifted\b/);
  const contrast = async () => {
    const { x, y, width, height } = (await page.locator('.nav').boundingBox())!;
    const clip = { x: x + 40, y: y + height / 2, width: width - 80, height: 1 };
    const { channels } = await sharp(await page.screenshot({ clip }))
      .greyscale()
      .stats();
    return channels[0].max - channels[0].min;
  };
  // 玻璃浮现完、折射长满之后再量，刚滚下来时底色还是透明的
  await expect.poll(() => page.locator('.nav').evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('1');
  await expect
    .poll(() =>
      page
        .locator('filter#lg-nav feDisplacementMap')
        .first()
        .evaluate((el) => Number(el.getAttribute('scale'))),
    )
    .toBeGreaterThan(41);
  const seen = await contrast();
  expect(seen).toBeGreaterThan(100);
});

for (const theme of ['light', 'dark'] as const) {
  // 反差最大的画面：浅色模式垫全黑，深色模式垫全白。盖住左边一截和铺满时，画上画外的字都要看得清。
  for (const cover of ['40%', '100%']) {
    test(`液态玻璃：${theme} 下底图占 ${cover} 时，每个导航字都按底下的画面换色`, async ({ page }) => {
      test.skip(!site.features.glass, '没开液态玻璃');
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('./');
      await page.addStyleTag({ content: '.nav a, .bead-label { -webkit-text-fill-color: transparent !important; }' });
      await layArt(page, cover, `<rect width="1280" height="3000" fill="${theme === 'light' ? '#000' : '#fff'}"/>`);
      await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
      await expect(page.locator('.nav')).toHaveAttribute('data-over', '');
      await expect
        .poll(() => page.locator('.nav').evaluate((el) => getComputedStyle(el, '::before').opacity))
        .toBe('1');
      const edge = (await page.locator('#probe-art').boundingBox())!.width;
      for (const link of await page.locator('.nav a').all()) {
        const box = (await link.boundingBox())!;
        if (box.x + box.width < edge)
          await expect(link).toHaveAttribute('data-ink', theme === 'light' ? 'light' : 'dark');
        else if (box.x > edge) await expect(link).not.toHaveAttribute('data-ink');
      }
      const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const worst = async () => {
        const ratios: number[] = [];
        for (const link of await page.locator('.nav a').all()) {
          const box = (await link.boundingBox())!;
          if (box.x + box.width > page.viewportSize()!.width || (box.x < edge + 12 && box.x + box.width > edge - 12))
            continue;
          const clip = { x: box.x + box.width / 2 - 8, y: box.y + box.height / 2 - 5, width: 16, height: 10 };
          const { channels } = await sharp(await page.screenshot({ clip })).stats();
          const color = await link.evaluate((el) =>
            getComputedStyle(el)
              .color.match(/[\d.]+/g)!
              .slice(0, 3)
              .map(Number),
          );
          const [a, b] = [lum(channels.slice(0, 3).map((c) => c.mean)), lum(color)];
          ratios.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
        }
        return Math.min(...ratios);
      };
      // 换色有过渡，等颜色走完
      await expect.poll(worst).toBeGreaterThan(4.5);
    });
  }
}

test('液态玻璃：画面边缘正好切过一个字时，字沿边缘分成两色', async ({ page, isMobile }) => {
  test.skip(isMobile || !site.features.glass, '用桌面宽度的导航量位置');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const link = page.locator('.nav a').nth(2);
  const text = (await link.locator('span:visible').first().boundingBox())!;
  await layArt(page, `${text.x + text.width / 2}px`, '<rect width="1280" height="3000"/>');
  await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
  await expect(link).toHaveAttribute('data-cut', /^linear-gradient\(90deg, #fff .+, var\(--page-ink\)/);
  await expect(page.locator('.nav a').nth(1)).not.toHaveAttribute('data-cut');
  await expect(page.locator('.nav a').nth(3)).not.toHaveAttribute('data-ink');
});

test('液态玻璃：图片署名滑到导航底下时隐去，离开后恢复', async ({ page }) => {
  test.skip(!site.features.glass || site.portrait.mode !== 'pool', '没开液态玻璃或没有图池署名');
  await page.goto('./');
  const credit = page.locator('.proj .credit').first();
  await credit.scrollIntoViewIfNeeded();
  await expect(credit.locator('a').first()).toBeAttached();
  await expect(credit).not.toHaveAttribute('data-behind');
  // 把署名对到玻璃的正中；桌面上它在导航左边，挪过去再量
  await credit.evaluate((el) => {
    const nav = document.querySelector('.nav')!.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (box.right < nav.left) el.style.translate = `${nav.left - box.left + 20}px 0`;
    scrollBy({ top: box.top - nav.top - 8, behavior: 'instant' });
  });
  await expect(credit).toHaveAttribute('data-behind', '');
  await expect(credit).toHaveCSS('opacity', '0');
  await page.evaluate(() => scrollBy({ top: -200, behavior: 'instant' }));
  await expect(credit).not.toHaveAttribute('data-behind');
});

test('选中态水滴：点导航后流到目标位置，停稳后收拢且字恢复原大小', async ({ page }) => {
  await page.goto('./');
  const target = page.locator('.nav a[data-id="projects"]');
  const pill = page.locator('.nav > i');
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.nav > i')!;
    let peak = 0;
    new MutationObserver(() => {
      peak = Math.max(peak, Number(el.style.getPropertyValue('--flow')));
      el.dataset.peak = String(peak);
    }).observe(el, { attributes: true, attributeFilter: ['style'] });
  });
  await target.click();
  await expect(target).toHaveAttribute('aria-current', '');
  const gap = async () => {
    const [a, b] = [(await target.boundingBox())!, (await pill.boundingBox())!];
    return Math.abs(a.x - b.x) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height);
  };
  await expect.poll(gap).toBeLessThan(0.6);
  if (site.features.glass) {
    const [a, b] = [(await target.boundingBox())!, (await page.locator('.bead').boundingBox())!];
    expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width)).toBeLessThan(1);
  }
  await expect.poll(() => pill.evaluate((el) => el.style.getPropertyValue('--flow'))).toBe('0.000');
  expect(Number(await pill.getAttribute('data-peak'))).toBeGreaterThan(0.2);
  expect(await page.locator('.nav a').evaluateAll((all) => all.every((a) => !(a as HTMLElement).style.scale))).toBe(
    true,
  );
});

test('玻璃滑块：按住会鼓起来，拖动松手后跳到最近的栏目', async ({ page, isMobile, browserName }) => {
  test.skip(!site.features.glass, '没开液态玻璃');
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const center = async (id: string) => {
    const b = (await page.locator(`.nav a[data-id="${id}"]`).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const bead = page.locator('.bead');
  const scale = () => bead.evaluate((el) => Number(el.style.scale));
  const [from, to] = [await center('about'), await center('projects')];
  const steps = Array.from({ length: 8 }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / 8, y: from.y }));
  if (isMobile && browserName === 'chromium') {
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await send('touchStart', [from]);
    for (const p of steps) await send('touchMove', [p]);
    await expect.poll(scale).toBeGreaterThan(1.2);
    await send('touchEnd', []);
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await expect.poll(scale).toBeGreaterThan(1.2);
    // 按住滑块不动不会误开终端（长按字标才会）
    await page.waitForTimeout(1500);
    await expect(page.getByRole('dialog')).toBeHidden();
    for (const p of steps) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
  }
  await expect(page).toHaveURL(/#projects$/);
  await expect(page.locator('.nav a[data-id="projects"]')).toHaveAttribute('aria-current', '');
  await expect.poll(scale).toBe(1);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('液态玻璃：画面只剩一截在玻璃底下时，整块按白纸处理，字不会压在两种底色上', async ({ page }) => {
  test.skip(!site.features.glass, '没开液态玻璃');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  await layArt(page, '100%', '<rect width="1280" height="3000" fill="#141018"/>');
  const nav = page.locator('.nav');
  const cloak = nav.locator('> .lg-cloak');
  const link = nav.locator('a').nth(1);
  // 画面下缘停在导航条的某个高度（0 = 上沿，1 = 下沿）
  const stop = (at: number) =>
    page.evaluate((at) => {
      const b = document.querySelector('.nav')!.getBoundingClientRect();
      const art = document.querySelector('#probe-art')!.getBoundingClientRect();
      scrollTo({ top: art.bottom + scrollY - b.top - b.height * at, behavior: 'instant' });
    }, at);
  await page.addStyleTag({ content: '#page { min-height: 5000px; }' });
  await stop(1.2);
  await expect(link).toHaveAttribute('data-ink', 'light');
  await expect(cloak).toHaveCSS('opacity', '0');
  for (const at of [0.65, 0.35]) {
    await stop(at);
    await expect(link).not.toHaveAttribute('data-ink');
    await expect(cloak).toHaveCSS('opacity', '1');
  }
});

test('屏幕很高时，点靠近页尾的栏目后停在该栏目，滚到底才轮到末项', async ({ page, isMobile }) => {
  test.skip(isMobile, '手机屏幕够不到这种情况');
  await page.setViewportSize({ width: 1330, height: 1300 });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const current = page.locator('.nav a[aria-current]');
  await page.locator('.nav a[data-id="writing"]').click();
  await expect(page).toHaveURL(/#writing$/);
  await page.waitForTimeout(1500);
  await expect(current).toHaveAttribute('data-id', 'writing');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(current).toHaveAttribute('data-id', 'about');
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect(current).toHaveAttribute('data-id', 'awards');
});

test('玻璃滑块：Firefox 的长按链接预览不打断拖动', async ({ page, browserName, baseURL }) => {
  test.skip(browserName !== 'firefox' || !site.features.glass, '只有 Firefox 有这个功能');
  // 预览只在 https 网址上触发，本地 http 测不出来：借一个 https 网址，内容仍取自被测站点
  const origin = 'https://site.test/';
  await page.route(`${origin}**`, async (route) =>
    route.fulfill({ response: await page.request.get(route.request().url().replace(origin, baseURL!)) }),
  );
  await page.goto(origin);
  await page.evaluate(() => document.fonts.ready);
  const from = (await page.locator('.nav a[data-id="about"]').boundingBox())!;
  const to = (await page.locator('.nav a[data-id="projects"]').boundingBox())!;
  const y = from.y + from.height / 2;
  await page.mouse.move(from.x + from.width / 2, y);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.move(to.x + to.width / 2, y, { steps: 8 });
  await page.mouse.up();
  await expect(page).toHaveURL(/#projects$/);
});

test('玻璃滑块：页顶不垫底色，滚动后才出现，单击仍能回到当前栏目', async ({ page, hasTouch }) => {
  test.skip(!site.features.glass, '没开液态玻璃');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const bead = page.locator('.bead');
  await expect.poll(() => bead.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('0');
  // Firefox 的底色画在珠子里，其他浏览器画在导航条里
  const fill = () =>
    page.evaluate(
      () => getComputedStyle(document.querySelector('.bead-fill') ?? document.querySelector('.nav i')!).backgroundColor,
    );
  await expect.poll(fill).toBe('rgba(0, 0, 0, 0)');
  await page.evaluate(() => scrollTo({ top: 60, behavior: 'instant' }));
  await expect.poll(fill).not.toBe('rgba(0, 0, 0, 0)');
  await (hasTouch ? bead.tap() : bead.click());
  await expect(page).toHaveURL(/#about$/);
});

test('液态玻璃：WebKit/Safari 干净回落到 Tier 3 纯 CSS 玻璃且无报错', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit' || !site.features.glass, '只在 WebKit 上跑');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page.locator('html')).not.toHaveClass(/\blg\b|\blg-ff\b/);
  await page.locator('#projects').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('html')).toHaveClass(/\blifted\b/);
  expect(errors).toEqual([]);
});

test.describe('自定义指针（鼠标）', () => {
  test.skip(({ isMobile }) => isMobile || !site.features.pointer, '触屏或关闭指针时不跑');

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

test('页尾小恐龙：选中后按空格开跑，分数出现且有读屏播报', async ({ page }) => {
  test.skip(!site.features.runner, '关闭小恐龙时不跑');
  await page.goto('./');
  const runner = page.locator('#runner');
  await runner.scrollIntoViewIfNeeded();
  await runner.focus();
  await page.keyboard.press('Space');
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
  await expect(page.locator('#runner-live')).not.toBeEmpty();
});

test('开了“减少动态效果”：正常显示，画面静止不动', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('./');
  await expect(page.locator('#portrait img')).toBeVisible();
  await page.clock.runFor(2000);
  const frames = () =>
    page.evaluate(() =>
      ['#waves', '#mark', '#sunmoon']
        .map((s) => document.querySelector<HTMLCanvasElement>(s))
        .filter((c): c is HTMLCanvasElement => !!c)
        .map((c) => c.toDataURL()),
    );
  const before = await frames();
  await page.mouse.move(300, 300);
  await page.clock.runFor(1000);
  expect(await frames()).toEqual(before);
  expect(errors).toEqual([]);
});

test('中文手机自述的非末行不会提前留出大片空白', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 375, 390, 412, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const gaps = await page.locator('.role, .prose p:first-child').evaluateAll((paragraphs) =>
      paragraphs.flatMap((p) => {
        const box = p.getBoundingClientRect();
        const { lineHeight, fontSize } = getComputedStyle(p);
        const range = document.createRange();
        range.selectNodeContents(p);
        // 同一行可能有多段文字、链接和图标，取最右边缘计算还能排下几个汉字。
        const ends: number[] = [];
        for (const rect of range.getClientRects()) {
          const line = Math.floor((rect.top + rect.height / 2 - box.top) / parseFloat(lineHeight));
          ends[line] = Math.max(ends[line] ?? 0, rect.right);
        }
        return ends.slice(0, -1).map((right) => (box.right - right) / parseFloat(fontSize));
      }),
    );
    expect(Math.max(0, ...gaps), `${width}px`).toBeLessThan(3);
  }
});

for (const path of ['./', 'en/']) {
  test(`${path} 不同屏宽下导航完整、短语不拆行、履迹标志与文字垂直居中`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 375, 381, 390, 441, 560, 561, 679, 680, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const layout = await page.evaluate(() => {
        const nav = document.querySelector('.nav')!.getBoundingClientRect();
        const links = Array.from(document.querySelectorAll('.nav a'), (a) => a.getBoundingClientRect());
        const clipped = links.some((r) => r.left < nav.left || r.right > nav.right);
        const broken = Array.from(document.querySelectorAll('.keep'))
          .filter((el) => el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5)
          .map((el) => el.textContent);
        const offsets = Array.from(document.querySelectorAll('#jobs > li'), (li) => {
          const logo = li.querySelector('.logo')!.getBoundingClientRect();
          const info = li.querySelector('div')!.getBoundingClientRect();
          const date = li.querySelector('.when')!.getBoundingClientRect();
          const center = (Math.min(info.top, date.top) + Math.max(info.bottom, date.bottom)) / 2;
          return Math.abs(logo.top + logo.height / 2 - center);
        });
        const heights = (selector: string) =>
          Array.from(document.querySelectorAll(selector), (el) => el.getBoundingClientRect().height).filter(Boolean);
        const shells = heights('.top > :not(.bead)');
        const buttons = heights('.top a, .top button, .nav i');
        const widths = Array.from(
          document.querySelectorAll('.lang-btn, #theme'),
          (el) => el.getBoundingClientRect().width,
        );
        const left = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().left;
        return {
          columnGap: left('#jobs > li > div') - left('#news-list > li > span'),
          overflow: document.documentElement.scrollWidth - innerWidth,
          clipped,
          broken,
          offsets,
          shells,
          buttons,
          widths,
        };
      });
      const label = `${path} ${width}px`;
      expect(layout.overflow, label).toBeLessThanOrEqual(0);
      expect(layout.clipped, label).toBe(false);
      expect(new Set(layout.shells), label).toEqual(new Set([44]));
      expect(new Set(layout.buttons), label).toEqual(new Set([36]));
      expect(layout.widths, label).toEqual([36, 36]);
      expect(layout.broken, label).toEqual([]);
      expect(Math.max(...layout.offsets), label).toBeLessThanOrEqual(1);
      // 560px 以下近事改为单栏，履迹保留标志列，不要求对齐
      if (width > 560) expect(Math.abs(layout.columnGap), label).toBeLessThanOrEqual(1);
    }
  });
}
