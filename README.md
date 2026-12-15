<div align="center">

<h1>personal-site</h1>

<p>
  <strong>Zero-framework Astro static personal site &amp; digital garden</strong><br />
  Halftone dot-matrix waves · Three-tier progressive liquid glass · Unified on-demand canvas loop · Footer dino easter egg
</p>

<p>
  <a href="https://imalpacat.github.io/"><strong>Live Demo ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="#make-it-yours-in-3-minutes">Quick Start</a>
  &nbsp;·&nbsp;
  <a href="./docs/architecture.md">Architecture</a>
  &nbsp;·&nbsp;
  English / <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://github.com/imAlpaCat/imAlpaCat.github.io/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/imAlpaCat/imAlpaCat.github.io/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/imAlpaCat/imAlpaCat.github.io?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Astro-7-BC52EE?style=flat-square&logo=astro&logoColor=white" alt="Astro 7" />
  <img src="https://img.shields.io/badge/Zero_Framework_JS-~16KB_gzip-18191B?style=flat-square" alt="Zero Framework JS" />
  <img src="https://img.shields.io/badge/Node-%3E%3D22.18-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node >=22.18" />
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/preview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/preview-light.png" />
  <img alt="Light and dark mode preview" src="./docs/assets/preview-light.png" width="880" />
</picture>

</div>

---

## Highlights

Every visual element shares one dot-matrix visual language — background waves, logo, theme toggle, scroll-to-top trail, and footer runner — built directly on static HTML, centralized `light-dark()` CSS tokens, and vanilla TypeScript + Canvas.

| Pillar | What It Does |
|---|---|
| **Static-first, zero framework runtime** | Pure HTML &amp; CSS at build time; fully readable without JavaScript. All 11 custom Canvas/DOM effects ship in a single **~16 KB gzip** bundle. |
| **Three-tier progressive liquid glass** | **Chromium**: native `backdrop-filter: url()` SVG convex lens + subtle RGB dispersion. **Firefox**: real-time `-moz-element(#page)` mirror + SVG displacement (auto-sleeps at scroll top). **Safari &amp; others**: crisp low-blur CSS glass with directional specular rim. |
| **Unified, battery-friendly motion loop** | One shared `requestAnimationFrame` engine (`src/motion/loop.ts`): pauses on background tabs and hidden elements, normalizes smoothing across 60/120 Hz, caps ambient effects at 30 fps, and honors `prefers-reduced-motion: reduce`. |
| **Single-file customization &amp; bilingual i18n** | Built-in static Chinese (`/`) + English (`/en/`) routing with right-hand glass switcher (`EN` / `中`), `hreflang`, bilingual RSS/OG cards, and graceful untranslated fallback badges — or switch to single-language in `src/site.config.ts`. |
| **Publishing &amp; SEO built in** | Zod-validated YAML/Markdown collections, Shiki dual-theme syntax highlighting, RSS, Sitemap, dynamic `robots.txt`, JSON-LD (`Person` / `BlogPosting`), and an automatic OG image generator (`npm run og`). |
| **Multi-engine quality gates** | Fast Vitest unit tests (< 1 s) + Playwright E2E across Chromium (desktop &amp; mobile), Firefox, and WebKit, plus axe WCAG 2.1 AA / best-practice checks and resource budgets. |

### Interactive Details

- **Halftone waves (`waves.ts`)**: Real-time multi-sine dot field that parts around the pointer, ripples on click, tints softly to the current portrait's dominant hue, and calms smoothly toward the footer horizon.
- **`>_<` mark (`mark.ts`)**: Boots as a blinking terminal prompt `>_` before morphing into an expressive kaomoji that blinks, reacts to rapid scrolling (`@_@`), theme toggles (`-w-` / `owo`), repeated pokes (`>ω< → >﹏< → QAQ → T_T`), and falls asleep after 60 s idle.
- **Sun/moon toggle (`sunmoon.ts`)**: Dot-matrix sun whose rays shimmer continuously; toggling theme rotates and morphs the same dots into a crescent moon.
- **Adaptive pointer (`pointer.ts`)**: iPad-style precision pointer (desktop mouse/trackpad only) that snaps onto small controls and becomes an I-beam over prose and code.
- **Footer dino runner (`runner.ts`)**: Dot-sampled motto (*Per aspera ad astra*) that blows away on click or Space to launch a pixel-accurate dot-collision runner with progressive starfields and live screen-reader announcements.

---

## Make It Yours in 3 Minutes

Requires [Node.js](https://nodejs.org) **22.18+** (Node 24 recommended; see `.node-version`).

### 1. Clone &amp; Run Locally

```bash
git clone https://github.com/imAlpaCat/imAlpaCat.github.io.git my-site
cd my-site
npm install
npm run dev
```

Open <http://localhost:4321/>.

### 2. Edit Three Places

1. **`astro.config.mjs`**: Set `site` (and `base` if deploying to a subpath). Canonical URLs, RSS, Sitemap, `robots.txt`, and OG tags all derive from this.
2. **`src/site.config.ts`**: Configure your `lang`, `nav`, `sections`, `socials`, `motto`, `features`, `fonts` (`'bundled'` or `'system'` for **0 KB font downloads**), and `portrait`:
   - For a personal photo/avatar with zero artwork pool, set `portrait.mode: 'static'` and `portrait.staticSrc: 'avatar.webp'`, and remove `public/art/`.
3. **`src/content/`**: Replace `profile.yaml`, `news.yaml`, `jobs.yaml`, `awards.yaml`, `projects/*.md`, and `posts/*.md`. Invalid fields or dates fail fast at build time via `src/content.config.ts`.

### 3. Regenerate OG Card &amp; Deploy

```bash
npx playwright install chromium firefox
npm run og       # regenerates public/og.png matching your name, role & domain
npm run check
npm test
```

---

## Deployment

This project outputs pure static files to `dist/` and deploys cleanly anywhere:

| Platform | Setup |
|---|---|
| **GitHub Pages** | Built-in via `.github/workflows/ci.yml` (runs check → single build → 3-engine browser tests → deploys the exact verified artifact). Enable **Settings → Pages → Source: GitHub Actions**. |
| **Vercel** | Import repo → Framework Preset: **Astro** → Build Command: `npm run build` → Output Directory: `dist`. |
| **Cloudflare Pages** | Connect repo → Build command: `npm run build` → Output directory: `dist` → Set `NODE_VERSION=24`. |
| **Netlify** | Connect repo → Build command: `npm run build` → Publish directory: `dist`. |

> **Using Vercel / Cloudflare / Netlify on a fork?** Set repository variable `DISABLE_PAGES_DEPLOY=true` in GitHub Settings so CI still runs all checks without attempting a GitHub Pages deploy.

---

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Start local dev server at <http://localhost:4321/> |
| `npm run build` | Build static production site to `dist/` |
| `npm run preview` | Preview `dist/` locally at <http://127.0.0.1:4322/> |
| `npm run check` | `astro sync`, TypeScript strict check (`tsc --noEmit`), and Biome lint/format check |
| `npm run format` | Auto-format files with Biome |
| `npm run test:unit` | Fast Vitest unit tests (< 1 s) for pure math, state machines, and config invariants |
| `npm run test:e2e` | Playwright E2E, axe accessibility, and resource budget tests (`TEST_WEBKIT=1` adds Safari engine locally) |
| `npm test` | Run unit tests followed by browser E2E suite |
| `npm run og` | Render `public/og.png` using your site's wave formula and bundled fonts |
| `npm run pool:verify` | Verify art pool file integrity, 600 KB ceiling, credits sync, and visual deduplication |
| `npm run credits` | Regenerate `public/art/CREDITS.md` from `public/art/pool.json` |
| `npm run review` | Launch local curation UI at <http://127.0.0.1:5178/tools/review.html> |

---

## Project Structure

```text
src/
  site.config.ts        Centralized customization (lang, nav, socials, fonts, portrait mode, feature flags)
  content.config.ts     Zod schemas for YAML and Markdown collections
  content/              All site copy: profile, news, jobs, awards, projects/*.md, posts/*.md
  layouts/Base.astro    Shared shell: meta/OG/JSON-LD, theme flash guard, top bar, footer, motion entry
  components/           Static UI blocks (TopBar, Hero, Section, Sections, Footer, Doc)
  pages/                Routes: /, /writing/, /writing/[id]/, /projects/[id]/, /rss.xml, /robots.txt, /404
  styles/               Design tokens (tokens.css) + modular CSS per region
  motion/               Vanilla TS/Canvas effects + pure testable math/state modules
tools/                  OG generator and optional Wallhaven artwork curation pipeline
tests/
  unit/                 Vitest unit tests (waves, hue, collision, loop, glass math, mark state, pointer math)
  e2e/                  Playwright E2E, axe WCAG 2.1 AA + best-practice a11y, and performance budgets
docs/
  architecture.md       Design decisions, browser support floor (Baseline 2024), and known boundaries
```

---

## License &amp; Artwork Attribution

- **Source code**: Licensed under the [MIT License](./LICENSE).
- **Illustrations (`public/art/`)**: Third-party anime illustrations displayed solely for non-commercial personal showcase on the live site; copyright remains with their original artists (see [`public/art/CREDITS.md`](./public/art/CREDITS.md)). **They are NOT covered by the MIT License.** If you fork this repository, replace `public/art/` with your own images or switch `portrait.mode` to `'static'`.
- **Takedown**: If you are an artist and would like your work removed, please open an [Artwork Takedown issue](https://github.com/imAlpaCat/imAlpaCat.github.io/issues/new?template=artwork_takedown.yml) and it will be removed promptly.
