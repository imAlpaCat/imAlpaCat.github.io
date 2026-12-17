import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { parse } from 'yaml';

// 网站的全部内容都在 src/content/ 下（中文在根，英文镜像在 src/content/en/），这里规定每种内容有哪些字段。
// 少写了必填字段、写错了类型，`npm run build` 会直接报错并指出是哪个文件哪一项。

const html = z.string().min(1);
const yearMonth = z.string().regex(/^\d{4}(\.\d{2})?$/, "写成 '2026' 或 '2026.12'");

const list = (path: string) =>
  file(path, { parser: (text) => (parse(text) as Record<string, unknown>[]).map((x, order) => ({ ...x, order })) });
const order = { order: z.number().int() };

const profileSchema = z.object({
  name: z.string(),
  nameLatin: z.string().default(''),
  role: z.string(),
  description: z.string(),
  shareDescription: z.string(),
  email: z.email(),
  github: z.url(),
  bio: z.array(z.object({ text: html, quiet: z.boolean().default(false) })).min(1),
  footnote: z.string(),
});

const newsSchema = z.object({ ...order, date: yearMonth, text: html });

const jobsSchema = z.object({
  ...order,
  org: z.string(),
  position: z.string(),
  when: z.string(),
  highlights: z.array(z.string()).default([]),
});

const projectsSchema = z.object({
  order: z.number().int().describe('首页上的顺序，小的在前'),
  title: z.string(),
  year: z.string(),
  summary: z.string(),
  tags: z.array(z.string()).default([]),
  image: z.string().optional().describe('横幅图片，相对 public/ 的路径（如 art/foo.webp）；留空就从图池随机挑'),
  href: z.url().optional(),
});

const postsSchema = z.object({
  example: z.boolean().default(false).describe('模板示例，不在站点上显示'),
  title: z.string(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, '写成 2026-11-22')
    .or(z.date())
    .transform((d) => (d instanceof Date ? d : new Date(`${d}T00:00:00Z`)))
    .describe('发布日期，写成 2026-11-22'),
  summary: z.string().describe('一句话摘要：列表、RSS 和分享卡片都用它'),
  draft: z.boolean().default(false).describe('草稿：本地 npm run dev 能看到，构建发布时不生成'),
});

const awardsSchema = z.object({
  ...order,
  date: yearMonth.or(z.string().regex(/^\d{4}–\d{4}$/)),
  title: html,
  results: z.array(z.string()).default([]),
});

const markdown = (dir: string) => glob({ pattern: '*.md', base: `src/content/${dir}` });
const singleProfile = (path: string) => file(path, { parser: (text) => [{ id: 'me', ...parse(text) }] });

export const collections = {
  // 中文（默认）
  profile: defineCollection({ loader: singleProfile('src/content/profile.yaml'), schema: profileSchema }),
  news: defineCollection({ loader: list('src/content/news.yaml'), schema: newsSchema }),
  jobs: defineCollection({ loader: list('src/content/jobs.yaml'), schema: jobsSchema }),
  projects: defineCollection({ loader: markdown('projects'), schema: projectsSchema }),
  posts: defineCollection({ loader: markdown('posts'), schema: postsSchema }),
  awards: defineCollection({ loader: list('src/content/awards.yaml'), schema: awardsSchema }),
  // 英文镜像（src/content/en/）
  profileEn: defineCollection({ loader: singleProfile('src/content/en/profile.yaml'), schema: profileSchema }),
  newsEn: defineCollection({ loader: list('src/content/en/news.yaml'), schema: newsSchema }),
  jobsEn: defineCollection({ loader: list('src/content/en/jobs.yaml'), schema: jobsSchema }),
  projectsEn: defineCollection({ loader: markdown('en/projects'), schema: projectsSchema }),
  postsEn: defineCollection({ loader: markdown('en/posts'), schema: postsSchema }),
  awardsEn: defineCollection({ loader: list('src/content/en/awards.yaml'), schema: awardsSchema }),
};
