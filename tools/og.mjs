// 生成分享卡片图 public/og.png（1200×630）：链接贴进聊天软件、社交网站时显示的那张预览图。
// 用法：npm run og。改了名字或一句话介绍（src/content/profile.yaml）后重新生成并提交。
//
// 卡片用测试用的 Chromium 渲染：字体和网站打包的是同一份，背景点阵用和网站同一个海浪公式（src/motion/field.ts）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { parse } from 'yaml';
import config from '../astro.config.mjs';
import { wave } from '../src/motion/field.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const me = parse(fs.readFileSync(path.join(root, 'src/content/profile.yaml'), 'utf8'));
const site = new URL(config.site).host;
const base = config.base.replace(/\/$/, '');
const W = 1200;
const H = 630;

// 点阵：和首页背景一样的海浪，左边（文字底下）淡、右边浓
const dots = [];
const G = 14;
for (let y = G / 2; y < H; y += G)
  for (let x = G / 2; x < W; x += G) {
    const h = (wave(x * 1.4, y * 1.4, 12) + 1) / 2; // 0..1
    const side = Math.min(1, Math.max(0, (x - 520) / 520)) ** 1.4;
    const a = side * (0.15 + 0.75 * h * h);
    if (a > 0.02) dots.push([x, y, 0.7 + 1.5 * h, a]);
  }

const css = (pkg) => pathToFileURL(path.join(root, 'node_modules', pkg, 'index.css')).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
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
<main><h1>${esc(me.name)}<small>${esc(me.nameLatin)}</small></h1><p>${esc(me.role)}</p></main>
<footer>${site}${base}</footer>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  // 写成临时文件再打开：直接 setContent 的页面读不了本地字体文件
  fs.writeFileSync(path.join(tmp, 'card.html'), html);
  await page.goto(pathToFileURL(path.join(tmp, 'card.html')).href);
  await page.evaluate(async (text) => {
    await Promise.all(
      [200, 400, 500].flatMap((w) => [
        document.fonts.load(`${w} 30px "Geist Variable"`, text),
        document.fonts.load(`${w} 30px "Noto Sans SC Variable"`, text),
      ]),
    );
    await document.fonts.ready;
    const missing = ['Geist Variable', 'Noto Sans SC Variable'].filter(
      (f) => ![...document.fonts].some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded'),
    );
    if (missing.length) throw new Error(`字体没有加载：${missing.join('、')}`);
  }, `${me.name}${me.nameLatin}${me.role}${site}${base}`);
  await page.evaluate((list) => {
    const g = document.querySelector('canvas').getContext('2d');
    for (const [x, y, r, a] of list) {
      g.fillStyle = `rgba(79, 111, 146, ${a})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }, dots);
  const out = path.join(root, 'public/og.png');
  await page.screenshot({ path: out });
  console.log(`已生成 ${path.relative(root, out)}`);
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
