<div align="center">

<h1><a href="https://imalpacat.github.io/"><img src="./docs/assets/personal-site.svg" alt="personal-site" width="100%"></a></h1>

<p><strong>用 Astro 构建的中英双语个人网站与博客</strong><br>
静态页面 · 点阵海浪 · 液态玻璃</p>

<p>
  <a href="https://imalpacat.github.io/"><strong>访问网站 ↗</strong></a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="./docs/architecture.md">架构设计</a> ·
  <a href="./README.md">English</a>
</p>

<p>
  <a href="https://github.com/imAlpaCat/imAlpaCat.github.io/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/imAlpaCat/imAlpaCat.github.io/ci.yml?branch=main&amp;label=CI&amp;logo=githubactions&amp;style=flat-square&amp;logoColor=white" alt="持续集成"></a>
  <a href="./package.json"><img src="https://img.shields.io/github/package-json/dependency-version/imAlpaCat/imAlpaCat.github.io/dev/astro?label=Astro&amp;logo=astro&amp;color=BC52EE&amp;style=flat-square&amp;logoColor=white" alt="Astro 版本"></a>
  <a href="./.node-version"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FimAlpaCat%2FimAlpaCat.github.io%2Fmain%2F.node-version&amp;query=%24&amp;label=Node.js&amp;logo=nodedotjs&amp;color=338548&amp;style=flat-square&amp;logoColor=white" alt="Node.js 构建版本"></a>
  <a href="./src/motion/"><img src="https://img.shields.io/badge/UI-Vanilla_TS-3178C6?logo=typescript&amp;style=flat-square&amp;logoColor=white" alt="原生 TypeScript"></a>
  <a href="https://imalpacat.github.io/"><img src="https://img.shields.io/badge/host-GitHub_Pages-1d5c96?logo=github&amp;style=flat-square&amp;logoColor=white" alt="GitHub Pages"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/imAlpaCat/imAlpaCat.github.io?label=License&amp;style=flat-square&amp;logoColor=white" alt="开源许可"></a>
</p>

</div>

## 项目特点

- **静态优先**　Astro 在构建时将 YAML 和 Markdown 转成 HTML。关闭 JavaScript 也能阅读文章、浏览项目、切换语言和订阅 RSS。
- **双语发布**　中英文页面按文件名配对。尚无译文时，列表会标明原文语言并链接到原文。两种语言各有独立的 RSS 和分享卡片。
- **按需绘制**　点阵海浪、表情标志和页尾小游戏共用[动画循环](./src/motion/loop.ts)，标签页进入后台时暂停。动效遵循系统的「减少动态效果」设置，导航栏的[玻璃效果](./src/motion/glass.ts)随浏览器能力调整。
- **本地资源**　字体、图标和插画随站点发布。可在[站点配置](./src/site.config.ts)中切换到系统字体、固定头像，或单独关闭动效。

## 快速开始

使用 [`.node-version`](./.node-version) 指定的 Node.js 版本和随附的 npm。

```sh
git clone https://github.com/imAlpaCat/imAlpaCat.github.io.git
cd imAlpaCat.github.io
npm ci
npm run dev
```

打开[中文首页](http://localhost:4321/)或[英文首页](http://localhost:4321/en/)。试着点击页面背景触发涟漪，或在页尾点一下格言，按空格让小恐龙跳起来。

## 维护内容

中文内容放在 [`src/content/`](./src/content/)，英文放在 [`src/content/en/`](./src/content/en/)。两个目录结构相同。构建时会按[字段定义](./src/content.config.ts)校验内容。

| 要改什么 | 编辑位置 | 显示规则 |
| --- | --- | --- |
| 个人简介和联系方式 | `profile.yaml` | 姓名和身份也用于分享卡片 |
| 近事、履迹、奖誉 | `news.yaml`、`jobs.yaml`、`awards.yaml` | 按文件顺序显示，每个列表内的 `id` 唯一 |
| 项目 | `projects/*.md` | 按 `order` 从小到大排列，详情页地址由文件名决定 |
| 文章 | `posts/*.md` | 按 `date` 从新到旧排列，构建时生成目录和 RSS |

### 发布文章

新建 `src/content/posts/my-note.md`。文件开头的两条 `---` 之间是文章信息，之后是 Markdown 正文。

```markdown
---
title: 文章标题
date: 2026-01-01
summary: 用一句话概括文章，显示在目录和 RSS 中。
draft: true
---

正文从这里开始。
```

1. 运行 `npm run dev`，在 [`/writing/my-note/`](http://localhost:4321/writing/my-note/) 预览草稿。
2. 如有译文，将它保存为 `src/content/en/posts/my-note.md`，两篇文章即可直接互相切换。
3. 发布时删除要发布版本的 `draft: true`。每种语言的 RSS 只收录该语言已发布的文章。标有 `example: true` 的示例始终隐藏。

<details>
<summary><strong>配置导航、图标、插画和分享卡片</strong></summary>

- 在 [`src/site.config.ts`](./src/site.config.ts) 调整导航、栏目、社交链接、字体和动效。使用固定头像时，将图片放入 `public/`，设置 `portrait.mode` 为 `'static'`，`portrait.staticSrc` 为相对 `public/` 的路径。
- 运行 `npm run pick`，打开 [127.0.0.1:5178/tools/pick.html](http://127.0.0.1:5178/tools/pick.html)，从图池里挑一张作为首图，编号会存进 `portrait.firstId`。留空则每次随机。
- 在 [`public/logos/`](./public/logos/) 放置图标，在 [`src/lib/brands.ts`](./src/lib/brands.ts) 登记键名和网址。简介、近事和奖项标题支持 `[显示名称](键名)`。履迹的 `id` 必须匹配已登记的键名，可单独指定带字版标志。
- 在 [`astro.config.mjs`](./astro.config.mjs) 设置站点网址和部署子路径。修改域名、姓名或身份后，运行 `npm run og` 更新中英文分享卡片。

</details>

## 测试与部署

```sh
npx playwright install chromium firefox
npm run check
npm run pool:verify
npm test
```

- `npm run check` 同步 Astro 类型，运行 TypeScript 和 Biome 检查。
- `npm run pool:verify` 检查插画是否缺失、重复、超出体积限制或缺少署名。
- `npm test` 依次运行 [Vitest 单元测试](./tests/unit/)和 [Playwright 浏览器测试](./tests/e2e/)，覆盖页面交互、无障碍和资源体积。

**本地预览**　先运行 `npm run build`，再运行 `npm run preview`，打开 [127.0.0.1:4322](http://127.0.0.1:4322/)。本地浏览器测试默认也使用这个端口。

**自动部署**　[GitHub Actions](./.github/workflows/ci.yml) 只构建一次，在 Chromium、Firefox 和 WebKit 上验证同一份 `dist/`。推送到 `main` 且检查通过后，工作流会将站点发布到 GitHub Pages。使用其他静态托管服务时，可设置仓库变量 `DISABLE_PAGES_DEPLOY=true`，保留检查并跳过 Pages 发布。

## 许可与署名

源代码采用 [MIT 许可](./LICENSE)。第三方插画归各自的画师所有，不在代码许可范围内。复用本站时，请替换 `public/art/` 中的插画或改用自己的固定头像。图标的来源与许可见[图标清单](./public/logos/CREDITS.md)。

[贡献指南](./CONTRIBUTING.md) · [版权声明](./NOTICE) · [插画出处](./public/art/CREDITS.md) · [申请撤下插画](https://github.com/imAlpaCat/imAlpaCat.github.io/issues/new?template=artwork_takedown.yml)
