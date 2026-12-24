import { isRiteVideo, riteVideoResponse } from './rite-video.mjs';
import { DurableObject } from 'cloudflare:workers';
import { createHandler, seed, shortLink } from './club.mjs';
import { getOfficialCalendar, supportedCalendarYears } from './calendar.mjs';
import indexHtml from './index.html';
import consoleHtml from './console.html';
import serviceWorker from './service-worker.js';
import { consoleResponse, liveHtml, liveHtmlHeaders as headers, pwaResponse, versionedHtml } from './pwa.mjs';

const snapshot = JSON.parse(indexHtml.match(/id="snapshot">\s*([\s\S]*?)<\/script>/)[1]);

function serveConsole(request, version) {
  const response = consoleResponse(request, version, () => consoleHtml);
  response.headers.set('Vary', 'Accept-Encoding');
  // Compress full responses here so edge transformations cannot drop the validator.
  const accepted = request.cf ? request.cf.clientAcceptEncoding || '' : request.headers.get('Accept-Encoding') || '';
  const gzip = accepted.match(/(?:^|,)\s*gzip(?:\s*;\s*q=(\d(?:\.\d*)?))?\s*(?=,|$)/i);
  if (response.status !== 200 || !gzip || Number(gzip[1]) === 0) return response;
  response.headers.set('Content-Encoding', 'gzip');
  return new Response(response.body?.pipeThrough(new CompressionStream('gzip')) ?? null,
    { headers: response.headers, encodeBody: 'manual' });
}

export class Club extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // The same transactional domain code runs locally and in Cloudflare's SQLite storage.
    const db = {
      exec: sql => ctx.storage.sql.exec(sql),
      prepare: sql => ({
        get: (...params) => ctx.storage.sql.exec(sql, ...params).toArray()[0],
        run: (...params) => ctx.storage.sql.exec(sql, ...params).toArray()
      }),
      transaction: fn => ctx.storage.transactionSync(fn)
    };
    this.handler = createHandler({ db, initialState: seed(snapshot), setupToken: env.SETUP_TOKEN,
      secureCookies: true, readHtml: () => '' });
  }
  async fetch(request) {
    const url = new URL(request.url);
    const req = {
      method: request.method, url: url.pathname + url.search, origin: url.origin,
      headers: Object.fromEntries(request.headers),
      socket: { remoteAddress: request.headers.get('CF-Connecting-IP') || 'local' },
      async *[Symbol.asyncIterator]() {
        if (!request.body) return;
        const reader = request.body.getReader();
        const decoder = new TextDecoder();
        try {
          while (true) {
            const { value, done } = await reader.read(); if (done) break;
            yield decoder.decode(value, { stream: true });
          }
          yield decoder.decode();
        } finally { await reader.cancel(); reader.releaseLock(); }
      }
    };
    const outgoing = new Headers(); let status = 200, output;
    const res = {
      headersSent: false,
      setHeader: (key, value) => outgoing.set(key, value),
      writeHead(code, values) { status = code; for (const [key, value] of Object.entries(values)) outgoing.set(key, value); },
      end(body) { output = body; this.headersSent = true; }
    };
    await this.handler(req, res);
    return new Response(output, { status, headers: outgoing });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    const version = env.APP_VERSION?.id || 'development';
    const pwa = pwaResponse(request, version, serviceWorker);
    if (pwa) return pwa;
    if (path === '/api/calendar') {
      if (request.method !== 'GET') return Response.json({ error: '僅支援讀取行事曆' }, { status: 405 });
      const year = Number(url.searchParams.get('year'));
      if (!supportedCalendarYears().includes(year)) return Response.json({ error: '此年度的行政院行事曆尚未公布', supportedYears: supportedCalendarYears() }, { status: 404 });
      try {
        return Response.json(await getOfficialCalendar(year), { headers: { 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
      } catch (error) { return Response.json({ error: error.message }, { status: error.status || 502 }); }
    }
    if (path.startsWith('/api/') || shortLink.test(path)) return env.CLUB.get(env.CLUB.idFromName('luoyun')).fetch(request);
    if (path === '/health') return Response.json({ ok: true });
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });
    // 排位功能暫停公開，舊書籤一併導回佈告，保留程式與資料供後續開發。
    if (path === '/' || path === '/index.html' || path === '/board.html' || path === '/court.html') return new Response(null, { status: 307, headers: { ...headers, Location: '/console.html' } });
    if (path === '/console.html') return serveConsole(request, version);
    if (path === '/rite.html') {
      return new Response(request.method === 'HEAD' ? null : liveHtml(versionedHtml(indexHtml, version)), { headers });
    }
    if (isRiteVideo(path)) {
      // 資產服務可能忽略 Range，播放器首次要求的兩個位元組也必須正確回傳。
      const asset = await env.ASSETS.fetch(new Request(request.url));
      if (!asset.ok) return asset;
      return riteVideoResponse(new Uint8Array(await asset.arrayBuffer()), request.method, request.headers.get('Range'));
    }
    if (env.ASSETS) {
      const res = await env.ASSETS.fetch(request);
      if (res.status !== 404) return res;
    }
    return new Response('找不到頁面', { status: 404 });
  }
};
