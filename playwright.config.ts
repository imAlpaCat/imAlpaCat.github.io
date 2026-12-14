import { defineConfig, devices } from '@playwright/test';

// 浏览器测试的配置。被测地址默认是 `npm run preview` 起的本地服务器（构建产物），
// 也可以用环境变量 BASE_URL 指到别处（比如对照旧版时指向旧版的静态服务器）。
const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4321/personal-site/';

export default defineConfig({
  testDir: 'tests',
  testMatch: ['e2e/**/*.spec.ts', 'visual/**/*.spec.ts'],
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{projectName}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // 页面字体目前来自 Google Fonts，网络偶尔超时；失败的测试自动重来一次（第 2 阶段改成随站打包字体后去掉）
  retries: 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  expect: {
    // 画布上的点阵是抗锯齿绘制的，不同机器的 GPU 栅格化会有零星像素差；超过 0.2% 才算视觉变化
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide' },
  },
  use: { baseURL: BASE_URL, trace: 'retain-on-failure' },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm run build && npm run preview',
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'], deviceScaleFactor: 1 } },
  ],
});
