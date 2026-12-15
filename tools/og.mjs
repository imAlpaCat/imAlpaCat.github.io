// 生成分享卡片图（1200×630）：中文 public/og.png 与英文 public/og-en.png（按 site.locales 启用的语言生成）。
// 用法：npm run og。改了名字或一句话介绍（src/content/profile.yaml、src/content/en/profile.yaml）后重新生成并提交。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { parse } from 'yaml';
import config from '../astro.config.mjs';
import { wave } from '../src/motion/field.ts';
import { site as siteConfig } from '../src/site.config.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const host = new URL(config.site).host;
const base = config.base.replace(/\/$/, '');
const W = 1200;
const H = 630;

// 点阵：和首页背景一样的海浪，左边（文字底下）淡、右边浓
const dots = [];
const G = 14;
for (let y = G / 2; y < H; y += G) {
  for (let x = G / 2; x < W; x += G) {
    const h = (wave(x * 1.4, y * 1.4, 12) + 1) / 2;
    const side = Math.min(1, Math.max(0, (x - 520) / 520)) ** 1.4;
    const a = side * (0.15 + 0.75 * h * h);
    if (a > 0.02) dots.push([x, y, 0.7 + 1.5 * h, a]);
  }
}

const css = (pkg) => pathToFileURL(path.join(root, 'node_modules', pkg, 'index.css')).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const targets = siteConfig.locales.map((lang) => ({
  lang,
  profilePath: path.join(root, lang === 'en' ? 'src/content/en/profile.yaml' : 'src/content/profile.yaml'),
  outPath: path.join(root, 'public', siteConfig.i18n[lang].ogImage),
  footerUrl: lang === siteConfig.defaultLocale ? `${host}${base}` : `${host}${base}/${lang}/`,
}));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  for (const t of targets) {
    if (!fs.existsSync(t.profilePath)) continue;
    const me = parse(fs.readFileSync(t.profilePath, 'utf8'));
    const html = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="${css('@fontsource-variable/geist')}">
<link rel="stylesheet" href="${css('@fontsource-variable/noto-sans-sc')}">
<style>
  html, body { margin: 0; width: ${W}px; height: ${H}px; background: #fff; color: #18191b;
    font-family: "Geist Variable", "Noto Sans SC Variable", sans-serif; -webkit-font-smoothing: antialiased; }
  canvas { position: absolute; inset: 0; }
  main { position: absolute; left: 96px; top: 0; bottom: 0; width: 960px; display: flex; flex-direction: column; justify-content: center; }
  h1 { margin: 0; font-weight: 400; font-size: 96px; line-height: 1.1; letter-spacing: -0.03em; }
  h1 small { margin-left: 20px; font-size: 30px; letter-spacing: 0; color: #6b6e75; }
  p { margin: 28px 0 0; font-size: 30px; line-height: 1.6; color: #55585f; }
  footer { position: absolute; left: 96px; bottom: 64px; font-size: 22px; color: #6b6e75; }
</style>
<canvas width="${W}" height="${H}"></canvas>
<main><h1>${esc(me.name)}${me.nameLatin ? `<small>${esc(me.nameLatin)}</small>` : ''}</h1><p>${esc(me.role)}</p></main>
<footer>${esc(t.footerUrl)}</footer>`;

    const file = path.join(tmp, `card-${t.lang}.html`);
    fs.writeFileSync(file, html);
    await page.goto(pathToFileURL(file).href);
    await page.evaluate(
      async (text) => {
        await Promise.all(
          [200, 400, 500].flatMap((w) => [
            document.fonts.load(`${w} 30px "Geist Variable"`, text),
            document.fonts.load(`${w} 30px "Noto Sans SC Variable"`, text),
          ]),
        );
        await document.fonts.ready;
      },
      `${me.name}${me.nameLatin || ''}${me.role}${t.footerUrl}`,
    );
    await page.evaluate((list) => {
      const g = document.querySelector('canvas').getContext('2d');
      for (const [x, y, r, a] of list) {
        g.fillStyle = `rgba(79, 111, 146, ${a})`;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }, dots);
    await page.screenshot({ path: t.outPath });
    console.log(`已生成 ${path.relative(root, t.outPath)}`);
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
