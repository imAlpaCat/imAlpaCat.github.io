// 中英文共用的 RSS 生成器：各自列出对应语言的全部已发布文章。
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getOwnPosts, getProfile } from './content';
import { type Locale, localeBundle, localePath } from './i18n';

export async function buildRss(lang: Locale, context: APIContext) {
  const bundle = localeBundle(lang);
  const [me, posts] = await Promise.all([getProfile(lang), getOwnPosts(lang)]);
  return rss({
    title: `${me.name}${bundle.ui.rssTitleSuffix}`,
    description: me.description,
    site: new URL(localePath(lang), context.site),
    items: posts.map(({ id, data }) => ({
      title: data.title,
      description: data.summary,
      pubDate: data.date,
      link: localePath(lang, `writing/${id}/`),
    })),
    customData: `<language>${bundle.rssLang}</language>`,
  });
}
