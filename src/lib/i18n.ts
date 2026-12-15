import { type Locale, site } from '../site.config';
import { url } from './url';

export type { Locale };

export const isBilingual = () => site.locales.length > 1;

export const otherLocale = (lang: Locale): Locale => (lang === 'zh' ? 'en' : 'zh');

export const localeBundle = (lang: Locale) => site.i18n[lang];

/** 按语言拼站内路径：默认语言（zh）在根路径 /，英文在 /en/ */
export function localePath(lang: Locale, path = ''): string {
  const clean = path.replace(/^\//, '');
  if (lang === site.defaultLocale) return url(clean);
  if (!clean) return url(`${lang}/`);
  if (clean.startsWith('#')) return url(`${lang}/${clean}`);
  return url(`${lang}/${clean}`);
}
