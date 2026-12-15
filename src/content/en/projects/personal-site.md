---

title: This Site
order: 3
year: "2026"
summary: A static Astro site with zero frontend framework runtime, real-time halftone dot-matrix waves, three-tier progressive liquid glass, and curated rotating artwork.
tags: [Astro, TypeScript, Canvas]
href: https://github.com/imAlpaCat/imAlpaCat.github.io
---

A purely static personal site: content lives in YAML and Markdown, compiles to plain HTML and CSS at build time, and requires no backend server.

## Motion

The halftone wave field, expressive `>_<` mark, sun/moon toggle, and footer runner are rendered directly on HTML5 Canvas with vanilla TypeScript. They share a single on-demand `requestAnimationFrame` loop that pauses automatically when elements are offscreen, idle, or in a background tab.

## Testing

Every push runs unit tests, cross-engine Playwright checks (Chromium, Firefox, WebKit), WCAG 2.1 AA accessibility audits, and strict per-page resource budgets in GitHub Actions.
