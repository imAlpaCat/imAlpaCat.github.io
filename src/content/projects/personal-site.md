---

title: 这个网站
order: 3
year: "2026"
summary: 用 Astro 生成的静态站点，动效不依赖前端框架。背景是实时计算的点阵海浪，配图每次打开随机换。
tags: [Astro, TypeScript, Canvas]
href: https://github.com/imAlpaCat/imAlpaCat.github.io
---

一个静态网站：内容写成 YAML 和 Markdown，构建时生成全部页面，不需要服务器。

## 动效

背景的点阵海浪、左上角的表情标志、页尾的小恐龙，都是直接在 Canvas 上画的，没有用前端框架。它们共用一个按需运行的绘制循环：画面静止或者页面切到后台时就停下来，不白白占用电脑。

## 测试

每次提交都会在 GitHub 上自动跑单元测试、浏览器里的行为测试，以及首页和各类子页面在桌面和手机、浅色和深色下的截图逐像素对比。
