// 插画署名：构建时直出首图、浏览器里换图和项目横幅共用同一份写法。
import type { LocaleBundle } from '../site.config';

/** public/art/pool.json 里的一张图（精简版只含页面用到的字段） */
export interface PoolItem {
  id: string;
  page?: string;
  source?: string;
  /** 本地缩小过的 WebP，相对网站根目录 */
  img?: string;
  /** 兼容旧版图池字段 */
  full?: string;
  thumb?: string;
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
/** 仅允许 http/https 链接，避免数据异常时输出 javascript: 等协议 */
export const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : '');

export function creditHtml(x: PoolItem, ui: LocaleBundle['ui']): string {
  const link = (u: string | undefined, label: string) => {
    const href = safeUrl(u ?? '');
    return href ? [`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`] : [];
  };
  const parts = [...link(x.page, ui.creditPrimaryLabel), ...link(x.source, ui.creditSourceLabel)];
  return parts.length ? `${esc(ui.creditPrefix)}${parts.join(esc(ui.creditJoiner))}` : '';
}
