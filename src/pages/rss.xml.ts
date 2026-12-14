// RSS 订阅：/rss.xml，全部札记（不含草稿），每篇带一句话摘要和全文链接。

import { getEntry } from 'astro:content';
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts } from '../lib/content';
import { url } from '../lib/url';

export async function GET(context: APIContext) {
  const me = (await getEntry('profile', 'me'))!.data;
  const posts = await getPosts();
  return rss({
    title: `${me.name}的札记`,
    description: me.description,
    site: new URL(url(), context.site),
    items: posts.map(({ id, data }) => ({
      title: data.title,
      description: data.summary,
      pubDate: data.date,
      link: url(`writing/${id}/`),
    })),
    customData: '<language>zh-cn</language>',
  });
}
