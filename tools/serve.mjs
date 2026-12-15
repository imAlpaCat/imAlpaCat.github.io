// 给审图页用的极简静态服务器：仅监听本机 127.0.0.1，打开 http://127.0.0.1:5178/tools/review.html。
// 审图页要读 tools/data/*.json，网站的开发服务器不会提供这些文件，所以单独起一个。
// 用法：npm run review
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 5178);
const HOST = '127.0.0.1';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

http
  .createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', `http://${HOST}`).pathname);
    } catch {
      res.writeHead(400).end('bad request');
      return;
    }
    const file = path.join(ROOT, pathname);
    // 只允许读仓库里的文件
    if (!file.startsWith(ROOT + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (err, body) => {
      if (err) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
    });
  })
  .listen(PORT, HOST, () => console.log(`审图页：http://${HOST}:${PORT}/tools/review.html`));
