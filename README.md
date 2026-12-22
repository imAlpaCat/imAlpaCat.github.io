<div align="center">

<h1><a href="https://imalpacat.github.io/en/"><img src="./docs/assets/personal-site.svg" alt="personal-site" width="100%"></a></h1>

<p><strong>A bilingual personal site and blog built with Astro</strong><br>
Static HTML · Halftone waves · Liquid glass</p>

<p>
  <a href="https://imalpacat.github.io/en/"><strong>Live site ↗</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="./docs/architecture.md">Architecture</a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://github.com/imAlpaCat/imAlpaCat.github.io/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/imAlpaCat/imAlpaCat.github.io/ci.yml?branch=main&amp;label=CI&amp;logo=githubactions&amp;style=flat-square&amp;logoColor=white" alt="CI"></a>
  <a href="./package.json"><img src="https://img.shields.io/github/package-json/dependency-version/imAlpaCat/imAlpaCat.github.io/dev/astro?label=Astro&amp;logo=astro&amp;color=BC52EE&amp;style=flat-square&amp;logoColor=white" alt="Astro"></a>
  <a href="./.node-version"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FimAlpaCat%2FimAlpaCat.github.io%2Fmain%2F.node-version&amp;query=%24&amp;label=Node.js&amp;logo=nodedotjs&amp;color=338548&amp;style=flat-square&amp;logoColor=white" alt="Node.js"></a>
  <a href="./src/motion/"><img src="https://img.shields.io/badge/UI-Vanilla_TS-3178C6?logo=typescript&amp;style=flat-square&amp;logoColor=white" alt="Vanilla TypeScript"></a>
  <a href="https://imalpacat.github.io/en/"><img src="https://img.shields.io/badge/host-GitHub_Pages-1d5c96?logo=github&amp;style=flat-square&amp;logoColor=white" alt="GitHub Pages"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/imAlpaCat/imAlpaCat.github.io?label=License&amp;style=flat-square&amp;logoColor=white" alt="License"></a>
</p>

</div>

## Highlights

- **Static pages.** Astro compiles YAML and Markdown to HTML. Visitors can read posts, browse projects, switch languages, and follow RSS links with JavaScript disabled.
- **Bilingual publishing.** Matching filenames pair translations. If a translation is missing, the listing labels the original language and links to that version. Each language has its own feed and social preview image.
- **On-demand motion.** The waves, animated mark, and footer game share a [render loop](./src/motion/loop.ts) that pauses in background tabs. Effects respect reduced motion, and the [glass navigation](./src/motion/glass.ts) adapts to the browser.
- **Local assets.** Fonts, icons, and illustrations ship with the site. The [site configuration](./src/site.config.ts) lets you use system fonts, set a fixed portrait, or disable individual effects.

## Quick start

Use the Node.js version in [`.node-version`](./.node-version) and its bundled npm.

```sh
git clone https://github.com/imAlpaCat/imAlpaCat.github.io.git
cd imAlpaCat.github.io
npm ci
npm run dev
```

Open the [English homepage](http://localhost:4321/en/) or [Chinese homepage](http://localhost:4321/). Click the background to start a ripple, or click the motto in the footer and press Space to jump.

## Editing content

Chinese content lives in [`src/content/`](./src/content/) and English content in [`src/content/en/`](./src/content/en/). Both directories share the same structure. Astro validates the [content schemas](./src/content.config.ts) at build time.

| Content | Files | How it works |
| --- | --- | --- |
| Bio and contact details | `profile.yaml` | The name and role also appear on social preview images. |
| News, experience, awards | `news.yaml`, `jobs.yaml`, `awards.yaml` | Lists follow file order. Each `id` must be unique within its list. |
| Projects | `projects/*.md` | Lower `order` values appear first. The filename determines the detail URL. |
| Posts | `posts/*.md` | The archive and RSS feed list posts by `date`, newest first. |

### Publishing a post

Create `src/content/en/posts/my-note.md` with the following front matter and write the post below the second divider.

```markdown
---
title: Post title
date: 2026-01-01
summary: A one-line description for the archive and RSS feed.
draft: true
---

Write the post here.
```

1. Run `npm run dev` and preview the draft at [`/en/writing/my-note/`](http://localhost:4321/en/writing/my-note/).
2. To pair a Chinese translation, save it as `src/content/posts/my-note.md`. The language switcher will link the two pages.
3. Remove `draft: true` from each version when it is ready. Each feed includes only published posts in its own language. Posts marked `example: true` stay hidden even in development.

<details>
<summary><strong>Navigation, icons, artwork, and social previews</strong></summary>

- Edit [`src/site.config.ts`](./src/site.config.ts) for navigation, section labels, social links, fonts, and motion. For a fixed portrait, put the image in `public/`, set `portrait.mode` to `'static'`, and set `portrait.staticSrc` to the path relative to `public/`.
- Run `npm run pick` and open [127.0.0.1:5178/tools/pick.html](http://127.0.0.1:5178/tools/pick.html) to choose which pool image every visit starts with. The choice is saved as `portrait.firstId`; leave it empty for a random one.
- Add icons to [`public/logos/`](./public/logos/) and register each key and URL in [`src/lib/brands.ts`](./src/lib/brands.ts). Use `[label](key)` in bios, news, and award titles. An experience entry’s `id` must match a registered key and can use a separate logo with a wordmark.
- Set the site URL and base path in [`astro.config.mjs`](./astro.config.mjs). After changing the domain, name, or role, run `npm run og` to regenerate both social preview images.

</details>

## Testing and deployment

```sh
npx playwright install chromium firefox
npm run check
npm run pool:verify
npm test
```

- `npm run check` syncs Astro types and runs TypeScript and Biome.
- `npm run pool:verify` checks artwork files, size limits, credits, and duplicates.
- `npm test` runs [Vitest unit tests](./tests/unit/) followed by [Playwright tests](./tests/e2e/) for interactions, accessibility, and resource budgets.

For a **production preview**, run `npm run build`, then `npm run preview` and open [127.0.0.1:4322](http://127.0.0.1:4322/). Local browser tests use the same port by default.

The **[GitHub Pages workflow](./.github/workflows/ci.yml)** builds once and tests the same `dist/` output in Chromium, Firefox, and WebKit. On pushes to `main`, the workflow deploys the tested files to GitHub Pages once all checks pass. To host elsewhere, set the repository variable `DISABLE_PAGES_DEPLOY=true` to keep the checks and skip Pages deployment.

## License and credits

The [MIT License](./LICENSE) covers the source code. Third-party illustrations belong to their artists and are excluded from the code license. If you reuse the site, replace the artwork in `public/art/` or supply your own fixed portrait. See [logo credits](./public/logos/CREDITS.md) for icon sources and licenses.

[Contributing](./CONTRIBUTING.md) · [Notice](./NOTICE) · [Artwork credits](./public/art/CREDITS.md) · [Request artwork removal](https://github.com/imAlpaCat/imAlpaCat.github.io/issues/new?template=artwork_takedown.yml)
