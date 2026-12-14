import { defineConfig } from 'vitest/config';

// 单元测试：只测不碰页面的纯计算和内容文件，跑在 Node 里，几百毫秒跑完。浏览器里的行为交给 Playwright。
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'] },
});
