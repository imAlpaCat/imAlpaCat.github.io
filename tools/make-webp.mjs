// 把 public/art/pool.json 里的图转成小尺寸 WebP 存进 public/art/img/，并在 pool.json 每张图上写 img 字段（首页优先读它）。
// 为什么：Wallhaven 原图动辄几 MB、最大十几 MB，缩小后再转 WebP，一张几十到两百 KB，加载快得多，也不再依赖 Wallhaven 在线。
//
// 竖图（首屏插画，显示框 240 px 宽）：下载原图，缩到 1000 px 宽，高清屏上也绰绰有余。
// 横图（项目卡片横幅，显示 430 px 宽，2 倍屏要 860 px）：下载原图，缩到 1200 px 宽。
//   不能用 Wallhaven 的缩略图：只有 432 px 宽，还被压缩过一次，放大后明显发糊
//   （2026-12-14 实测 2 倍屏上 PSNR 约 28 dB，从原图做约 42 dB）。
// 已经转过的跳过，所以图池更新后再跑一次只会处理新图；--redo portrait|landscape 重做这一类的全部图片。
// 用法（在 personal-site 目录下，先 npm install 一次）：
//   node tools/wallhaven-pool.mjs …   # 先生成 pool.json
//   node tools/make-webp.mjs [--cache <放着原图的目录>] [--redo portrait|landscape]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { toSlimPool } from './slim-pool.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FULL_POOL = path.join(ROOT, 'tools/data/pool-full.json');
const SLIM_POOL = path.join(ROOT, 'public/art/pool.json');
const POOL = fs.existsSync(FULL_POOL) ? FULL_POOL : SLIM_POOL;
const OUT = path.join(ROOT, 'public/art/img');
const arg = process.argv.indexOf('--cache'),
  CACHE = arg > 0 ? process.argv[arg + 1] : null;
const redoArg = process.argv.indexOf('--redo'),
  REDO = redoArg > 0 ? process.argv[redoArg + 1] : null;
if (REDO && REDO !== 'portrait' && REDO !== 'landscape') throw new Error('--redo 后面写 portrait 或 landscape');
const QUALITY = 80;
fs.mkdirSync(OUT, { recursive: true });

const pool = JSON.parse(fs.readFileSync(POOL, 'utf8'));
const jobs = [
  ...pool.portrait.map((x) => ({ x, src: x.full, width: 1000, redo: REDO === 'portrait' })),
  ...pool.landscape.map((x) => ({ x, src: x.full, width: 1200, redo: REDO === 'landscape' })),
];

async function fetchBytes(url) {
  for (let k = 1; ; k++) {
    try {
      const r = await fetch(url, {
        headers: { 'user-agent': 'personal-site-pool/0.1' },
        signal: AbortSignal.timeout(120000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (k >= 3) throw e;
    }
  }
}
function cached(x) {
  if (!CACHE) return null;
  const f = fs.readdirSync(CACHE).find((n) => n.startsWith(`${x.id}.`));
  return f ? fs.readFileSync(path.join(CACHE, f)) : null;
}

let made = 0,
  skipped = 0,
  inBytes = 0,
  outBytes = 0;
const failed = [],
  queue = [...jobs];
async function worker() {
  while (queue.length) {
    const { x, src, width, redo } = queue.shift();
    const rel = `art/img/${x.id}.webp`,
      dst = path.join(ROOT, 'public', rel); // rel 是相对网站根目录的地址，写进 pool.json
    try {
      if (!redo && fs.existsSync(dst)) {
        skipped++;
        x.img = rel;
        continue;
      }
      const raw = cached(x) || (await fetchBytes(src));
      let im = sharp(raw, { limitInputPixels: false }).rotate();
      im = im.resize({ width, withoutEnlargement: true });
      const buf = await im.webp({ quality: QUALITY }).toBuffer();
      fs.writeFileSync(dst, buf); // 重做时直接覆盖，旧文件在 git 里能找回
      x.img = rel;
      made++;
      inBytes += raw.length;
      outBytes += buf.length;
      if (made % 50 === 0) console.log(`已转 ${made}`);
    } catch (e) {
      failed.push(`${x.id} ${e.message}`);
    } // 失败的不写 img（重做失败的保留旧文件和 img），首页会回退到 Wallhaven 原地址
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
fs.writeFileSync(FULL_POOL, JSON.stringify(pool));
fs.writeFileSync(SLIM_POOL, JSON.stringify(toSlimPool(pool)));
const mb = (b) => (b / 1e6).toFixed(1);
console.log(
  `新转 ${made} 张（原 ${mb(inBytes)} MB → ${mb(outBytes)} MB），已有跳过 ${skipped} 张，失败 ${failed.length} 张`,
  failed.slice(0, 10).join('; '),
);
