import http from 'node:http';
import { isRiteVideo, riteVideoResponse } from './rite-video.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHandler, seed } from './club.mjs';
import { getOfficialCalendar, supportedCalendarYears } from './calendar.mjs';
import { consoleResponse, pwaResponse, versionedHtml } from './pwa.mjs';

const root = dirname(fileURLToPath(import.meta.url));
export function createApp({ dataDir = process.env.DATA_DIR || resolve(root, 'data'), origin = process.env.PUBLIC_ORIGIN || '', setupToken = process.env.SETUP_TOKEN } = {}) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(resolve(dataDir, 'club.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  const adapter = {
    exec: sql => db.exec(sql), prepare: sql => db.prepare(sql),
    transaction(fn) {
      db.exec('BEGIN IMMEDIATE');
      try { const result = fn(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    }
  };
  if (!setupToken) {
    const file = resolve(dataDir, 'setup-token.txt');
    if (!existsSync(file)) writeFileSync(file, randomBytes(24).toString('hex'), { mode: 0o600 });
    setupToken = readFileSync(file, 'utf8').trim();
  }
  const readConsole = () => readFileSync(resolve(root, 'console.html'), 'utf8');
  const versionFiles = ['index.html', 'public/pwa.js', 'public/pwa.css', 'service-worker.js'];
  const localVersion = (html = readConsole()) => {
    const stylesAndScripts = versionFiles.map(name => readFileSync(resolve(root, name), 'utf8'));
    return createHash('sha256').update([html, ...stylesAndScripts].join('\n')).digest('hex').slice(0, 20);
  };
  const readHtml = name => versionedHtml(readFileSync(resolve(root, name), 'utf8'), localVersion());
  const snapshot = JSON.parse(readHtml('index.html').match(/id="snapshot">\s*([\s\S]*?)<\/script>/)[1]);
  const handler = createHandler({ db: adapter, initialState: seed(snapshot), setupToken, origin, readHtml });
  const bgNames = [
    'yunmeng-mountains-v1.webp', 'yunmeng-mountains-small-v1.webp',
    'yunmeng-dark-v1.jpg', 'yunmeng-dark-small-v1.jpg',
    'yunmeng-light-v1.jpg', 'yunmeng-light-small-v1.jpg',
    'yunmeng-dark-v1.webp', 'yunmeng-dark-small-v1.webp',
    'yunmeng-light-v1.webp', 'yunmeng-light-small-v1.webp'
  ];
  const backgrounds = new Map(bgNames.map(name => ['/assets/' + name, readFileSync(resolve(root, 'public/assets', name))]));
  const gateQr = readFileSync(resolve(root, 'public/gate-qr.png'));
  const swordQrJs = readFileSync(resolve(root, 'public/sword-qr.js'));
  const tailwindCssPath = resolve(root, 'public/tailwind.css');
  const tailwindCss = existsSync(tailwindCssPath) ? readFileSync(tailwindCssPath) : null;
  const publicAssets = new Map([
    ['/manifest.webmanifest', 'application/manifest+json'], ['/pwa.js', 'text/javascript; charset=utf-8'],
    ['/pwa.css', 'text/css; charset=utf-8'], ['/offline.html', 'text/html; charset=utf-8'],
    ['/favicon.svg', 'image/svg+xml'], ['/icons/apple-touch-icon.png', 'image/png'],
    ['/icons/app-192.png', 'image/png'], ['/icons/app-512.png', 'image/png'], ['/icons/app-maskable-512.png', 'image/png']
  ]);
  const vendorAssets = new Map([
    ['/vendor/react-18.3.1.production.min.js', 'text/javascript; charset=utf-8'],
    ['/vendor/react-dom-18.3.1.production.min.js', 'text/javascript; charset=utf-8'],
    ['/vendor/react-18.3.1.MIT.txt', 'text/plain; charset=utf-8'],
    ['/vendor/lucide-1.41.0.min.js', 'text/javascript; charset=utf-8'],
    ['/vendor/lucide-1.41.0.LICENSE.txt', 'text/plain; charset=utf-8'],
    ['/vendor/three-r128.min.js', 'text/javascript; charset=utf-8'],
    ['/vendor/three-r128.MIT.txt', 'text/plain; charset=utf-8'],
    ['/vendor/gsap-3.12.5.min.js', 'text/javascript; charset=utf-8'],
    ['/vendor/gsap-3.12.5.NOTICE.txt', 'text/plain; charset=utf-8'],
    ['/vendor/jsqr-1.4.0.js', 'text/javascript; charset=utf-8'],
    ['/vendor/jsqr-1.4.0.LICENSE.txt', 'text/plain; charset=utf-8'],
    ['/vendor/tailwindcss-3.4.17.MIT.txt', 'text/plain; charset=utf-8']
  ]);
  const server = http.createServer(async (req, res) => {
    req.setEncoding('utf8');
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/console.html' && ['GET', 'HEAD'].includes(req.method)) {
      const html = readConsole();
      const response = consoleResponse(new Request(url, { method: req.method, headers: req.headers }), localVersion(html), () => html);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(await response.text());
    }
    const pwa = ['/app-version.json', '/sw.js'].includes(url.pathname)
      ? pwaResponse(new Request(url, { method: req.method }), localVersion(), readFileSync(resolve(root, 'service-worker.js'), 'utf8')) : null;
    if (pwa) {
      res.writeHead(pwa.status, Object.fromEntries(pwa.headers));
      return res.end(Buffer.from(await pwa.arrayBuffer()));
    }
    if (isRiteVideo(url.pathname) && ['GET', 'HEAD'].includes(req.method)) {
      const bytes = readFileSync(resolve(root, 'public' + url.pathname));
      const response = riteVideoResponse(bytes, req.method, req.headers.range);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
    }
    const vendorType = vendorAssets.get(url.pathname);
    const assetType = vendorType || publicAssets.get(url.pathname);
    if (assetType) {
      if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
      const content = readFileSync(resolve(root, 'public' + url.pathname));
      res.writeHead(200, { 'Content-Type': assetType, 'Content-Length': content.length, 'X-Content-Type-Options': 'nosniff',
        'Cache-Control': vendorType ? 'public, max-age=31536000, immutable' : 'no-cache' });
      return res.end(req.method === 'HEAD' ? undefined : content);
    }
    if (url.pathname === '/tailwind.css' && tailwindCss) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Content-Length': tailwindCss.length,
        'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      return res.end(req.method === 'HEAD' ? undefined : tailwindCss);
    }
    if (url.pathname === '/sword-qr.js') {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Content-Length': swordQrJs.length,
        'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      return res.end(req.method === 'HEAD' ? undefined : swordQrJs);
    }
    if (backgrounds.has(url.pathname)) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
      }
      const image = backgrounds.get(url.pathname);
      const ct = url.pathname.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      res.writeHead(200, { 'Content-Type': ct, 'Content-Length': image.length,
        'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
      return res.end(req.method === 'HEAD' ? undefined : image);
    }
    if (url.pathname === '/gate-qr.png') {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': gateQr.length,
        'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      return res.end(req.method === 'HEAD' ? undefined : gateQr);
    }
    if (url.pathname !== '/api/calendar') return handler(req, res);
    const year = Number(url.searchParams.get('year'));
    try {
      if (req.method !== 'GET') throw Object.assign(new Error('僅支援讀取行事曆'), { status: 405 });
      if (!supportedCalendarYears().includes(year)) throw Object.assign(new Error('此年度的行政院行事曆尚未公布'), { status: 404 });
      const body = JSON.stringify(await getOfficialCalendar(year));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      res.end(body);
    } catch (error) {
      res.writeHead(error.status || 502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: error.message, supportedYears: supportedCalendarYears() }));
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const app = createApp();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log(`落雲宗羽球團：http://localhost:${port}　管理後台：/console.html`);
    console.log('首次使用請讀取 data/setup-token.txt（或 SETUP_TOKEN）並在後台建立掌門帳號。');
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.close());
}
