// 页面取内容的共用写法：同时支持中文（默认）与英文镜像，列表自动合并未翻译条目（标记 isFallback）。
import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import { type BilingualItem, mergeBilingualEntries } from './bilingual';
import { type Locale, localePath, otherLocale } from './i18n';

export type PostEntry = CollectionEntry<'posts'> | CollectionEntry<'postsEn'>;
export type ProjectEntry = CollectionEntry<'projects'> | CollectionEntry<'projectsEn'>;

export interface ListedPost extends BilingualItem<PostEntry> {
  href: string;
}

export interface ListedProject extends BilingualItem<ProjectEntry> {
  href: string;
}

export async function getProfile(lang: Locale) {
  const entry = await getEntry(lang === 'en' ? 'profileEn' : 'profile', 'me');
  if (entry) return entry.data;
  return (await getEntry('profile', 'me'))!.data;
}

export async function getNews(lang: Locale) {
  const items = await getCollection(lang === 'en' ? 'newsEn' : 'news');
  return items.sort((a, b) => a.data.order - b.data.order);
}

export async function getJobs(lang: Locale) {
  const items = await getCollection(lang === 'en' ? 'jobsEn' : 'jobs');
  return items.sort((a, b) => a.data.order - b.data.order);
}

export async function getAwards(lang: Locale) {
  const items = await getCollection(lang === 'en' ? 'awardsEn' : 'awards');
  return items.sort((a, b) => a.data.order - b.data.order);
}

const byPostDateDesc = (a: PostEntry, b: PostEntry) => b.data.date.valueOf() - a.data.date.valueOf();
const byProjectOrderAsc = (a: ProjectEntry, b: ProjectEntry) => a.data.order - b.data.order;

/** 仅取某一语言自己真正拥有的札记（用于生成该语言的静态路由与 RSS） */
export async function getOwnPosts(lang: Locale): Promise<PostEntry[]> {
  const all = await getCollection(
    lang === 'en' ? 'postsEn' : 'posts',
    ({ data }) => !data.example && (import.meta.env.DEV || !data.draft),
  );
  return all.sort(byPostDateDesc);
}

/** 列表用札记：优先取当前语言版本，尚未翻译的另一语言文章也会列出并附带回退标记与直达链接 */
export async function getListingPosts(lang: Locale): Promise<ListedPost[]> {
  const [primary, secondary] = await Promise.all([getOwnPosts(lang), getOwnPosts(otherLocale(lang))]);
  return mergeBilingualEntries(lang, primary, secondary, byPostDateDesc).map((item) => ({
    ...item,
    href: localePath(item.entryLang, `writing/${item.entry.id}/`),
  }));
}

/** 仅取某一语言自己真正拥有的项目（用于生成该语言的静态详情页） */
export async function getOwnProjects(lang: Locale): Promise<ProjectEntry[]> {
  const all = await getCollection(lang === 'en' ? 'projectsEn' : 'projects');
  return all.sort(byProjectOrderAsc);
}

/** 列表用项目：优先取当前语言版本，未翻译的另一语言项目也会列出并链接到其原文详情页 */
export async function getListingProjects(lang: Locale): Promise<ListedProject[]> {
  const [primary, secondary] = await Promise.all([getOwnProjects(lang), getOwnProjects(otherLocale(lang))]);
  return mergeBilingualEntries(lang, primary, secondary, byProjectOrderAsc).map((item) => ({
    ...item,
    href: localePath(item.entryLang, `projects/${item.entry.id}/`),
  }));
}

export async function hasPostIn(lang: Locale, id: string): Promise<boolean> {
  const list = await getOwnPosts(lang);
  return list.some((p) => p.id === id);
}

export async function hasProjectIn(lang: Locale, id: string): Promise<boolean> {
  const list = await getOwnProjects(lang);
  return list.some((p) => p.id === id);
}

/** 2026.11：列表左侧的日期栏 */
export const yearMonth = (d: Date) => `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

/** 2026.11.22：文章页左栏 */
export const fullDate = (d: Date) => `${yearMonth(d)}.${String(d.getUTCDate()).padStart(2, '0')}`;

/** 机器可读的日期（<time datetime>） */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
