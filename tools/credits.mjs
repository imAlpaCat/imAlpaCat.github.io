// 由 public/art/pool.json 生成配图出处清单 public/art/CREDITS.md：每张图的 Wallhaven 页面和原作出处。
// 配图的版权属于原画师；这份清单随网站和仓库一起发布，方便查到每张图的作者。
// 图池更新后（wallhaven-pool.mjs / make-webp.mjs 之后）重新运行：npm run credits
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from '../src/site.config.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POOL = path.join(ROOT, 'public/art/pool.json');
const OUT = path.join(ROOT, 'public/art/CREDITS.md');

const pool = JSON.parse(fs.readFileSync(POOL, 'utf8'));
const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
};
const row = (x) =>
  `| \`${x.id}\` | [wallhaven.cc/w/${x.id}](${x.page}) | ${x.source ? `[${host(x.source)}](${x.source})` : '—'} |`;
const table = (title, list) =>
  [
    `## ${title}（${list.length} 张）`,
    '',
    '| 编号 | Wallhaven | 原作出处 |',
    '|---|---|---|',
    ...list.map(row),
    '',
  ].join('\n');

const issueUrl = site.repoUrl ? `${site.repoUrl.replace(/\/$/, '')}/issues` : '';
const takedownLine = issueUrl
  ? `如果你是作者、不希望作品出现在这里，请[开一个 issue](${issueUrl})，会尽快移除。`
  : '如果你是作者、不希望作品出现在这里，请联系站点维护者，会尽快移除。';

const md = [
  '# 配图出处',
  '',
  '本站的随机插画和项目横幅取自 [Wallhaven](https://wallhaven.cc) 的动漫分类，**版权归各自的原作者所有**。',
  '这里只做非商业的个人展示，图片缩成了小尺寸的 WebP。首屏插画的左下角会链回它的出处，全部图片的出处列在下面。',
  takedownLine,
  '',
  `> 由 \`tools/credits.mjs\` 根据 \`public/art/pool.json\` 生成（图池生成于 ${pool.built}），不要手改。`,
  '',
  table('竖图（首屏插画）', pool.portrait),
  table('横图（项目横幅）', pool.landscape),
].join('\n');

fs.writeFileSync(OUT, md);
console.log(`写好了 public/art/CREDITS.md：竖图 ${pool.portrait.length} 张、横图 ${pool.landscape.length} 张`);
