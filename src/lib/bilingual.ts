// 双语内容合并与回退纯计算：不依赖 Astro 运行时，可直接用 Vitest 单元测试。
import type { Locale } from '../site.config';

export interface BilingualItem<T> {
  entry: T;
  /** 实际内容所属语言：若该条目在当前语言尚未翻译，则为另一语言 */
  entryLang: Locale;
  /** 是否为跨语言回退展示（例如英文目录下展示尚未翻译的中文文章，附带语言徽标） */
  isFallback: boolean;
}

/**
 * 合并当前语言与另一语言的条目列表：
 * - 同 id 在当前语言存在时，优先使用当前语言版本；
 * - 仅在另一语言存在时，保留并标记 isFallback: true（实现“未翻译也列”）。
 */
export function mergeBilingualEntries<T extends { id: string }>(
  lang: Locale,
  primary: T[],
  secondary: T[],
  compare: (a: T, b: T) => number,
): BilingualItem<T>[] {
  const other: Locale = lang === 'zh' ? 'en' : 'zh';
  const primaryIds = new Set(primary.map((item) => item.id));
  const merged: BilingualItem<T>[] = [
    ...primary.map((entry) => ({ entry, entryLang: lang, isFallback: false })),
    ...secondary
      .filter((entry) => !primaryIds.has(entry.id))
      .map((entry) => ({ entry, entryLang: other, isFallback: true })),
  ];
  return merged.sort((a, b) => compare(a.entry, b.entry));
}

/**
 * 计算语言切换按钮的目标路径：若目标语言存在同 id 译本则直达译本页，否则安全回落到列表页（绝不 404）。
 */
export function resolveAlternateDetailPath(hasTarget: boolean, targetDetailPath: string, fallbackListPath: string) {
  return hasTarget ? targetDetailPath : fallbackListPath;
}
