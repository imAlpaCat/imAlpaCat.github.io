# 陈墨涵 · Mohan Chen

[个人主页](https://imalpacat.github.io/) · [札记](https://imalpacat.github.io/writing/) · [RSS 订阅](https://imalpacat.github.io/rss.xml) · [English](./README.md)

Hi there! 我是 **AlpaCat**，一个致力于实现通用物理智能的「能工智人」。

目前是[北京邮电大学未来学院](https://future.bupt.edu.cn/)的大四学生，在[上海人工智能实验室](https://www.shlab.org.cn/)做研究实习，研究 Robot-Use Agents。关注 Embodied AI、AI Infra，以及一切酷东西。

我会在札记里写写研究中遇到的问题、自己做的小工具和生活里的趣事。第一篇是 [Hello, world!](https://imalpacat.github.io/writing/hello-world/)。最近写的 [tend](https://github.com/imAlpaCat/tend) 是一个 Rust 终端工具，可以查看远程 GPU 工作站的资源占用，估算距离空闲关机还有多久。

可以在 [GitHub](https://github.com/imAlpaCat) 找到我，也欢迎来信 [imalpacat@gmail.com](mailto:imalpacat@gmail.com)。

<a href="https://imalpacat.github.io/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/preview-dark.png" />
    <img src="./docs/assets/preview-light.png" width="880" alt="陈墨涵的个人主页，包含插画、个人简介和近事" />
  </picture>
</a>

## 关于这个站

本站用 Astro 将 Markdown 和 YAML 生成为中英文静态页面。点阵海浪、会眨眼的 `>_<` 和页尾小游戏都用 TypeScript 和 Canvas 实现。点一下页尾的格言，按空格就能让小恐龙跳起来。

[架构设计](./docs/architecture.md) · [站点配置](./src/site.config.ts) · [内容字段](./src/content.config.ts)

## 本地运行

项目使用 [`.node-version`](./.node-version) 指定的 Node.js 24。

```sh
git clone https://github.com/imAlpaCat/imAlpaCat.github.io.git
cd imAlpaCat.github.io
npm ci
npm run dev
```

打开 [localhost:4321](http://localhost:4321/) 查看开发版。要预览正式构建，依次运行 `npm run build` 和 `npm run preview`，再打开 [127.0.0.1:4322](http://127.0.0.1:4322/)。

## 更新内容

| 内容 | 编辑位置 |
| --- | --- |
| 自述、近事、履迹和奖誉 | [中文目录](./src/content/)和[英文目录](./src/content/en/)中的 `profile.yaml`、`news.yaml`、`jobs.yaml`、`awards.yaml` |
| 项目 | [中文项目](./src/content/projects/)和[英文项目](./src/content/en/projects/)中的 Markdown 文件 |
| 札记 | [中文札记](./src/content/posts/)和[英文札记](./src/content/en/posts/)中的 Markdown 文件 |
| 行内图标 | [名称和链接](./src/lib/brands.ts)与[本地图标](./public/logos/) |

写新文章时，可以参照[第一篇札记](./src/content/posts/hello-world.md)，在文件开头填写标题 `title`、日期 `date`（`YYYY-MM-DD`）和摘要 `summary`。中英文使用相同文件名，切换语言时就能直达译文。两种语言的 RSS 分别收录对应语言的文章。

`draft: true` 的草稿仅在本地开发时可见。标记为 `example: true` 的模板文章在开发和发布时都会隐藏。修改分享卡片上的姓名或简介后，运行 `npm run og` 重新生成两张卡片。

## 测试与发布

```sh
npx playwright install chromium firefox
npm run check
npm run pool:verify
npm test
```

[GitHub Actions](./.github/workflows/ci.yml) 会先运行静态检查与单元测试，再构建网站并用 Chromium、Firefox 和 WebKit 测试。推送到 `main` 后，检查全部通过就会把这份 `dist/` 发布到 GitHub Pages。

## 许可与署名

源代码采用 [MIT 许可](./LICENSE)。插画版权归各自的画师所有，不包含在代码许可中。详见[插画出处](./public/art/CREDITS.md)、[图标来源](./public/logos/CREDITS.md)和[版权声明](./NOTICE)。

[申请撤下插画](https://github.com/imAlpaCat/imAlpaCat.github.io/issues/new?template=artwork_takedown.yml)
