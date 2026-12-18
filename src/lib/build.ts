import { execFileSync } from 'node:child_process';

function revision() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'local';
  }
}

// 只在 Astro 构建时读取一次，浏览器不需要请求 GitHub。
export const buildVersion = `${revision()} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
