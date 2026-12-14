// 页面取内容的几个共用写法。
import { type CollectionEntry, getCollection } from 'astro:content';

/** 札记，从新到旧；草稿只在开发服务器上出现 */
export async function getPosts() {
  const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** 项目，按 order 排 */
export async function getProjects() {
  return (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
}

export type Post = CollectionEntry<'posts'>;

/** 2026.11：列表左侧的日期栏 */
export const yearMonth = (d: Date) => `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

/** 2026.11.22：文章页左栏 */
export const fullDate = (d: Date) => `${yearMonth(d)}.${String(d.getUTCDate()).padStart(2, '0')}`;

/** 机器可读的日期（<time datetime>） */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
