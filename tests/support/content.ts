// 测试里读内容文件：期望值跟着内容走，换成真实内容后测试不用改。
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

/** 一个 YAML 列表文件 */
export const yamlList = <T>(name: string) => parse(fs.readFileSync(`src/content/${name}.yaml`, 'utf8')) as T[];

/** 一个目录下全部 Markdown 文件的开头字段，加上 id（文件名），兼容 LF 与 CRLF */
export function markdownDir<T>(dir: string) {
  const base = `src/content/${dir}`;
  return fs
    .readdirSync(base)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const text = fs.readFileSync(path.join(base, f), 'utf8');
      const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      if (!front) throw new Error(`${base}/${f} 开头没有 --- 包起来的字段`);
      return { id: f.slice(0, -3), ...(parse(front[1]) as T) };
    });
}

export interface PostMeta {
  id: string;
  title: string;
  date: string;
  summary: string;
  draft?: boolean;
  example?: boolean;
}

/** 会发布的札记，从新到旧（和 src/lib/content.ts 的 getPosts 一致） */
export const publishedPosts = () =>
  markdownDir<PostMeta>('posts')
    .filter((p) => !p.example && !p.draft)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

/** 项目，按 order */
export const projectsInOrder = () =>
  markdownDir<{ id: string; title: string; order: number; summary: string }>('projects').sort(
    (a, b) => a.order - b.order,
  );
