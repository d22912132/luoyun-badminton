// 只提供已發布的開場影片，與本機檔案及 Workers 靜態資產共用。
export function isRiteVideo(path) {
  return path === '/assets/rite-nine-tall-v1.mp4' || path === '/assets/rite-nine-wide-v1.mp4';
}

export function riteVideoResponse(bytes, method, range) {
  const size = bytes.byteLength;
  const headers = {
    'Content-Type': 'video/mp4',
    'Cache-Control': 'public, max-age=31536000, immutable, no-transform',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': String(size)
  };
  if (method === 'HEAD') return new Response(null, { headers });

  // 只處理單一區間，其他格式回傳完整檔案。
  const match = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!match || (!match[1] && !match[2])) return new Response(bytes, { headers });
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (start > end) {
    headers['Content-Range'] = 'bytes */' + size;
    headers['Content-Length'] = '0';
    return new Response(null, { status: 416, headers });
  }
  headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
  headers['Content-Length'] = String(end - start + 1);
  return new Response(bytes.subarray(start, end + 1), { status: 206, headers });
}
