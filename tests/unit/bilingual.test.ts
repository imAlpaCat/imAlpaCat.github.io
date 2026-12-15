import { describe, expect, it } from 'vitest';
import { mergeBilingualEntries, resolveAlternateDetailPath } from '../../src/lib/bilingual';

describe('双语列表合并 mergeBilingualEntries（未翻译也列）', () => {
  const byDateDesc = (a: { id: string; date: number }, b: { id: string; date: number }) => b.date - a.date;

  it('同 id 优先保留当前语言版本，未翻译的另一语言条目附带回退标记并按序插入', () => {
    const en = [
      { id: 'translated', date: 20261122 },
      { id: 'en-only', date: 20260901 },
    ];
    const zh = [
      { id: 'translated', date: 20261122 },
      { id: 'zh-only', date: 20261015 },
    ];
    const merged = mergeBilingualEntries('en', en, zh, byDateDesc);
    expect(merged.map((x) => [x.entry.id, x.entryLang, x.isFallback])).toEqual([
      ['translated', 'en', false],
      ['zh-only', 'zh', true],
      ['en-only', 'en', false],
    ]);
  });

  it('全部已翻译时不会产生重复条目或回退标记', () => {
    const zh = [{ id: 'a', date: 2 }];
    const en = [{ id: 'a', date: 2 }];
    const merged = mergeBilingualEntries('zh', zh, en, byDateDesc);
    expect(merged).toHaveLength(1);
    expect(merged[0].isFallback).toBe(false);
    expect(merged[0].entryLang).toBe('zh');
  });
});

describe('详情页语言切换目标 resolveAlternateDetailPath', () => {
  it('存在译本时直达译本，无译本时安全回退到列表页', () => {
    expect(resolveAlternateDetailPath(true, '/en/writing/foo/', '/en/writing/')).toBe('/en/writing/foo/');
    expect(resolveAlternateDetailPath(false, '/en/writing/foo/', '/en/writing/')).toBe('/en/writing/');
  });
});
