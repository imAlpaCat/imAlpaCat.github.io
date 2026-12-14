import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

// 内容文件和配图的不变量。字段格式由 src/content.config.ts 在构建时校验，这里补上它管不到的东西。

const root = path.resolve(import.meta.dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('src/content 列表文件', () => {
  for (const name of ['news', 'jobs', 'awards']) {
    it(`${name}.yaml：每项有 id，且互不重复`, () => {
      const items = parse(read(`src/content/${name}.yaml`)) as { id?: string }[];
      expect(items.length).toBeGreaterThan(0);
      const ids = items.map((x) => x.id);
      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
    });
  }
});

describe('配图 public/art', () => {
  const pool = JSON.parse(read('public/art/pool.json')) as Record<'portrait' | 'landscape', Record<string, string>[]>;
  const all = [...pool.portrait, ...pool.landscape];

  it('每张图都有出处（Wallhaven 页面），本地图片都在', () => {
    for (const x of all) {
      expect(x.page, x.id).toMatch(/^https:\/\/wallhaven\.cc\/w\//);
      if (x.img) expect(fs.existsSync(path.join(root, 'public', x.img)), x.img).toBe(true);
    }
  });

  it('每张配图不超过 600 KB（转 WebP 时控制，见 tools/make-webp.mjs）', () => {
    const dir = path.join(root, 'public/art/img');
    const big = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).size > 600 * 1024);
    expect(big).toEqual([]);
  });

  it('public/art/img 里没有图池之外的图（删图要连文件一起删）', () => {
    const used = new Set(all.map((x) => x.img?.split('/').pop()));
    const extra = fs.readdirSync(path.join(root, 'public/art/img')).filter((f) => !used.has(f));
    expect(extra).toEqual([]);
  });

  it('出处清单和图池一致（图池更新后要运行 npm run credits）', () => {
    const credits = read('public/art/CREDITS.md');
    for (const x of all) expect(credits, x.id).toContain(`wallhaven.cc/w/${x.id}`);
    expect(credits).toContain(`图池生成于 ${(pool as unknown as { built: string }).built}`);
  });
});
