// 把 public/art/pool.json 里的图转成小尺寸 WebP 存进 public/art/img/，并在 pool.json 每张图上写 img 字段（首页优先读它）。
// 为什么：Wallhaven 原图动辄几 MB、最大十几 MB，而右侧插画框最宽只有 500 px（高清屏按 2 倍算 1000 px），
// 缩到 1000 px 宽再转 WebP，一张一两百 KB，加载快得多，也不再依赖 Wallhaven 在线。
//
// 竖图（插画、文章封面）：下载原图，缩到 1000 px 宽。
// 横图（项目图，显示 160 px 宽）：直接用 Wallhaven 的小缩略图转 WebP。
// 已经转过的跳过，所以图池更新后再跑一次只会处理新图。
// 用法（在 personal-site 目录下，先 npm install 一次）：
//   node tools/wallhaven-pool.mjs …   # 先生成 pool.json
//   node tools/make-webp.mjs [--cache <放着原图的目录>]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const POOL = path.join(ROOT, 'public/art/pool.json'),
  OUT = path.join(ROOT, 'public/art/img');
const arg = process.argv.indexOf('--cache'),
  CACHE = arg > 0 ? process.argv[arg + 1] : null;
const WIDTH = 1000,
  QUALITY = 80;
fs.mkdirSync(OUT, { recursive: true });

const pool = JSON.parse(fs.readFileSync(POOL, 'utf8'));
const jobs = [
  ...pool.portrait.map((x) => ({ x, src: x.full, width: WIDTH })),
  ...pool.landscape.map((x) => ({ x, src: x.thumb, width: null })),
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
    const { x, src, width } = queue.shift();
    const rel = `art/img/${x.id}.webp`,
      dst = path.join(ROOT, 'public', rel); // rel 是相对网站根目录的地址，写进 pool.json
    try {
      if (fs.existsSync(dst)) {
        skipped++;
        x.img = rel;
        continue;
      }
      const raw = (width && cached(x)) || (await fetchBytes(src));
      let im = sharp(raw, { limitInputPixels: false }).rotate();
      if (width) im = im.resize({ width, withoutEnlargement: true });
      const buf = await im.webp({ quality: QUALITY }).toBuffer();
      fs.writeFileSync(dst, buf);
      x.img = rel;
      made++;
      inBytes += raw.length;
      outBytes += buf.length;
      if (made % 50 === 0) console.log(`已转 ${made}`);
    } catch (e) {
      failed.push(`${x.id} ${e.message}`);
    } // 失败的不写 img，首页会回退到 Wallhaven 原地址
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
fs.writeFileSync(POOL, JSON.stringify(pool));
const mb = (b) => (b / 1e6).toFixed(1);
console.log(
  `新转 ${made} 张（原 ${mb(inBytes)} MB → ${mb(outBytes)} MB），已有跳过 ${skipped} 张，失败 ${failed.length} 张`,
  failed.slice(0, 10).join('; '),
);
