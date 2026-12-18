import { defineConfig, devices } from '@playwright/test';

// 浏览器测试的配置。默认先构建再启动预览；CI 中若已复用上一阶段的 dist 产物，可设 SKIP_BUILD=1 跳过重复构建。
const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4322/';
const webServerCommand = process.env.SKIP_BUILD === '1' ? 'npm run preview' : 'npm run build && npm run preview';

const projects = [
  {
    name: 'desktop',
    use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  },
  { name: 'mobile', use: { ...devices['Pixel 7'], deviceScaleFactor: 1 } },
  {
    name: 'android-landscape',
    testMatch: ['e2e/touch.spec.ts'],
    use: { ...devices['Pixel 7 landscape'] },
  },
  {
    name: 'firefox',
    testMatch: ['e2e/home.spec.ts', 'e2e/a11y.spec.ts', 'e2e/extras.spec.ts'],
    use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  },
];

// CI 镜像内置全部三大引擎，始终加跑 WebKit 以覆盖 Tier 3 兜底液态玻璃；本机可通过 TEST_WEBKIT=1 开启
if (process.env.CI || process.env.TEST_WEBKIT === '1') {
  for (const name of ['iPhone 13', 'iPhone 13 landscape', 'iPad Pro 11', 'iPad Pro 11 landscape']) {
    projects.push({ name, testMatch: ['e2e/touch.spec.ts'], use: { ...devices[name] } });
  }
  projects.push({
    name: 'webkit',
    testMatch: ['e2e/home.spec.ts', 'e2e/extras.spec.ts'],
    use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  });
}

export default defineConfig({
  testDir: 'tests',
  testMatch: ['e2e/**/*.spec.ts'],
  fullyParallel: true,
  workers: process.env.CI ? undefined : 4,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: BASE_URL, trace: 'retain-on-failure' },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: webServerCommand,
        url: BASE_URL,
        reuseExistingServer: false,
        timeout: 180_000,
      },
  projects,
});
