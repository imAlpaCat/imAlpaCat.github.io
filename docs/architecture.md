# Architecture & Design Decisions

This document captures the technical constraints and engineering tradeoffs behind this site.

## 1. Static-First Astro, Zero Framework Runtime

Content-first personal sites (essays, projects, CV, RSS) do not benefit from shipping a client-side UI framework. Astro compiles YAML and Markdown collections into plain static HTML/CSS at build time, while interactive visual craft lives in a single tree-shaken vanilla TypeScript bundle (~16 KB gzipped).

- **Content schemas (`src/content.config.ts`)**: Missing required fields or malformed dates fail the build explicitly rather than producing broken pages.
- **Single-source customization (`src/site.config.ts`)**: Site language, navigation items, section titles, social icons, copyright start year, footer motto, font strategy (`bundled` vs `system`), portrait mode (`pool` vs `static`), and per-effect feature toggles all live in one typed config file.
- **Zero-KB system font switch**: `astro.config.mjs` exposes a `virtual:site-fonts` Vite virtual module. When `site.fonts === 'system'`, `@fontsource-variable/*` is never imported and `dist/` contains zero `.woff2` files.

## 2. Motion Architecture (`src/motion/`)

All 11 visual effects share a small set of primitives instead of running independent `requestAnimationFrame` loops and duplicate DOM observers:

- **Unified on-demand loop (`loop.ts`)**: Draws only when `frame(now, dt)` returns `true`, pauses automatically when the tab is hidden (`visibilitychange`), clamps `dt` after backgrounding, converts per-frame smoothing coefficients via `follow(k, dt, fps)` so 60 Hz and 120 Hz feel identical, and supports optional `fps` capping (`30 fps` for ambient waves and the scroll-to-top shine).
- **Shared environment (`env.ts`)**: One hidden probe element (`cssVar`) resolves CSS `light-dark()` tokens; one `MutationObserver` + media query (`onThemeChange`) broadcasts theme updates to all modules; a tiny `bus` connects cross-module interactions (logo click → wave ripple; portrait load → subtle wave tinting).
- **Pure logic separated from rendering**: Wave field & hue histogram (`field.ts`), bitmap collision (`dots.ts`), liquid glass convex displacement & elastic pull (`glass-math.ts`), `>_<` emotion state machine (`mark-state.ts`), and pointer snap geometry (`pointer-math.ts`) run cleanly in Node under Vitest.

## 3. Three-Tier Progressive Liquid Glass (`glass.ts` + `topbar.css`)

1. **Tier 1 (Chromium, `.lg`)**: Offscreen Canvas generates a per-element convex bezel displacement map encoded in R/G channels; an inline SVG `<filter>` applies slightly offset R/G/B `feDisplacementMap` passes for subtle chromatic dispersion, bound directly via `backdrop-filter: url(#lg-*)`. The glass stays clear: there is no frosting, only a thin veil over body text.
2. **Tier 2 (Firefox, `.lg-ff`)**: Firefox does not support `backdrop-filter: url()`, so each glass piece mounts a clipped `-moz-element(#page)` mirror layer with standard `filter: url(#lg-*)`. The mirror stays `hidden` while at the top of the page so it costs zero rendering overhead until scrolled past 48 px.
3. **Tier 3 (Safari & others)**: Clean low-blur CSS glass with directional specular rim highlight (`--la`), thickness bevel shadows, and subtle prism edge tints.

Two pieces sit on top of all three tiers:

- **Legibility (`glass-tone.ts`)**: Samples the artwork under each label, picks white or black ink per glass piece, dims or lifts only the area around the text, and splits a label into two colours when an image edge cuts through it.
- **Glass slider (`bead.ts` + `navpill.ts`)**: The active nav item is a small lens above the labels. It can be held and dragged; releasing it opens the nearest section. Tier 1 refracts the live backdrop; Tier 2 refracts a copy of the page mirror and labels; Tier 3 shows highlights only.

## 4. Testing Strategy & CI

- **Unit tests (`tests/unit/`, Vitest)**: Fast (< 1 s) checks covering pure math/state modules, content YAML ID uniqueness, and config sanity. Heavy 629-image visual deduplication lives in a dedicated CLI (`npm run pool:verify`).
- **Browser E2E, A11y & Performance Budget (`tests/e2e/`, Playwright)**:
  - Runs across Desktop Chromium, Mobile Chromium (Pixel 7), Firefox (Tier 2 glass), and WebKit (Tier 3 glass in CI).
  - Axe checks WCAG 2.1 A/AA + best-practice landmark rules in both light and dark modes, including the scrolled glass header state.
  - Performance budget (`budget.spec.ts`) enforces per-resource-type ceilings so accidental bundle bloat fails CI immediately.
- **Single-build CI (`.github/workflows/ci.yml`)**: `check` builds `dist/` once and uploads it as an artifact; `browser` tests that exact artifact with `SKIP_BUILD=1`; `deploy` publishes the verified artifact to GitHub Pages.

## 5. Known Boundaries

- **`.astro` template type checking**: `@astrojs/check` is pending full Astro 7 compatibility; `.ts` files are checked strictly with `astro sync && tsc --noEmit`, and `.astro` templates are validated by `astro build`.
- **Browser support floor**: Relies on CSS `light-dark()`, `:has()`, and `color-mix()` (Baseline 2024: Chrome 123+, Firefox 120+, Safari 17.5+).
- **MPA lifecycle**: Motion modules assume standard multi-page navigation (no `<ClientRouter />` View Transitions).
