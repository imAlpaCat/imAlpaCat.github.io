import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { site } from '../../src/site.config';

// 内容文件与配置的不变量（毫秒级完成；重型图片查重见 `npm run pool:verify`）。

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

describe('site.config.ts 与静态资源一致性', () => {
  it('顶栏导航项非空且 id 互不重复', () => {
    expect(site.nav.length).toBeGreaterThan(0);
    const ids = site.nav.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('首屏插画配置与本地文件一致', () => {
    if (site.portrait.mode === 'static') {
      expect(site.portrait.staticSrc).toBeTruthy();
      expect(fs.existsSync(path.join(root, 'public', site.portrait.staticSrc!))).toBe(true);
      return;
    }
    const poolPath = path.join(root, 'public', site.portrait.poolUrl);
    expect(fs.existsSync(poolPath), `缺少图池清单 ${site.portrait.poolUrl}`).toBe(true);
    const pool = JSON.parse(fs.readFileSync(poolPath, 'utf8')) as {
      portrait: { id: string; img?: string; page?: string }[];
      landscape: { id: string; img?: string; page?: string }[];
      rule?: unknown;
    };
    // 公开图池清单不应包含内部过滤规则（blockTags 等）
    expect(pool.rule).toBeUndefined();
    const all = [...pool.portrait, ...pool.landscape];
    expect(all.length).toBeGreaterThan(0);
    for (const x of all) {
      if (x.page) expect(x.page, x.id).toMatch(/^https?:\/\//);
      if (x.img) expect(fs.existsSync(path.join(root, 'public', x.img)), x.img).toBe(true);
    }
  });
});
