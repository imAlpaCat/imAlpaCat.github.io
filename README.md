# Mohan Chen · 陈墨涵

[Homepage](https://imalpacat.github.io/en/) · [Writing](https://imalpacat.github.io/en/writing/) · [RSS](https://imalpacat.github.io/en/rss.xml) · [简体中文](./README.zh-CN.md)

Hi, I’m **AlpaCat**. I’m a senior at [BUPT’s School of Future](https://future.bupt.edu.cn/) and a research intern at [Shanghai AI Laboratory](https://www.shlab.org.cn/), where I work on Robot-Use Agents. I’m interested in embodied AI and the infrastructure behind it.

I write about research questions, tools I build, and the occasional detour. My first post is [Hello, world!](https://imalpacat.github.io/en/writing/hello-world/). My current project, [tend](https://github.com/imAlpaCat/tend), is a Rust terminal tool for monitoring remote GPU workstations and tracking time to idle shutdown.

Find me on [GitHub](https://github.com/imAlpaCat) or email [imalpacat@gmail.com](mailto:imalpacat@gmail.com).

<a href="https://imalpacat.github.io/en/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/preview-en-dark.png" />
    <img src="./docs/assets/preview-en-light.png" width="880" alt="Mohan Chen’s homepage with an illustration, introduction, and recent news" />
  </picture>
</a>

## About this site

Astro builds the Chinese and English pages from Markdown and YAML. The dot-matrix waves, animated `>_<` mark, and footer game use TypeScript and Canvas. Click the motto at the bottom of the page and press Space to jump.

[Architecture](./docs/architecture.md) · [Site settings](./src/site.config.ts) · [Content schemas](./src/content.config.ts)

## Run locally

Use Node.js 24 as pinned in [`.node-version`](./.node-version).

```sh
git clone https://github.com/imAlpaCat/imAlpaCat.github.io.git
cd imAlpaCat.github.io
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321/). To preview a production build, run `npm run build` followed by `npm run preview` and open [127.0.0.1:4322](http://127.0.0.1:4322/).

## Update the site

| Content | Where to edit |
| --- | --- |
| Bio, news, experience, awards | `profile.yaml`, `news.yaml`, `jobs.yaml`, and `awards.yaml` in [src/content](./src/content/) and [src/content/en](./src/content/en/) |
| Projects | [Chinese](./src/content/projects/) and [English](./src/content/en/projects/) Markdown files |
| Writing | [Chinese](./src/content/posts/) and [English](./src/content/en/posts/) Markdown files |
| Inline logos | [Brand links](./src/lib/brands.ts) and [local assets](./public/logos/) |

To add a post, use [the first post](./src/content/en/posts/hello-world.md) as a starting point. Set `title`, `date` (`YYYY-MM-DD`), and `summary`. Give translations the same filename so the language switcher opens the matching article. Each RSS feed includes only posts in its own language.

Use `draft: true` for local previews. Posts marked `example: true` stay hidden even during development. Run `npm run og` after changing the name or introduction on the share cards.

## Test and publish

```sh
npx playwright install chromium firefox
npm run check
npm run pool:verify
npm test
```

[GitHub Actions](./.github/workflows/ci.yml) runs checks and unit tests, builds the site, and tests it in Chromium, Firefox, and WebKit. After a successful run on `main`, it deploys the tested `dist/` directory to GitHub Pages.

## Credits

The source code is available under the [MIT License](./LICENSE). The illustrations belong to their artists and are excluded from that license. See the [artwork credits](./public/art/CREDITS.md), [logo sources](./public/logos/CREDITS.md), and [NOTICE](./NOTICE).

[Request artwork removal](https://github.com/imAlpaCat/imAlpaCat.github.io/issues/new?template=artwork_takedown.yml)
