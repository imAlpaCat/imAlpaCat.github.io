<div align="center">

<h1>personal-site</h1>

<p>
  <strong>零前端框架运行时的 Astro 静态个人站模板</strong><br />
  点阵海浪 · 三档渐进液态玻璃 · 统一按需绘制循环 · 页尾点阵小恐龙
</p>

<p>
  <a href="https://imalpacat.github.io/"><strong>在线预览 Demo ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="#3-分钟改成你的站">快速开始</a>
  &nbsp;·&nbsp;
  <a href="./docs/architecture.md">架构设计</a>
  &nbsp;·&nbsp;
  <a href="./README.md">English</a> / 简体中文
</p>

<p>
  <a href="https://github.com/imAlpaCat/imAlpaCat.github.io/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/imAlpaCat/imAlpaCat.github.io/ci.yml?branch=main&style=flat-square&label=CI" alt="CI 状态" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/imAlpaCat/imAlpaCat.github.io?style=flat-square&label=License" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Astro-7-BC52EE?style=flat-square&logo=astro&logoColor=white" alt="Astro 7" />
  <img src="https://img.shields.io/badge/Zero_Framework_JS-~16KB_gzip-18191B?style=flat-square" alt="约 16KB gzip JS" />
  <img src="https://img.shields.io/badge/Node-%3E%3D22.18-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node >=22.18" />
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/preview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/preview-light.png" />
  <img alt="站点亮色与深色主题预览" src="./docs/assets/preview-light.png" width="880" />
</picture>

</div>

---

## 核心特点

页面上的动态视觉全部使用同一套“点阵”语言——背景海浪、左上角标志、日月开关、返回顶部尾迹与页尾小恐龙彼此呼应。不依赖 React/Vue/Tailwind 等运行时框架，构建输出纯静态 HTML/CSS。

| 维度 | 实测表现 |
|---|---|
| **静态优先、零框架运行时** | 构建直出普通 HTML/CSS，关掉 JavaScript 也能完整阅读；全部 11 个手写 Canvas/DOM 动效合包仅 **~16 KB gzip**。 |
| **三档渐进液态玻璃** | **Chromium**：原生 `backdrop-filter: url()` 凸透镜折射 + RGB 微色散；**Firefox**：`-moz-element(#page)` 实时镜像 + SVG 位移滤镜（页顶自动休眠）；**Safari 等**：清透低模糊 + 定向亮边纯 CSS 兜底。 |
| **统一省电绘制循环** | 共用 `src/motion/loop.ts`：后台切页与隐藏元素自动停帧、60/120 Hz 速度一致、背景氛围动画 30 fps 节流、全面适配 `prefers-reduced-motion: reduce`。 |
| **单入口定制与静默双语** | 内置纯静态中英双语（`/` 与 `/en/`），顶栏右侧合并玻璃胶囊一键互切（`EN` / `中`），含 `hreflang`、双语 RSS/OG 图与未翻译文章带徽标兜底展示；也可在 `src/site.config.ts` 一行切回单语言。 |
| **开箱即用的写作与 SEO** | Zod 校验 YAML/Markdown 内容、Shiki 亮暗双色代码高亮、RSS、Sitemap、动态 `robots.txt`、JSON-LD 结构化数据（`Person`/`BlogPosting`）与同源 OG 分享卡片生成器（`npm run og`）。 |
| **全引擎自动化守护** | 毫秒级 Vitest 单元测试 + Playwright 跨 Chromium（桌面/手机）、Firefox、WebKit 行为测试、axe WCAG 2.1 AA 与地标检查、资源下载预算卡口。 |

### 交互与视觉细节

- **点阵海浪（`waves.ts`）**：逐帧计算的半调网点水面；鼠标靠近推开、点击荡开涟漪、颜色微染当前插画主色，越往下越平静并接上页尾地平线。
- **`>_<` 标志（`mark.ts`）**：开场闪动命令行提示符 `>_` 后变形为颜文字；会眨眼、滚太快发晕（`@_@`）、切主题眨眼（`-w-`/`owo`）、连戳哭脸（`>ω< → >﹏< → QAQ → T_T`）、一分钟无操作睡着。
- **日月开关（`sunmoon.ts`）**：点阵太阳光芒缓缓流光；切换深浅色时同一批点旋转汇成月牙。
- **自适应指针（`pointer.ts`）**：仅在精确指针（鼠标/触控板）启用；移到小按钮自动吸附包裹，移到正文与代码块变成竖线。
- **页尾小恐龙（`runner.ts`）**：点阵格言（默认 *Per aspera ad astra*）点击或按空格吹散开跑，逐点精确碰撞，附带高分星空与读屏实时播报。

---

## 3 分钟改成你的站

需要 [Node.js](https://nodejs.org) **22.18 及以上版本**（推荐 Node 24，见 `.node-version`）。

### 1. 克隆并本地运行

```bash
git clone https://github.com/imAlpaCat/imAlpaCat.github.io.git my-site
cd my-site
npm install
npm run dev
```

浏览器打开 <http://localhost:4321/>，修改代码或内容实时刷新。

### 2. 只改三个地方

1. **`astro.config.mjs`**：修改 `site`（部署在子路径时同步改 `base`），站内链接、RSS、Sitemap、`robots.txt` 和分享卡片自动跟随。
2. **`src/site.config.ts`**：集中修改语言、顶栏栏目、各节标题、社交链接、页尾格言、动效开关、`fonts`（设为 `'system'` 可实现 **0 KB 字体下载**）和 `portrait` 模式：
   - 如果想用固定个人头像、不带随机图池：把 `portrait.mode` 改成 `'static'` 并指定 `portrait.staticSrc`（如 `'avatar.webp'`），再删掉 `public/art/` 即可。
3. **`src/content/`**：替换 `profile.yaml`、`news.yaml`、`jobs.yaml`、`awards.yaml`、`projects/*.md` 与 `posts/*.md`。漏填必填字段或日期格式错误时，构建会直接定位报错。

### 3. 生成分享卡片并验证

```bash
npx playwright install chromium firefox
npm run og       # 按你的名字、身份与域名重绘 public/og.png
npm run check
npm test
```

---

## 写一篇札记

在 `src/content/posts/` 下新建 Markdown 文件（文件名即网址，如 `my-first-post.md` → `/writing/my-first-post/`）：

```markdown
---
title: 文章标题
date: 2026-12-20
summary: 一句话摘要，显示在列表、RSS 和分享预览里。
draft: true
---

正文支持标题、列表、表格（移动端可横向滚动）、引用、Shiki 双色代码块与脚注。
```

- 日期必须写满两位月日（`YYYY-MM-DD`）；`draft: true` 仅在本地 `npm run dev` 可见，正式构建自动排除。
- 站内相对链接以 `/` 结尾（如 `../../writing/my-first-post/`）。

---

## 部署到任意静态托管

构建产物输出到纯静态目录 `dist/`，开箱支持主流托管平台：

| 平台 | 配置方式 |
|---|---|
| **GitHub Pages** | 仓库内置 `.github/workflows/ci.yml`：静态检查 → 单次构建 → 三大引擎浏览器测试 → 直接发布验证过的同一份 `dist/`。在仓库 **Settings → Pages → Source** 选择 **GitHub Actions** 即可。 |
| **Vercel** | 导入仓库 → 框架自动识别 **Astro** → 构建命令 `npm run build` → 输出目录 `dist`。 |
| **Cloudflare Pages** | 关联仓库 → 构建命令 `npm run build` → 输出目录 `dist` → 环境变量设置 `NODE_VERSION=24`。 |
| **Netlify** | 关联仓库 → 构建命令 `npm run build` → 发布目录 `dist`。 |

> **Fork 后改用 Vercel / Cloudflare / Netlify？** 在 GitHub 仓库的 **Settings → Variables → Actions** 中添加 `DISABLE_PAGES_DEPLOY=true`，CI 仍会自动跑全部测试而不再触发 Pages 发布。

---

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动开发服务器（<http://localhost:4321/>） |
| `npm run build` | 构建纯静态网站到 `dist/` |
| `npm run preview` | 本地预览 `dist/` 构建产物（<http://127.0.0.1:4322/>） |
| `npm run check` | `astro sync` + TypeScript 严格检查 + Biome 规范检查 |
| `npm run format` | 用 Biome 自动格式化代码 |
| `npm run test:unit` | 运行快速单元测试（< 1 秒）：纯数学、状态机与配置不变量 |
| `npm run test:e2e` | 运行 Playwright 行为测试、无障碍扫描与性能预算检查（加 `TEST_WEBKIT=1` 可在本地加测 WebKit） |
| `npm test` | 依次运行单元测试与全部浏览器测试 |
| `npm run og` | 重新渲染分享卡片图 `public/og.png` |
| `npm run pool:verify` | 独立校验配图图池完整性、600 KB 上限、出处同步与视觉查重 |
| `npm run credits` | 根据 `public/art/pool.json` 重新生成 `public/art/CREDITS.md` |
| `npm run review` | 打开本地配图审图页（<http://127.0.0.1:5178/tools/review.html>） |

---

## 许可协议与配图版权声明

- **源代码**：采用 [MIT License](./LICENSE) 开源。
- **配图资产（`public/art/`）**：本站线上展示的随机插画与横幅取自 [Wallhaven](https://wallhaven.cc) 动漫全年龄分类，**版权归各自原画师所有**，全部出处见 [`public/art/CREDITS.md`](./public/art/CREDITS.md) 与 [`NOTICE`](./NOTICE)。**第三方插画不包含在 MIT 协议授权范围内**；如你 Fork 本仓库搭建个人站，请替换为自有图片或切换为 `portrait.mode: 'static'`。
- **版权撤下**：如果你是原画师且不希望作品出现在本站，请提交 [插画撤下请求](https://github.com/imAlpaCat/imAlpaCat.github.io/issues/new?template=artwork_takedown.yml)，我们会尽快移除。
