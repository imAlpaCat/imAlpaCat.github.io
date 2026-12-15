// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { site } from './src/site.config.ts';

const VIRTUAL_FONTS_ID = 'virtual:site-fonts';
const RESOLVED_VIRTUAL_FONTS_ID = `\0${VIRTUAL_FONTS_ID}`;

/** 根据 site.config.ts 的 fonts 选项按需引入打包字体；选 'system' 时构建产物 0 KB 字体文件。 */
function siteFontsPlugin() {
  return {
    name: 'site-fonts',
    /** @param {string} id */
    resolveId(id) {
      if (id === VIRTUAL_FONTS_ID) return RESOLVED_VIRTUAL_FONTS_ID;
    },
    /** @param {string} id */
    load(id) {
      if (id !== RESOLVED_VIRTUAL_FONTS_ID) return;
      return site.fonts === 'bundled'
        ? "import '@fontsource-variable/geist';\nimport '@fontsource-variable/noto-sans-sc';\n"
        : '';
    },
  };
}

// 站点地址：上线后改成正式域名（RSS、站点地图、robots.txt、分享卡片都要用到绝对地址）。
export default defineConfig({
  site: 'https://imalpacat.github.io',
  base: '/',
  // 页面地址一律以 / 结尾：Markdown 里的相对链接（../../writing/x/）才总能解析对
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  server: { port: 4321 },
  integrations: [sitemap()],
  vite: {
    plugins: [siteFontsPlugin()],
  },
  markdown: {
    // 代码高亮在构建时算好，亮暗两套颜色都写进页面，跟着深浅色切换（见 styles/doc.css）
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
});
