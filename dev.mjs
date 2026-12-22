// The whole site on your own computer: npm install, then npm run dev
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const root = path.resolve('public'), port = +process.env.PORT || 3000;
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`), api = url.pathname.match(/^\/api\/(now|live|flow)$/);
  if (api) { const r = await (await import(`./api/${api[1]}.js`)).GET(new Request(url)); res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(Buffer.from(await r.arrayBuffer())); }
  const file = path.join(root, path.normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Swell Street is on http://localhost:${port}`));
