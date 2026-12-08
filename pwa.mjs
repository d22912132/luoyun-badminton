export function versionedHtml(html, version) {
  return html.replace('<meta name="app-version" content="development">',
    '<meta name="app-version" content="' + version + '">')
    .replace('src="/pwa.js"', 'src="/pwa.js?v=' + encodeURIComponent(version) + '"');
}

export const liveHtmlHeaders = {
  'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin'
};

export function liveHtml(html) {
  return html.replace('<head>', '<head><meta name="club-live" content="true">')
    .replace(/(<script type="application\/json" id="snapshot">)[\s\S]*?(<\/script>)/, '$1{}$2');
}

export function consoleResponse(request, version, readHtml) {
  const tag = '"console-' + version + '"';
  // Cloudflare regenerates HTML in transit unless transformations are disabled.
  const headers = { ...liveHtmlHeaders, 'Cache-Control': 'private, no-cache, no-transform', ETag: 'W/' + tag };
  const validator = request.headers.get('If-None-Match')?.trim();
  // 比對弱 ETag，保留引號內的逗號。
  const matches = validator === '*' || validator?.match(/(?:W\/)?"[^"]*"/g)
    ?.some(candidate => candidate.replace(/^W\//, '') === tag);
  if (matches) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : liveHtml(versionedHtml(readHtml(), version)), { headers });
}

export function pwaResponse(request, version, serviceWorker) {
  const path = new URL(request.url).pathname;
  if (!['/app-version.json', '/sw.js'].includes(path)) return null;
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  const body = path === '/sw.js'
    ? serviceWorker.replace('__LUOYUN_VERSION__', version)
    : JSON.stringify({ version });
  return new Response(request.method === 'HEAD' ? null : body, { headers: {
    ...headers, 'Content-Type': path === '/sw.js' ? 'text/javascript; charset=utf-8' : 'application/json; charset=utf-8'
  } });
}
