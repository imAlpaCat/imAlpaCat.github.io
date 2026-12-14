// @ts-check
import { defineConfig } from 'astro/config';

// 站点地址：上线后改成正式域名（RSS、站点地图、分享卡片都要用到绝对地址）。
export default defineConfig({
  site: 'https://zeya-labs.github.io',
  base: '/personal-site',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  server: { port: 4321 },
});
