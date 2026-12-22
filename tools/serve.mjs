// 给审图页和挑首图页用的极简服务器：仅监听本机 127.0.0.1。
// 审图页要读 tools/data/*.json，挑图页要改 src/site.config.ts，网站的开发服务器做不了，所以单独起一个。
// 用法：npm run pick（挑首图）或 npm run review（审图池），两个页面由同一个服务提供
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

const CONFIG = path.join(ROOT, 'src/site.config.ts');
const FIRST_LINE = /^( +firstId: )'([^']*)',$/gm;

/** 读出配置里的首图编号；找不到或不止一处就报错，绝不猜着改 */
function readFirst() {
  const text = fs.readFileSync(CONFIG, 'utf8');
  const found = [...text.matchAll(FIRST_LINE)];
  if (found.length !== 1) throw new Error(`src/site.config.ts 里应该正好有一行 firstId，现在有 ${found.length} 行`);
  return { text, id: found[0][2] };
}

function portraits() {
  const pool = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/art/pool.json'), 'utf8'));
  return pool.portrait
    .filter((x) => x.img)
    .map((x) => ({ ...x, kb: Math.round(fs.statSync(path.join(ROOT, 'public', x.img)).size / 1024) }));
}

async function api(req, res) {
  const send = (code, body) => res.writeHead(code, { 'content-type': TYPES['.json'] }).end(JSON.stringify(body));
  try {
    // 只认本页发来的请求，防止别的网页借浏览器改这里的文件
    if (req.headers.host !== `${HOST}:${PORT}`) return send(403, { error: '只接受本机页面的请求' });
    if (req.method === 'GET') return send(200, { first: readFirst().id, items: portraits() });
    if (req.method !== 'POST') return send(405, { error: '不支持的请求' });
    if (req.headers.origin !== `http://${HOST}:${PORT}`) return send(403, { error: '只接受本机页面的请求' });
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 1000) return send(413, { error: '请求太大' });
    }
    const { id } = JSON.parse(raw);
    if (id !== '' && !portraits().some((x) => x.id === id)) return send(400, { error: '图池里没有这张图' });
    fs.writeFileSync(
      CONFIG,
      readFirst().text.replace(FIRST_LINE, (_, head) => `${head}'${id}',`),
    );
    send(200, { first: id });
  } catch (e) {
    send(500, { error: e.message });
  }
}

http
  .createServer((req, res) => {
    if (req.url === '/api/first') {
      void api(req, res);
      return;
    }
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
  .listen(PORT, HOST, () => {
    console.log(`挑首图：http://${HOST}:${PORT}/tools/pick.html`);
    console.log(`审图池：http://${HOST}:${PORT}/tools/review.html`);
  });
