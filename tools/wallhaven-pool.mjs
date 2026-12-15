// 生成首页随机配图用的图池清单 public/art/pool.json，以及等你打标的候选 tools/data/candidates.json。
// 来源：Wallhaven 动漫分类、全年龄（SFW），按收藏数从高到低。竖图给右侧插画和文章封面，横图给项目图。
// 只记图片地址和出处，不下载图片；首页每次打开时从图池里随机挑。
//
// 竖图怎么进图池（规则来自 2026-12-12 你对 279 张分档抽样的打标）：
//   1. tools/data/include.txt 里的（你点过"可以"的）→ 一定进
//   2. tools/data/exclude.txt 里的、或带擦边标签（BLOCK_TAGS）的 → 一定不进
//   3. 收藏 ≥ 300（--label-min）→ 不自动进，放进 candidates.json 等你在审图页打标；你那批打标里这一档约三成能用，
//      而且你喜欢的风格化特写、吉卜力这类图，标签规则认不出来，只能靠人看
//   4. 收藏 150–300（--rule-min 到 --label-min）→ 有场景类标签、没有摆拍类标签的自动进；这条规则在打标样本里命中约七成
//   5. 其余不进
// 横图（项目图，显示很小）：收藏 ≥ 450、没有擦边标签、不在 exclude.txt 里的都进。
//
// 用法（在 personal-site 目录里）：
//   node tools/wallhaven-pool.mjs
//   node tools/wallhaven-pool.mjs --label-min 300 --rule-min 150 --landscape-min 450 --max-mb 100
// 第一次运行要逐张查标签，可能要二三十分钟（接口限速每分钟 45 次）；查过的存在 tools/data/tags-cache.json，之后只查新图。
// 打标：浏览器打开 /tools/review.html?data=candidates，点选可以的，点"复制标注"，贴到 tools/data/include.txt 末尾，再跑一次本脚本。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toSlimPool } from './slim-pool.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(SITE, 'tools/data'); // 打标记录、候选、标签缓存与完整图池：只给工具用，不进网站
const FULL_OUT = path.join(DATA, 'pool-full.json');
const OUT = path.join(SITE, 'public/art/pool.json');
const CANDIDATES = path.join(DATA, 'candidates.json');
const CACHE = path.join(DATA, 'tags-cache.json');
const UA = { 'user-agent': 'personal-site-pool/0.1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lower = (a) => a.map((t) => t.toLowerCase());

// Wallhaven 的"全年龄"只保证不露点，低胸、泳装、恋足特写、紧身衣这类图照样放行。带下面任一标签（不分大小写）的不进图池。
const BLOCK_TAGS = lower([
  'feet',
  'foot fetishism',
  'foot sole',
  'toes',
  'barefoot',
  'legs',
  'thighs',
  'thick thighs',
  'thigh-highs',
  'stockings',
  'pantyhose',
  'tights',
  'garter belt',
  'garters',
  'cleavage',
  'boobs',
  'big boobs',
  'sideboob',
  'underboob',
  'ass',
  'butt',
  'bikini',
  'swimwear',
  'one-piece swimsuit',
  'school swimsuit',
  'lingerie',
  'underwear',
  'panties',
  'bra',
  'bodysuit',
  'skinsuit',
  'plugsuit',
  'leotard',
  'bunny girl',
  'bunny suit',
  'bunny ears',
  'belly',
  'navel',
  'midriff',
  'wet',
  'wet body',
  'wet clothing',
  'towel',
  'bathing',
  'bathtub',
  'shower',
  'lying down',
  'lying on back',
  'in bed',
  'nude',
  'ecchi',
  'fan service',
  'petite',
  'slim body',
  'skinny',
  'loli',
]);
// 你偏爱"人物在场景里"：带这些标签的图你在打标里选了四成多（整体只有 14%）
const SCENE_TAGS = lower([
  'clouds',
  'sky',
  'outdoors',
  'women outdoors',
  'landscape',
  'environment',
  'city',
  'cityscape',
  'street',
  'rain',
  'reflection',
  'puddle',
  'sea',
  'water',
  'grass',
  'nature',
  'stairs',
  'sunset',
  'horizon',
  'rear view',
  'looking away',
  'silhouette',
  'science fiction',
  'space',
]);
// 你排斥"对着镜头摆拍的立绘"：带这些标签的图你只选了 4%
const POSE_TAGS = lower([
  'looking at viewer',
  'smiling',
  'white background',
  'simple background',
  'earring',
  'choker',
  'maid outfit',
  'kimono',
]);
const BLOCK = new Set(BLOCK_TAGS),
  SCENE = new Set(SCENE_TAGS),
  POSE = new Set(POSE_TAGS);

function opt(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = Number(process.argv[i + 1]);
  if (!Number.isFinite(v) || v < 0) throw new Error(`--${name} 后面要跟一个非负数字，收到的是 ${process.argv[i + 1]}`);
  return v;
}
const labelMin = opt('label-min', 300),
  ruleMin = opt('rule-min', 150),
  landscapeMin = opt('landscape-min', 450),
  maxMB = opt('max-mb', 100);
if (ruleMin > labelMin) throw new Error(`--rule-min（${ruleMin}）不能大于 --label-min（${labelMin}）`);
const idList = (file) =>
  new Set(
    fs.existsSync(file)
      ? fs
          .readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .map((l) =>
            l
              .replace(/#.*/, '')
              .trim()
              .replace(/^.*\/w\//, ''),
          )
          .filter(Boolean)
      : [],
  );
const included = idList(path.join(DATA, 'include.txt')),
  excluded = idList(path.join(DATA, 'exclude.txt'));
const tagCache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};

// 接口限速每分钟 45 次：每次请求之间停 1.4 秒；被限速（429）就等一会儿重试，其他错误直接报出来
let lastCall = 0;
async function api(url) {
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, lastCall + 1400 - Date.now()));
    lastCall = Date.now();
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
    if (r.ok) return r.json();
    if (r.status === 429 && attempt < 4) {
      console.log(`\n  被限速了，等 20 秒再试（第 ${attempt} 次）`);
      await sleep(20000);
      continue;
    }
    throw new Error(`Wallhaven 返回 HTTP ${r.status}：${url}`);
  }
}
async function tagsOf(id) {
  if (!tagCache[id]) {
    tagCache[id] = (await api(`https://wallhaven.cc/api/v1/w/${id}`)).data.tags.map((t) => t.name);
    fs.writeFileSync(CACHE, JSON.stringify(tagCache)); // 边查边存，中途断了下次接着查
  }
  return lower(tagCache[id]);
}
const item = (p) => ({
  id: p.id,
  full: p.path,
  thumb: p.thumbs.large,
  preview: p.thumbs.original,
  w: p.dimension_x,
  h: p.dimension_y,
  fav: p.favorites,
  mb: +(p.file_size / 1e6).toFixed(1),
  page: p.url,
  source: /^https?:\/\//.test(p.source) ? p.source : '',
});

// 按收藏数从高到低翻页，每张图交给 decide(p, tags) 分类；返回各类的列表和计数
const seen = new Set();
async function walk(ratio, minFav, label, decide) {
  const out = {},
    count = {};
  const put = (k, p) => {
    count[k] = (count[k] || 0) + 1;
    if (p) {
      out[k] ??= [];
      out[k].push(item(p));
    }
  };
  for (let page = 1; ; page++) {
    const j = await api(
      'https://wallhaven.cc/api/v1/search?' +
        new URLSearchParams({ categories: '010', purity: '100', sorting: 'favorites', ratios: ratio, page }),
    );
    for (const p of j.data) {
      if (p.favorites < minFav) return { out, count };
      seen.add(p.id);
      if (excluded.has(p.id) && !included.has(p.id)) {
        put('排除清单');
        continue;
      }
      if (p.file_size > maxMB * 1e6) {
        put(`超过 ${maxMB} MB`);
        continue;
      }
      if (included.has(p.id) && ratio === 'portrait') {
        put('你点过可以', p);
        continue;
      } // 你亲手选的，不再过标签
      const tags = await tagsOf(p.id);
      if (tags.some((t) => BLOCK.has(t))) {
        put('擦边标签');
        continue;
      }
      const k = decide(p, tags);
      put(k, k === '不收' ? null : p);
      process.stdout.write(`\r  ${label}：第 ${page} 页，收藏 ${p.favorites}   `);
    }
    if (page >= j.meta.last_page) return { out, count };
  }
}
const show = (label, count) =>
  console.log(
    `\r  ${label}：` +
      Object.entries(count)
        .map(([k, n]) => `${k} ${n}`)
        .join('，') +
      '          ',
  );

console.log(
  `从 Wallhaven 取图池：竖图收藏 ≥ ${labelMin} 等你标、${ruleMin}–${labelMin} 按场景规则收；横图收藏 ≥ ${landscapeMin}；单张不超过 ${maxMB} MB；` +
    `你点过可以的 ${included.size} 张，排除清单 ${excluded.size} 张，标签缓存 ${Object.keys(tagCache).length} 张`,
);
const P = await walk('portrait', ruleMin, '竖图', (p, tags) => {
  if (p.favorites >= labelMin) return '等你标';
  const scene = tags.some((t) => SCENE.has(t)),
    pose = tags.some((t) => POSE.has(t));
  return scene && !pose ? '场景规则收' : '不收';
});
// 你点过可以、但收藏数低于 --rule-min 的图，上面翻页翻不到，单独按编号取
for (const id of included) {
  if (seen.has(id)) continue;
  const p = (await api(`https://wallhaven.cc/api/v1/w/${id}`)).data;
  const k = p.file_size > maxMB * 1e6 ? `超过 ${maxMB} MB` : '你点过可以';
  P.count[k] = (P.count[k] || 0) + 1;
  if (k === '你点过可以') {
    P.out[k] ??= [];
    P.out[k].push(item(p));
  }
}
show('竖图', P.count);
const L = await walk('landscape', landscapeMin, '横图', () => '收');
show('横图', L.count);

const portrait = [
  ...(P.out.你点过可以 || []).map((x) => ({ ...x, why: 'picked' })),
  ...(P.out.场景规则收 || []).map((x) => ({ ...x, why: 'rule' })),
].sort((a, b) => b.fav - a.fav);
const landscape = L.out.收 || [];
if (!portrait.length || !landscape.length)
  throw new Error(`图池是空的（竖图 ${portrait.length}、横图 ${landscape.length}），门槛可能设得太高`);
const built = new Date().toISOString().slice(0, 10);
const fullPool = {
  built,
  from: 'wallhaven.cc：动漫分类、全年龄，按收藏数从高到低',
  rule: {
    labelMin,
    ruleMin,
    landscapeMin,
    maxMB,
    blockTags: BLOCK_TAGS,
    sceneTags: SCENE_TAGS,
    poseTags: POSE_TAGS,
    included: included.size,
    excluded: excluded.size,
  },
  portrait,
  landscape,
};
fs.writeFileSync(FULL_OUT, JSON.stringify(fullPool));
fs.writeFileSync(OUT, JSON.stringify(toSlimPool(fullPool)));
const todo = P.out.等你标 || [];
fs.writeFileSync(
  CANDIDATES,
  JSON.stringify({
    built,
    groups: [
      {
        name: `收藏 ${labelMin} 以上、还没标过的竖图`,
        use: `${todo.length} 张，已按标签挡掉擦边图；点选可以放进网站的，没选的就当不行`,
        list: todo,
      },
    ],
  }),
);
console.log(
  `写好了 public/art/pool.json：竖图 ${portrait.length} 张（你点过可以 ${(P.out.你点过可以 || []).length}、场景规则收 ${(P.out.场景规则收 || []).length}），横图 ${landscape.length} 张`,
);
console.log(`写好了 tools/data/candidates.json：${todo.length} 张等你标，打开 /tools/review.html?data=candidates`);
