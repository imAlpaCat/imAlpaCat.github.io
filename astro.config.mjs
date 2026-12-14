// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// 站点地址：上线后改成正式域名（RSS、站点地图、分享卡片都要用到绝对地址）。
export default defineConfig({
  site: 'https://zeya-labs.github.io',
  base: '/personal-site',
  // 页面地址一律以 / 结尾：Markdown 里的相对链接（../../writing/x/）才总能解析对
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  server: { port: 4321 },
  integrations: [sitemap()],
  markdown: {
    // 代码高亮在构建时算好，亮暗两套颜色都写进页面，跟着深浅色切换（见 styles/doc.css）
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
});
