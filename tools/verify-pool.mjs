// 校验配图图池的完整性、体积上限、出处清单与视觉去重（耗时约 2 秒，作为独立工具脚本而非单元测试）。
// 用法：npm run pool:verify
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POOL_PATH = path.join(ROOT, 'public/art/pool.json');
const IMG_DIR = path.join(ROOT, 'public/art/img');
const CREDITS_PATH = path.join(ROOT, 'public/art/CREDITS.md');

const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exitCode = 1;
};

if (!fs.existsSync(POOL_PATH)) {
  console.log('未检测到 public/art/pool.json，跳过图池校验。');
  process.exit(0);
}

const pool = JSON.parse(fs.readFileSync(POOL_PATH, 'utf8'));
const all = [...(pool.portrait ?? []), ...(pool.landscape ?? [])];

// 1. 每张图有有效出处且本地文件存在
const missingFiles = [];
const badPages = [];
for (const x of all) {
  if (!x.page || !/^https?:\/\//i.test(x.page)) badPages.push(x.id);
  if (x.img && !fs.existsSync(path.join(ROOT, 'public', x.img))) missingFiles.push(x.img);
}
if (badPages.length) fail(`以下图片缺少有效出处链接：${badPages.slice(0, 10).join(', ')}`);
if (missingFiles.length) fail(`以下本地图片缺失：${missingFiles.slice(0, 10).join(', ')}`);

// 2. 单张配图不超过 600 KB & 目录内没有孤立图片
if (fs.existsSync(IMG_DIR)) {
  const files = fs.readdirSync(IMG_DIR);
  const big = files.filter((f) => fs.statSync(path.join(IMG_DIR, f)).size > 600 * 1024);
  if (big.length) fail(`以下图片超过 600 KB：${big.join(', ')}`);

  const used = new Set(all.map((x) => x.img?.split('/').pop()).filter(Boolean));
  const extra = files.filter((f) => !used.has(f));
  if (extra.length) fail(`public/art/img 存在图池之外的孤立文件：${extra.slice(0, 10).join(', ')}`);
}

// 3. 出处清单 CREDITS.md 与图池一致
if (fs.existsSync(CREDITS_PATH)) {
  const credits = fs.readFileSync(CREDITS_PATH, 'utf8');
  const missingCredits = all.filter((x) => x.page && !credits.includes(x.page)).map((x) => x.id);
  if (missingCredits.length)
    fail(`CREDITS.md 缺少出处（请运行 npm run credits）：${missingCredits.slice(0, 10).join(', ')}`);
  if (pool.built && !credits.includes(`图池生成于 ${pool.built}`)) {
    fail('CREDITS.md 生成日期与 pool.json 不一致（请运行 npm run credits）');
  }
}

// 4. 视觉查重：每张图缩成 32×32 灰度图，标准化后算皮尔逊相关系数，超过 0.9 视为同一幅画
const THRESHOLD = 0.9;
const N = 32 * 32;
const withLocal = all.filter((x) => x.img && fs.existsSync(path.join(ROOT, 'public', x.img)));
const vecs = await Promise.all(
  withLocal.map(async (x) => {
    const px = await sharp(path.join(ROOT, 'public', x.img))
      .greyscale()
      .resize(32, 32, { fit: 'fill' })
      .raw()
      .toBuffer();
    const mean = px.reduce((a, b) => a + b, 0) / N;
    const sd = Math.sqrt(px.reduce((a, b) => a + (b - mean) ** 2, 0) / N) || 1;
    return Float64Array.from(px, (v) => (v - mean) / sd);
  }),
);
const dups = [];
for (let i = 0; i < withLocal.length; i++) {
  for (let j = i + 1; j < withLocal.length; j++) {
    let c = 0;
    for (let k = 0; k < N; k++) c += vecs[i][k] * vecs[j][k];
    if (c / N > THRESHOLD) dups.push(`${withLocal[i].id} 和 ${withLocal[j].id}（${(c / N).toFixed(3)}）`);
  }
}
if (dups.length) fail(`检测到疑似重复插画（保留分辨率高的那张）：${dups.join('；')}`);

if (!process.exitCode) {
  console.log(
    `✓ 图池校验通过：共 ${all.length} 张（竖图 ${pool.portrait.length}，横图 ${pool.landscape.length}），无缺失、超限或重复`,
  );
}
