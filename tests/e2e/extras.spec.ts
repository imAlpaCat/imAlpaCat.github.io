import { expect, type Page, test } from '@playwright/test';
import { site } from '../../src/site.config';
import { projectsInOrder } from '../support/content';

async function open(page: Page) {
  await page.keyboard.press('Backquote');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#command')).toBeFocused();
}
async function command(page: Page, line: string) {
  const input = page.locator('#command');
  await input.fill(line);
  await input.press('Enter');
}

test('目录式标签页标题、作者分享信息和按需加载', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'script') scripts.push(r.url());
  });
  await page.goto('./');
  await expect(page).toHaveTitle('~/AlpaCat');
  const name = await page.locator('h1 .zh').textContent();
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', new RegExp(name!));
  expect(scripts.some((url) => /\/(shell|surprise)\./.test(url))).toBe(false);
  await page.goto('writing/');
  await expect(page).toHaveTitle('~/AlpaCat/writing');
  const id = projectsInOrder()[0].id;
  await page.goto(`projects/${id}/`);
  await expect(page).toHaveTitle(`~/AlpaCat/projects/${id}`);
  await open(page);
  await command(page, 'git log');
  await expect(page.locator('.commit').first()).toContainText('news/');
  await command(page, 'cd ~');
  await expect(page).toHaveTitle('~/AlpaCat');
});

test('终端指令、输入历史、主题、导航及切换语言后的首页', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('./');
  await open(page);
  const log = page.getByRole('log');
  await command(page, 'help');
  await expect(log).toContainText('cat README.md');
  await command(page, 'cat README.md');
  await expect(log).toContainText((await page.locator('.role').textContent())!);
  await command(page, 'git log');
  await expect(page.locator('.commit')).toHaveCount(await page.locator('#news-list li').count());
  await command(page, 'version');
  await expect(log).toContainText('UTC');
  await command(page, 'cat');
  await expect(log).toContainText('Meow.');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#command')).toHaveValue('cat');
  await command(page, 'theme dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await command(page, 'clear');
  await expect(log).toBeEmpty();
  await command(page, 'cd projects');
  await expect(page).toHaveURL(/#projects$/);
  if (site.locales.length > 1) {
    await open(page);
    await command(page, 'lang en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await open(page);
    await command(page, 'whoami');
    await expect(log).toContainText((await page.locator('.role').textContent())!);
    await command(page, 'cd ~');
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  }
});

test('终端关闭时立即释放输入焦点，下一次快捷键可重新打开', async ({ page }) => {
  await page.goto('./');
  await open(page);
  // 在同一任务中检查，避免自动重试掩盖 WebKit 延迟失焦的问题。
  const stayedFocused = await page.locator('#command').evaluate((input: HTMLInputElement) => {
    input.value = 'exit';
    input.form!.requestSubmit();
    return document.activeElement === input;
  });
  expect(stayedFocused).toBe(false);
  await expect(page.locator('dialog.shell')).toBeHidden();
  await open(page);
});

test('Reset 换画并保留状态，点阵彩蛋和终端游戏入口可用', async ({ page }) => {
  test.skip(site.portrait.mode !== 'pool' || !site.features.waves || !site.features.runner);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const portrait = page.locator('#portrait');
  await expect(portrait).toHaveAttribute('data-art');
  const art = await portrait.getAttribute('data-art');
  const reset = page.locator('.hero [data-reset]');
  await reset.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const y = await page.evaluate(() => scrollY);
  await reset.click();
  await expect(page.locator('html')).toHaveAttribute('data-surprise', 'reset');
  await expect(page.locator('link[data-face]')).toHaveAttribute('href', /^data:image\/png/);
  await expect(portrait).not.toHaveAttribute('data-art', art!);
  await expect(page.locator('html')).not.toHaveAttribute('data-surprise');
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3);
  for (const key of [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ])
    await page.keyboard.press(key);
  await expect(page.locator('html')).toHaveAttribute('data-surprise', 'cat');
  await expect(page.locator('html')).not.toHaveAttribute('data-surprise');
  await open(page);
  await command(page, 'dino');
  await expect(page.locator('#runner')).toBeFocused();
  await expect(page.locator('#runner-live')).toHaveText(site.i18n.zh.ui.runnerStart);
});

test('长按导航或字标打开终端，退出后保留正常导航', async ({ page, hasTouch, browserName }) => {
  await page.goto('./');
  const entry = page.locator('.mono a:visible, .nav a:visible').first();
  const rect = await entry.boundingBox();
  const x = rect!.x + rect!.width / 2;
  const y = rect!.y + rect!.height / 2;
  if (hasTouch && browserName === 'chromium') {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await expect(page.getByRole('dialog')).toBeVisible();
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.mouse.up();
  }
  await expect(page.locator('#command')).toBeFocused();
  await command(page, 'cat');
  await expect(page.getByRole('log')).toContainText('Meow.');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.locator('.nav [data-id=projects]').click();
  await expect(page).toHaveURL(/#projects$/);
});
