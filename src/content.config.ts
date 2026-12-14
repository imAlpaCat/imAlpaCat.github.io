import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';
import { parse } from 'yaml';

// 网站的全部内容都在 src/content/ 下，这里规定每种内容有哪些字段。
// 少写了必填字段、写错了类型，`npm run build` 会直接报错并指出是哪个文件哪一项，不会悄悄生成一个缺东西的页面。

/** 一段可以带少量 HTML（主要是 <a> 链接）的文字。只放自己写的内容。 */
const html = z.string().min(1);
/** 年月，写成 '2026.12' 或 '2026'（列表左侧的日期栏原样显示）。 */
const yearMonth = z.string().regex(/^\d{4}(\.\d{2})?$/, "写成 '2026' 或 '2026.12'");

/**
 * 读一个 YAML 列表文件，并给每一项记下它在文件里的位置（order）。
 * 集合本身不保证顺序，页面按 order 排，显示顺序就是文件里写的顺序。
 */
const list = (path: string) =>
  file(path, { parser: (text) => (parse(text) as Record<string, unknown>[]).map((x, order) => ({ ...x, order })) });
const order = { order: z.number().int() };

const profile = defineCollection({
  // profile.yaml 是一个对象而不是列表：包成只有一项的集合，页面里用 getEntry('profile', 'me') 取
  loader: file('src/content/profile.yaml', { parser: (text) => [{ id: 'me', ...parse(text) }] }),
  schema: z.object({
    name: z.string(),
    nameLatin: z.string(),
    role: z.string(),
    description: z.string(),
    shareDescription: z.string(),
    email: z.email(),
    github: z.url(),
    bio: z.array(z.object({ text: html, quiet: z.boolean().default(false) })).min(1),
    footnote: z.string(),
  }),
});

const news = defineCollection({
  loader: list('src/content/news.yaml'),
  schema: z.object({ ...order, date: yearMonth, text: html }),
});

const jobs = defineCollection({
  loader: list('src/content/jobs.yaml'),
  schema: z.object({
    ...order,
    org: z.string(),
    position: z.string(),
    when: z.string(),
    mark: z.string().length(1, '字标只写一个字'),
    tone: z.tuple([z.string(), z.string()]).describe('[底色, 字色]'),
    highlights: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: list('src/content/projects.yaml'),
  schema: z.object({
    ...order,
    title: z.string(),
    year: z.string(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    image: z.string().optional().describe('横幅图片地址；留空就从图池随机挑'),
    href: z.url().optional(),
  }),
});

const posts = defineCollection({
  loader: list('src/content/posts.yaml'),
  schema: z.object({ ...order, title: z.string(), date: yearMonth, summary: z.string() }),
});

const awards = defineCollection({
  loader: list('src/content/awards.yaml'),
  schema: z.object({ ...order, date: yearMonth, title: z.string() }),
});

export const collections = { profile, news, jobs, projects, posts, awards };
