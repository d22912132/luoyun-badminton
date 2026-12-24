import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, readFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createApp } from '../server.mjs';

test('shared club: authentication, permissions, persistence, validation and conflicts', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'luoyun-test-'));
  let app = createApp({ dataDir: directory, setupToken: 'test-setup-token' });
  await new Promise(done => app.listen(0, '127.0.0.1', done));
  let base = 'http://127.0.0.1:' + app.address().port, ownerCookie = '', elderCookie = '', state;
  const close = () => new Promise(done => app.close(done));
  t.after(async () => {
    await close();
    const actual = realpathSync(directory);
    assert.ok(actual.startsWith(resolve(tmpdir()) + '\\luoyun-test-') || actual.startsWith(resolve(tmpdir()) + '/luoyun-test-'));
    rmSync(actual, { recursive: true });
  });
  async function request(path, body, cookie = ownerCookie, origin = base) {
    const res = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie') };
  }
  async function act(action, payload = {}, cookie = ownerCookie, expected = 200) {
    const res = await request('/api/action', { version: state.version, action, ...payload }, cookie);
    assert.equal(res.status, expected, JSON.stringify(res.body));
    if (res.status === 200) state = res.body;
    return res;
  }
  const owner = { account: 'owner', name: '測試掌門', pin: 'Owner-test-982!', token: 'test-setup-token' };

  await t.test('public output is sanitized and admin data is protected', async () => {
    assert.equal((await request('/api/state', undefined, '')).status, 401);
    const res = await request('/api/public', undefined, '');
    assert.equal(res.status, 200); assert.ok(res.body.events[0].roster.length > 0);
    for (const row of res.body.events[0].roster) assert.deepEqual(Object.keys(row).sort(), ['gender', 'isMember', 'level', 'nickname', 'status']);
    assert.equal(res.body.admins, undefined); assert.equal(res.body.logs, undefined);
    const root = await fetch(base + '/', { redirect: 'manual' });
    assert.equal(root.status, 307); assert.equal(root.headers.get('location'), '/console.html');
    const html = await fetch(base + '/console.html'); assert.match(await html.text(), /name="club-live"/);
    const board = await fetch(base + '/board.html', { redirect: 'manual' });
    assert.equal(board.status, 307);
    assert.equal(board.headers.get('location'), '/console.html');
    assert.equal((await fetch(base + '/data/club.sqlite')).status, 404);
    assert.equal((await fetch(base + '/server.mjs')).status, 404);
  });
  await t.test('前端產生的短網址轉到完整活動網址，尾字 g 直接出示門禁', async () => {
    const source = readFileSync(new URL('../console.html', import.meta.url), 'utf8').match(/  function eventLink\(.*\r?\n/)[0];
    const eventLink = new Function('location', source + 'return eventLink;')({ origin: base });
    const go = async (url, method = 'GET') => { const res = await fetch(url, { method, redirect: 'manual' }); return [res.status, res.headers.get('location')]; };
    for (const ev of (await request('/api/public', undefined, '')).body.events) {
      assert.deepEqual(await go(eventLink(ev)), [307, '/console.html?event=' + ev.id]);
      assert.deepEqual(await go(eventLink(ev, true), 'HEAD'), [307, '/console.html?event=' + ev.id + '&gate=1']);
    }
    assert.deepEqual(await go(base + '/000000g'), [307, '/console.html?event=000000&gate=1'], '查無活動也轉過去，由頁面說明');
    for (const path of ['/c3239', '/c32394x', '/C32394', '/c32394/g']) assert.equal((await go(base + path))[0], 404, path);
    assert.equal((await go(base + '/000000', 'POST'))[0], 405);
  });
  await t.test('管理頁重新驗證回傳 304，敏感資料與版本檔維持禁止快取', async () => {
    const path = base + '/console.html?tab=members';
    const first = await fetch(path);
    const versionResponse = await fetch(base + '/app-version.json');
    const { version } = await versionResponse.json();
    const tag = first.headers.get('etag');
    assert.equal(first.status, 200);
    assert.equal(tag, 'W/"console-' + version + '"');
    assert.equal(first.headers.get('cache-control'), 'private, no-cache, no-transform');
    assert.match(await first.text(), /<meta name="club-live" content="true">/);
    for (const method of ['GET', 'HEAD']) {
      const same = await fetch(path, { method, headers: { 'If-None-Match': tag } });
      assert.equal(same.status, 304);
      assert.equal(same.headers.get('etag'), tag);
      assert.equal(await same.text(), '');
    }
    const stale = await fetch(path, { headers: { 'If-None-Match': '"console-previous"' } });
    assert.equal(stale.status, 200);
    assert.ok((await stale.text()).includes('content="' + version + '"'));
    assert.equal(versionResponse.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(base + '/api/public')).headers.get('cache-control'), 'no-store');
    const rite = await fetch(base + '/rite.html');
    assert.equal(rite.headers.get('cache-control'), 'no-store');
    assert.match(await rite.text(), /<script type="application\/json" id="snapshot">\{\}<\/script>/);
  });
  await t.test('九劍破界兩種構圖均支援 2.5 秒播放、探測與分段讀取', async () => {
    for (const orientation of ['tall', 'wide']) {
      const path = '/assets/rite-nine-' + orientation + '-v1.mp4';
      const bytes = readFileSync(new URL('../public' + path, import.meta.url));
      assert.equal(bytes.toString('ascii', 4, 8), 'ftyp');
      const header = bytes.indexOf('mvhd');
      assert.ok(header > 0 && header < bytes.indexOf('mdat'), '影片資訊應置於檔案前方');
      assert.equal(bytes[header + 4], 0);
      assert.equal(bytes.readUInt32BE(header + 20) / bytes.readUInt32BE(header + 16), 2.5);
      const head = await fetch(base + path, { method: 'HEAD' });
      assert.equal(head.headers.get('content-type'), 'video/mp4');
      assert.equal(head.headers.get('accept-ranges'), 'bytes');
      assert.match(head.headers.get('cache-control'), /immutable/);
      assert.equal(Number(head.headers.get('content-length')), bytes.length);
      for (const [range, first, last] of [['0-1', 0, 1], ['-4', bytes.length - 4, bytes.length - 1], ['128-', 128, bytes.length - 1]]) {
        const result = await fetch(base + path, { headers: { Range: 'bytes=' + range } });
        assert.equal(result.status, 206);
        assert.equal(result.headers.get('content-range'), 'bytes ' + first + '-' + last + '/' + bytes.length);
        assert.deepEqual(Buffer.from(await result.arrayBuffer()), bytes.subarray(first, last + 1));
      }
      const pastEnd = await fetch(base + path, { headers: { Range: 'bytes=' + bytes.length + '-' } });
      assert.equal(pastEnd.status, 416);
      assert.equal(pastEnd.headers.get('content-range'), 'bytes */' + bytes.length);
    }
  });
  await t.test('background assets support GET and HEAD without exposing other files', async () => {
    for (const name of ['yunmeng-mountains-v1.webp', 'yunmeng-mountains-small-v1.webp',
        'yunmeng-dark-v1.jpg', 'yunmeng-dark-small-v1.jpg',
        'yunmeng-light-v1.jpg', 'yunmeng-light-small-v1.jpg',
        'yunmeng-dark-v1.webp', 'yunmeng-light-small-v1.webp']) {
      const path = '/assets/' + name;
      const image = await fetch(base + path);
      assert.equal(image.status, 200);
      const expectedType = name.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      assert.equal(image.headers.get('content-type'), expectedType);
      assert.match(image.headers.get('cache-control'), /immutable/);
      const bytes = Buffer.from(await image.arrayBuffer());
      if (name.endsWith('.webp')) {
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      } else {
        assert.equal(bytes[0], 0xFF, 'JPEG SOI marker byte 1');
        assert.equal(bytes[1], 0xD8, 'JPEG SOI marker byte 2');
      }
      const head = await fetch(base + path, { method: 'HEAD' });
      assert.equal(head.status, 200);
      assert.equal(Number(head.headers.get('content-length')), bytes.length);
      assert.equal((await head.arrayBuffer()).byteLength, 0);
      assert.equal((await fetch(base + path, { method: 'POST' })).status, 405);
    }
    const css = await fetch(base + '/tailwind.css');
    assert.equal(css.status, 200);
    assert.equal(css.headers.get('content-type'), 'text/css; charset=utf-8');
    assert.equal((await fetch(base + '/assets/server.mjs')).status, 404);
    const gateQr = await fetch(base + '/gate-qr.png');
    assert.equal(gateQr.status, 200);
    assert.equal(gateQr.headers.get('content-type'), 'image/png');
    const gateQrBytes = Buffer.from(await gateQr.arrayBuffer());
    assert.equal(gateQrBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const gateQrHead = await fetch(base + '/gate-qr.png', { method: 'HEAD' });
    assert.equal(gateQrHead.status, 200);
    assert.equal(Number(gateQrHead.headers.get('content-length')), gateQrBytes.length);
    assert.equal((await fetch(base + '/gate-qr.png', { method: 'POST' })).status, 405);
    const swordQr = await fetch(base + '/sword-qr.js');
    assert.equal(swordQr.status, 200);
    assert.equal(swordQr.headers.get('content-type'), 'text/javascript; charset=utf-8');
    assert.ok((await swordQr.text()).includes('root.SwordQR'), '飛劍劍陣模組要能載入');
  });
  await t.test('已下架的展示頁、樣式與兩張舊門禁 QR 圖不公開', async () => {
    const retired = ['/demo-tabs', '/demo-tabs.html', '/demo-tailwind.css', '/qrcode_20260925.png', '/qrcode_20260928.png'];
    for (const path of retired) {
      assert.equal((await fetch(base + path, { redirect: 'manual' })).status, 404, path);
    }
    assert.equal((await fetch(base + '/vendor/tailwindcss-3.4.17.MIT.txt')).status, 200);
  });
  await t.test('管理頁依序載入本站 React 與 Lucide，並延遲載入本站動畫與 QR 依賴', async () => {
    const packages = [
      ['/vendor/react-18.3.1.production.min.js', 'd949f1c3687aedadcedac85261865f29b17cd273997e7f6b2bfc53b2f9d4c4dd'],
      ['/vendor/react-dom-18.3.1.production.min.js', '35f4f974f4b2bcd44da73963347f8952e341f83909e4498227d4e26b98f66f0d'],
      ['/vendor/lucide-1.41.0.min.js', 'fc3ec2766fddfbe26905acbd3a46e2bad7a8f8ac7ef5f30e3707b5abb750cf9a']
    ];
    const html = await (await fetch(base + '/console.html')).text();
    const scripts = [...html.matchAll(/<script\s+(?:defer\s+)?src="([^"]*(?:react(?:-dom)?(?:-[\d.]+)?\.production|lucide(?:-[\d.]+)?)\.min\.js)"/g)].map(match => match[1]);
    assert.deepEqual(scripts, packages.map(([path]) => path));
    const motionPackages = [
      ['/vendor/three-r128.min.js', '9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2'],
      ['/vendor/gsap-3.12.5.min.js', '28033e449a31ebcc396e5be8b13b63152bf03094288fb5867034321927bce087'],
      ['/vendor/jsqr-1.4.0.js', 'bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859']
    ];
    for (const [path] of motionPackages.slice(0, 2)) {
      assert.ok(html.includes("loadScriptOnce('" + path + "')"));
    }
    const qrScriptUrl = html.match(/<script defer src="([^"]*sword-qr[.]js[?][^"]+)"/)?.[1];
    assert.ok(qrScriptUrl);
    const qrScript = await fetch(base + qrScriptUrl);
    assert.equal(qrScript.status, 200);
    assert.ok((await qrScript.text()).includes("JSQR_SRC = '" + motionPackages[2][0] + "'"));
    for (const [path, digest] of [...packages, ...motionPackages]) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /javascript/);
      assert.match(response.headers.get('cache-control'), /immutable/);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(createHash('sha256').update(bytes).digest('hex'), digest);
      const head = await fetch(base + path, { method: 'HEAD' });
      assert.equal(head.status, 200);
      assert.equal(Number(head.headers.get('content-length')), bytes.length);
      assert.equal(await head.text(), '');
    }
    const license = await fetch(base + '/vendor/react-18.3.1.MIT.txt');
    assert.equal(license.status, 200);
    assert.match(await license.text(), /MIT License/);
    const lucideLicense = await fetch(base + '/vendor/lucide-1.41.0.LICENSE.txt');
    assert.equal(lucideLicense.status, 200);
    const licenseText = await lucideLicense.text();
    assert.match(licenseText, /ISC License/);
    assert.match(licenseText, /MIT License/);
  });
  await t.test('first setup requires a secret and secure password; no second setup', async () => {
    assert.equal((await request('/api/setup', { ...owner, token: 'wrong' })).status, 403);
    assert.equal((await request('/api/setup', { ...owner, pin: '123' })).status, 400);
    const res = await request('/api/setup', { ...owner, rememberDevice: true });
    assert.equal(res.status, 200); assert.match(res.cookie, /HttpOnly; SameSite=Strict/);
    assert.match(res.cookie, /Max-Age=43200(?:;|$)/);
    ownerCookie = res.cookie.split(';')[0];
    state = (await request('/api/state')).body;
    assert.equal(state.admins.length, 1);
    assert.equal((await request('/api/setup', { ...owner, account: 'nobody' })).status, 404);
    assert.doesNotMatch(JSON.stringify(state), /Owner-test|"pin"|"hash"/);
  });
  await t.test('same-origin writes required and invalid passwords rejected', async () => {
    assert.equal((await request('/api/login', owner, '', 'https://evil.example')).status, 403);
    assert.equal((await request('/api/login', { account: 'owner', pin: 'wrong' }, '')).status, 401);
  });
  let memberId, eventId, elderId, venueId;
  await t.test('member creation, duplicate validation and event limits', async () => {
    memberId = (await act('saveMember', { row: { nickname: '測試弟子', gender: 'female', level: 5, referrer: '私人備註' } })).body.resultId;
    await act('saveMember', { row: { nickname: '測試弟子', gender: 'female', level: 5 } }, ownerCookie, 400);
    await act('saveMember', { row: { nickname: 'bad', gender: 'female', level: 11 } }, ownerCookie, 400);
    const tribulationId = (await act('saveMember', { row: { nickname: '渡劫測試', gender: 'male', level: 10 } })).body.resultId;
    assert.equal(state.members.find(m => m.id === tribulationId).level, 10);
    const row = { title: '測試活動', date: '2099-09-30', dateText: '9/30 (三)', startTime: '10:00', endTime: '12:00', place: '測試場館', courts: 2, fee: 200, note: '' };
    await act('saveEvent', { row: { ...row, courts: -1 } }, ownerCookie, 400);
    await act('saveEvent', { row: { ...row, courts: 1.5 } }, ownerCookie, 400);
    await act('saveEvent', { row: { ...row, endTime: '09:00' } }, ownerCookie, 400);
    await act('saveEvent', { row: { ...row, date: '2026-02-31' } }, ownerCookie, 400);
    eventId = (await act('saveEvent', { row })).body.resultId;
    assert.equal(state.events.find(e => e.id === eventId).date, '2099-09-30');
  });
  await t.test('venue presets and the public page remains read-only', async () => {
    venueId = (await act('saveVenue', { row: { name: '測試仙山球館', address: '測試路 1 號', mapUrl: 'https://maps.google.com/?q=test', parking: '地下停車場', facilities: '飲水機', gateQr: 'data:image/webp;base64,venueqr', defaultCourts: 3, defaultFee: 180, note: '二樓集合' } })).body.resultId;
    const ev = state.events.find(e => e.id === eventId);
    await act('saveEvent', { id: eventId, row: { ...ev, venueId, place: '測試仙山球館（測試路 1 號）', signupDeadline: '2099-09-29T23:59' } });
    const signup = { eventId, nickname: '訪客小羽', gender: 'female', level: 3, status: 'maybe', note: '朋友介紹' };
    assert.equal((await request('/api/intent', signup, '')).status, 403);
    state = (await request('/api/state')).body;
    assert.equal(state.intents.length, 0);
    assert.equal(state.events.find(e => e.id === eventId).roster.some(r => r.nickname === '訪客小羽'), false);
    const pub = (await request('/api/public', undefined, '')).body;
    const publicEvent = pub.events.find(e => e.id === eventId);
    assert.equal(publicEvent.venue.address, '測試路 1 號');
    state = (await request('/api/state')).body;
    assert.equal(state.venues.find(v => v.id === venueId).gateQr, 'data:image/webp;base64,venueqr', '場館門禁圖要存得住');
    assert.equal(publicEvent.venue.gateQr, undefined, '場館門禁圖不可以出現在公開資料（公開只走活動那份，才吃得到 3 天過期）');
    assert.equal(publicEvent.pendingCount, undefined); assert.equal(pub.intents, undefined);
  });
  await t.test('roster update reaches public output and preserves linked identities', async () => {
    await act('writeRoster', { id: eventId, roster: [{ rid: 'r-test', memberId, nickname: '偽造名稱', gender: 'male', level: 1, status: 'going' }] });
    const pub = (await request('/api/public')).body.events.find(e => e.title === '測試活動');
    assert.equal(pub.roster[0].nickname, '測試弟子'); assert.equal(pub.roster[0].referrer, undefined);
    assert.equal(pub.roster[0].isMember, true);
    assert.equal(pub.roster[0].memberId, undefined);
    const ev = state.events.find(e => e.id === eventId);
    await act('writeRoster', { id: eventId, roster: [...ev.roster, { ...ev.roster[0], rid: 'another' }] }, ownerCookie, 400);
    await act('writeRoster', { id: eventId, roster: [{ ...ev.roster[0], status: 'bad' }] }, ownerCookie, 400);
  });
  await t.test('roster audit records server-verified additions, removals, status and field changes atomically', async () => {
    const original = structuredClone(state.events.find(e => e.id === eventId).roster);
    const guest = { rid: 'audit-guest', nickname: '紀錄甲', gender: 'female', level: 3, status: 'maybe' };
    await act('writeRoster', { id: eventId, roster: [...original, guest], logDetail: '偽造細節', who: 'hacker' });
    assert.equal(state.logs[0].act, '更新陣列'); assert.equal(state.logs[0].who, owner.account);
    assert.equal(state.logs[0].target, '測試活動'); assert.ok(Number.isFinite(Date.parse(state.logs[0].t)));
    assert.equal(state.logs[0].detail, '新增：紀錄甲（觀望）');
    assert.deepEqual(state.rosterNotice, { first: '新增：紀錄甲（觀望）', count: 1 });
    await act('writeRoster', { id: eventId, roster: [{ ...original[0], nickname: '偽造名稱', status: 'wait' },
      { ...guest, rid: 'audit-next', nickname: '紀錄乙', status: 'going' }] });
    assert.deepEqual(state.rosterNotice, { first: '移除：紀錄甲（觀望）', count: 3 });
    assert.equal(state.logs[0].detail, '移除：紀錄甲（觀望）\n狀態：測試弟子（入陣 → 候補）\n新增：紀錄乙（入陣）');
    let roster = state.events.find(e => e.id === eventId).roster;
    await act('writeRoster', { id: eventId, roster });
    assert.equal(state.logs[0].detail, '名單未變更');
    await act('writeRoster', { id: eventId, roster: [...roster].reverse() });
    assert.equal(state.logs[0].detail, '調整名單順序');
    roster = state.events.find(e => e.id === eventId).roster;
    await act('writeRoster', { id: eventId, roster: roster.map(r => r.rid === 'audit-next'
      ? { ...r, nickname: '紀錄丙', gender: 'male', level: 6, referrer: '兩行\n備註', status: 'maybe' } : r) });
    assert.equal(state.logs[0].detail, '狀態：紀錄丙（入陣 → 觀望）\n修改：紀錄丙（暱稱：紀錄乙 → 紀錄丙；性別：女 → 男；程度：3 → 6；備註："" → "兩行\\n備註"）');
    const before = structuredClone(state);
    await act('writeRoster', { id: eventId, roster: [{ ...guest, status: 'invalid' }] }, ownerCookie, 400);
    const conflict = await request('/api/action', { action: 'writeRoster', version: state.version - 1, id: eventId, roster: [] });
    assert.equal(conflict.status, 409);
    const unchanged = (await request('/api/state')).body;
    assert.deepEqual(unchanged.logs, before.logs); assert.equal(unchanged.version, before.version);
    assert.deepEqual(unchanged.events.find(e => e.id === eventId).roster, before.events.find(e => e.id === eventId).roster);
    await act('writeRoster', { id: eventId, roster: Array.from({ length: 500 }, (_, i) => ({ ...guest, rid: 'bulk-' + i, nickname: '批次道友' + i })) });
    assert.equal(state.logs[0].detail.split('\n').filter(s => s.startsWith('新增：')).length, 500);
    assert.match(state.logs[0].detail, /新增：批次道友499（觀望）/);
    await act('writeRoster', { id: eventId, roster: original });
    assert.equal(state.logs[0].detail.split('\n').filter(s => s.startsWith('移除：')).length, 500);
    assert.match(state.logs[0].detail, /移除：批次道友499（觀望）/);
    assert.equal((await request('/api/public', undefined, '')).body.logs, undefined);
  });
  await t.test('gateQr and lineup actions work and appear in publicData', async () => {
    const ev = state.events.find(e => e.id === eventId);
    await act('saveEvent', { id: eventId, row: { ...ev, gateQr: 'data:image/webp;base64,mockqr', gateQrFrom: '2000-01-01', gateQrDate: '2099/09/30' } });
    
    // Atomic callLineup with courtNum and lineup (and startedAt conversion)
    const startTimeNum = Date.now() - 5000;
    await act('callLineup', { id: eventId, row: {
      courtNum: 1,
      lineup: {
        courts: [{ courtNum: 1, status: 'waiting', mode: 'balanced', startedAt: startTimeNum, label: '五號場', teamA: ['測試弟子'], teamB: [] }],
        stats: { '測試弟子': 1 },
        since: { '默契道友': 1758585600000 },
        state: { '默契道友': 'wait' },
        times: { '默契道友': { play: 1000, wait: 2000, rest: 3000 } },
        pos: { '測試弟子': { x: 0.3, y: 0.7 } },
        locked: ['測試弟子'],
        pairs: { '測試弟子|默契道友': 3 },
        matchSeq: 3,
        autoMode: 'level',
        lockedPairs: [['測試弟子', '默契道友']]
      }
    } });
    
    let pub = (await request('/api/public')).body.events.find(e => e.id === eventId);
    assert.equal(pub.gateQr, 'data:image/webp;base64,mockqr');
    assert.equal(pub.gateQrDate, '2099-09-30');
    assert.equal(pub.lineup.courts[0].courtNum, 1);
    assert.equal(pub.lineup.courts[0].status, 'idle'); // 'waiting' normalized to 'idle'
    assert.ok(pub.lineup.courts[0].matchStart); // startedAt normalized to matchStart
    assert.equal(pub.lineup.courts[0].teamA[0], '測試弟子');
    assert.equal(pub.lineup.courts[0].label, '五號場'); // court.html 自訂場地名稱要通過 lineupData 白名單
    assert.deepEqual(pub.lineup.lockedPairs, [['測試弟子', '默契道友']]);
    // court.html 的三個時間累計器、狀態、座標與搭配冷卻欄位都要通過 lineupData 白名單
    assert.equal(pub.lineup.since['默契道友'], 1758585600000);
    assert.equal(pub.lineup.state['默契道友'], 'wait');
    assert.deepEqual(pub.lineup.times['默契道友'], { play: 1000, wait: 2000, rest: 3000 });
    assert.deepEqual(pub.lineup.pos['測試弟子'], { x: 0.3, y: 0.7 });
    assert.equal(pub.lineup.pairs['測試弟子|默契道友'], 3);
    assert.equal(pub.lineup.matchSeq, 3);
    assert.equal(pub.lineup.autoMode, 'level');
    assert.deepEqual(pub.lineup.locked, ['測試弟子']); // 輕推鎖定（換場續戰）
    assert.ok(pub.lineup.announcedAt);
    assert.equal(pub.lineup.announcedCourt, 1);
    const savedAnnouncedAt = pub.lineup.announcedAt;

    // Subsequent updateLineup without announcedAt preserves existing announcedAt
    await act('updateLineup', { id: eventId, row: { lineup: {
      courts: [{ courtNum: 1, status: 'playing', matchStart: pub.lineup.courts[0].matchStart, teamA: ['測試弟子'], teamB: [] }]
    } } });
    pub = (await request('/api/public')).body.events.find(e => e.id === eventId);
    assert.equal(pub.lineup.announcedAt, savedAnnouncedAt, 'announcedAt must be retained after updateLineup');

    // lineupData safely filters out null and undefined values without stringifying to 'null'
    await act('updateLineup', { id: eventId, row: { lineup: {
      courts: [{ courtNum: 1, status: 'playing', teamA: [null, undefined, '  ', '測試弟子'], teamB: [] }]
    } } });
    pub = (await request('/api/public')).body.events.find(e => e.id === eventId);
    assert.deepEqual(pub.lineup.courts[0].teamA, ['測試弟子']);
  });
  await t.test('草稿只供管理者查看，公開與收回公開保留名單，備份仍包含草稿', async () => {
    const original = state.events.find(e => e.id === eventId);
    const id = (await act('saveEvent', { row: { ...original, title: '尚未公開的測試', publication: 'draft' } })).body.resultId;
    await act('writeRoster', { id, roster: [{ rid: 'draft-row', memberId, status: 'going' }] });
    assert.ok(state.events.some(e => e.id === id));
    assert.equal((await request('/api/public', undefined, '')).body.events.some(e => e.id === id), false);
    assert.ok((await request('/api/backup')).body.events.some(e => e.id === id));
    await act('saveEvent', { id, row: { ...state.events.find(e => e.id === id), publication: 'published' } });
    const published = (await request('/api/public', undefined, '')).body.events.find(e => e.id === id);
    assert.equal(published.roster.length, 1);
    assert.equal(published.roster[0].isMember, true);
    await act('saveEvent', { id, row: { ...state.events.find(e => e.id === id), publication: 'draft' } });
    assert.equal(state.events.find(e => e.id === id).roster.length, 1);
    assert.equal((await request('/api/public', undefined, '')).body.events.some(e => e.id === id), false);
    await act('removeEvent', { id });
  });
  await t.test('兩種期限各自儲存，拒絕不可能日期、晚於開打的期限與非法公開狀態', async () => {
    const row = state.events.find(e => e.id === eventId);
    for (const fields of [{ signupDeadline: '2099-02-31T12:00' }, { signupDeadline: '2099-09-30T10:01' },
      { cancellationDeadline: '2099-09-30T12:00' }, { publication: 'secret' }]) {
      await act('saveEvent', { id: eventId, row: { ...row, ...fields } }, ownerCookie, 400);
    }
    await act('saveEvent', { id: eventId, row: { ...row, cancellationDeadline: '2099-09-28T23:00' } });
    const published = (await request('/api/public', undefined, '')).body.events.find(e => e.id === eventId);
    assert.equal(published.signupDeadline, '2099-09-29T23:59');
    assert.equal(published.cancellationDeadline, '2099-09-28T23:00');
  });
  await t.test('門禁碼同時驗證場館、今天及活動日期，不合用的自訂圖不傳到公開資料', async () => {
    const original = state.events.find(e => e.id === eventId);
    await act('saveEvent', { id: eventId, row: { ...original, gateQrVenue: 'other-venue' } }, ownerCookie, 400);
    await act('saveEvent', { id: eventId, row: { ...original, gateQrFrom: '2099-10-01', gateQrDate: '2099-09-30' } }, ownerCookie, 400);
    for (const period of [{ gateQrFrom: '2000-01-01', gateQrDate: '2001-01-01' },
      { gateQrFrom: '2098-01-01', gateQrDate: '2099-12-31' }]) {
      await act('saveEvent', { id: eventId, row: { ...original, ...period } });
      const pub = (await request('/api/public', undefined, '')).body.events.find(e => e.id === eventId);
      assert.equal(pub.gateQr, ''); assert.equal(pub.gateQrUnavailable, true);
      assert.ok(state.events.find(e => e.id === eventId).gateQr, '仍保留管理者原圖');
    }
    await act('saveEvent', { id: eventId, row: original });
    assert.ok((await request('/api/public', undefined, '')).body.events.find(e => e.id === eventId).gateQr);
    // 場館更新有效門禁碼時，同場館未設碼或舊碼已過期的活動自動繼承
    await act('saveEvent', { id: eventId, row: { ...original, gateQr: '', gateQrFrom: '', gateQrDate: '' } });
    const venueRow = state.venues.find(v => v.id === venueId);
    await act('saveVenue', { id: venueId, row: { ...venueRow, gateQr: 'data:image/webp;base64,venue-auto-qr', gateQrFrom: '2000-01-01', gateQrDate: '2099-12-31' } });
    assert.equal((await request('/api/public', undefined, '')).body.events.find(e => e.id === eventId).gateQr, 'data:image/webp;base64,venue-auto-qr');
    await act('saveVenue', { id: venueId, row: { ...venueRow, gateQr: '', gateQrFrom: '', gateQrDate: '' } });
    assert.equal(state.events.find(e => e.id === eventId).gateQr, '', '清掉場館預設碼時，用同一張碼的活動一起清');
    await act('saveVenue', { id: venueId, row: venueRow });
    await act('saveEvent', { id: eventId, row: original });
  });
  await t.test('stale editor rejected; only one concurrent edit wins', async () => {
    const version = state.version;
    const payload = { version, action: 'saveEvent', id: eventId, row: state.events.find(e => e.id === eventId) };
    const results = await Promise.all([request('/api/action', payload), request('/api/action', payload)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    state = (await request('/api/state')).body;
    assert.equal(state.version, version + 1);
  });
  await t.test('new event initializes clean lineup and expired gateQr is stripped from publicData', async () => {
    // 1. Creating new event passing old lineup in row -> lineup must be reset to null
    const oldEv = state.events.find(e => e.id === eventId);
    const newId = (await act('saveEvent', { row: {
      ...oldEv,
      title: '全新集結',
      date: '2099-10-15',
      dateText: '10/15 (四)',
      lineup: { courts: [{ courtNum: 1, teamA: ['舊弟子'] }] }
    } })).body.resultId;
    state = (await request('/api/state')).body;
    const createdEv = state.events.find(e => e.id === newId);
    assert.equal(createdEv.lineup, null, 'New event must not inherit lineup');

    // 2. An event far in the past should have gateQr stripped in publicData
    await act('saveEvent', { id: newId, row: {
      ...createdEv,
      date: '2000-01-01',
      signupDeadline: '', cancellationDeadline: '',
      gateQr: 'data:image/webp;base64,ancientqr'
    } });
    const pub = (await request('/api/public')).body.events.find(e => e.id === newId);
    assert.equal(pub.gateQr, '', 'Expired event gateQr must be empty in publicData');
  });
  await t.test('guest plus member enrollment is atomic', async () => {
    const before = state.members.length;
    await act('addGuest', { id: eventId, row: { nickname: '測試弟子', gender: 'male', level: 4, status: 'going', addToDb: true } }, ownerCookie, 400);
    assert.equal((await request('/api/state')).body.members.length, before);
    await act('addGuest', { id: eventId, row: { nickname: '新散修', gender: 'male', level: 4, status: 'wait', addToDb: true } });
    assert.equal(state.logs[0].detail, '新增：新散修（候補）');
    assert.deepEqual(state.rosterNotice, { first: state.logs[0].detail, count: 1 });
    assert.equal(state.members.length, before + 1);
    assert.equal(state.events.find(e => e.id === eventId).roster.length, 2);
  });
  await t.test('elder permissions enforced on server, including own password verification', async () => {
    elderId = (await act('saveAdmin', { row: { account: 'elder', name: '測試長老', pin: '1357', superAdmin: false } })).body.resultId;
    const login = await request('/api/login', { account: 'elder', pin: '1357' }, '');
    assert.equal(login.status, 200);
    assert.match(login.cookie, /Max-Age=43200(?:;|$)/);
    elderCookie = login.cookie.split(';')[0];
    await act('saveAdmin', { row: { account: 'hacker', name: 'H', pin: 'password1', superAdmin: true } }, elderCookie, 403);
    await act('changeHonorific', { id: elderId, row: { title: '羽球護法' } }, elderCookie);
    assert.equal(state.admins.find(a => a.id === elderId).title, '羽球護法');
    const ownerId = state.admins.find(a => a.account === 'owner').id;
    await act('changeHonorific', { id: ownerId, row: { title: '越權稱號' } }, elderCookie, 403);
    // 掌門稱號必須對應真的掌門權限：長老自己改不動，掌門也不能掛到長老頭上
    await act('changeHonorific', { id: elderId, row: { title: '落雲宗掌門' } }, elderCookie, 403);
    await act('changeHonorific', { id: elderId, row: { title: '落雲宗掌門' } }, ownerCookie, 403);
    assert.equal(state.admins.find(a => a.id === elderId).title, '羽球護法');
    await act('changeHonorific', { id: ownerId, row: { title: '落雲宗掌門', mood: '坐鎮山門' } }, ownerCookie);
    assert.equal(state.admins.find(a => a.id === ownerId).title, '落雲宗掌門');
    assert.equal(state.admins.find(a => a.id === ownerId).mood, '坐鎮山門');
    await act('changePin', { id: elderId, pin: 'Changed-982!', currentPassword: 'wrong' }, elderCookie, 403);
    assert.equal((await request('/api/backup', undefined, '')).status, 401);
    assert.equal((await request('/api/backup', undefined, elderCookie)).status, 403);
    const backup = await request('/api/backup'); assert.equal(backup.status, 200);
    assert.equal(backup.body.format, 'luoyun-data-v1');
    assert.ok(Number.isFinite(Date.parse(backup.body.exportedAt)));
    assert.deepEqual(backup.body.events, state.events);
    assert.deepEqual(backup.body.members, state.members);
    assert.deepEqual(backup.body.logs, state.logs);
    assert.equal((await request('/api/state')).body.version, backup.body.version);
    assert.equal(backup.body.admins.some(function (admin) {
      return Object.hasOwn(admin, 'hash') || Object.hasOwn(admin, 'pin') || Object.values(admin).includes('1357');
    }), false);
  });
  await t.test('管理輪詢可依版本略過資料，日誌獨立讀取並保留舊版回應', async () => {
    for (const path of ['/api/state?logs=0', '/api/logs', '/api/logs?limit=4']) {
      assert.equal((await request(path, undefined, '')).status, 401);
    }
    const session = await request('/api/session', undefined, elderCookie);
    assert.equal(session.body.version, state.version);
    assert.equal(session.body.me.id, elderId);
    const previous = session.body.version;
    const row = state.events.find(event => event.id === eventId);
    const saved = await request('/api/action?logs=0', { action: 'saveEvent', version: previous, id: eventId, row });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.version, previous + 1);
    assert.equal(saved.body.resultId, eventId);
    assert.ok(!Object.hasOwn(saved.body, 'logs'));
    const stale = await request('/api/action?logs=0', { action: 'saveEvent', version: previous, id: eventId, row }, elderCookie);
    assert.equal(stale.status, 409);
    assert.equal((await request('/api/session', undefined, elderCookie)).body.version, saved.body.version);
    const latest = await fetch(base + '/api/state?logs=0', { headers: { Cookie: elderCookie } });
    assert.equal(latest.status, 200);
    assert.equal(latest.headers.get('cache-control'), 'no-store');
    const latestState = await latest.json();
    assert.ok(!Object.hasOwn(latestState, 'logs'));
    assert.equal(latestState.version, saved.body.version);
    assert.deepEqual(latestState.events, saved.body.events);
    state = (await request('/api/state')).body;
    assert.ok(state.logs.length > 4);
    assert.deepEqual((await request('/api/logs', undefined, elderCookie)).body, { version: state.version, logs: state.logs });
    assert.deepEqual((await request('/api/logs?limit=4', undefined, elderCookie)).body, { version: state.version, logs: state.logs.slice(0, 4) });
    assert.deepEqual((await request('/api/backup')).body.logs, state.logs);
  });
  await t.test('排位暫停時保留休息名單及版本，長老仍可維護活動名單', async () => {
    const event = state.events.find(e => e.id === eventId);
    const roster = event.roster;
    await act('updateLineup', { id: eventId, row: { lineup: { ...event.lineup, resting: [roster[0].nickname] } } });
    const before = (await request('/api/state')).body;
    const savedEvent = before.events.find(e => e.id === eventId);
    assert.deepEqual(savedEvent.lineup.resting, [roster[0].nickname]);

    for (const cookie of ['', elderCookie]) {
      const paused = await request('/api/rest', { eventId, nickname: roster[0].nickname, resting: false }, cookie);
      assert.equal(paused.status, 403);
      assert.equal(paused.body.error, '戰術排位暫停，休息名單目前無法更新');
    }
    assert.deepEqual((await request('/api/state')).body, before);

    const guest = { rid: 'elder-roster-guest', nickname: '長老測試散修', gender: 'female', level: 4, status: 'going' };
    await act('writeRoster', { version: before.version, id: eventId, roster: [...roster, guest] }, elderCookie);
    assert.equal(state.logs[0].who, 'elder');
    assert.equal(state.logs[0].detail, '新增：長老測試散修（入陣）');
    const published = (await request('/api/public', undefined, '')).body.events.find(e => e.id === eventId);
    assert.ok(published.roster.some(row => row.nickname === guest.nickname));

    await act('writeRoster', { id: eventId, roster }, elderCookie);
    assert.equal(state.logs[0].who, 'elder');
    assert.equal(state.logs[0].detail, '移除：長老測試散修（入陣）');
    assert.deepEqual(state.events.find(e => e.id === eventId).lineup, savedEvent.lineup);
  });
  await t.test('last super admin cannot be deleted or demoted; rollback is complete', async () => {
    const ad = state.admins.find(a => a.account === 'owner');
    await act('removeAdmin', { id: ad.id }, ownerCookie, 400);
    await act('saveAdmin', { id: ad.id, row: { ...ad, superAdmin: false } }, ownerCookie, 400);
    assert.equal((await request('/api/state')).status, 200);
    const login = await request('/api/login', owner, ''); assert.equal(login.status, 200);
  });
  await t.test('保持登入須明確勾選，伺服器依期限及登出撤銷登入', async t => {
    const credentials = { account: 'elder', pin: '1357' };
    const regular = await request('/api/login', { ...credentials, rememberDevice: 'true' }, '');
    assert.equal(regular.status, 200);
    assert.match(regular.cookie, /Max-Age=43200(?:;|$)/);
    const remembered = await request('/api/login', { ...credentials, rememberDevice: true }, '');
    assert.equal(remembered.status, 200);
    assert.match(remembered.cookie, /HttpOnly; SameSite=Strict; Path=\/; Max-Age=2592000(?:;|$)/);
    const deviceCookie = remembered.cookie.split(';')[0];
    const issuedAt = Date.now();
    const clock = t.mock.method(Date, 'now', () => issuedAt + 13 * 3600 * 1000);
    try {
      assert.equal((await request('/api/state', undefined, regular.cookie.split(';')[0])).status, 401);
      assert.equal((await request('/api/session', undefined, deviceCookie)).body.me.account, 'elder');
      clock.mock.mockImplementation(() => issuedAt + 30 * 24 * 3600 * 1000);
      assert.equal((await request('/api/state', undefined, deviceCookie)).status, 401);
    } finally { clock.mock.restore(); }

    const logout = await request('/api/logout', {}, deviceCookie);
    assert.equal(logout.status, 200);
    assert.match(logout.cookie, /Max-Age=0(?:;|$)/);
    assert.equal((await request('/api/state', undefined, deviceCookie)).status, 401);
  });
  await t.test('password change revokes existing sessions and old password', async () => {
    const remembered = await request('/api/login', { account: 'elder', pin: '1357', rememberDevice: true }, '');
    assert.equal(remembered.status, 200);
    await act('changePin', { id: elderId, pin: 'Changed-982!', currentPassword: '1357' }, elderCookie);
    assert.equal((await request('/api/state', undefined, elderCookie)).status, 401);
    assert.equal((await request('/api/state', undefined, remembered.cookie.split(';')[0])).status, 401);
    assert.equal((await request('/api/login', { account: 'elder', pin: 'Elder-test-982!' }, '')).status, 401);
    assert.equal((await request('/api/login', { account: 'elder', pin: 'Changed-982!' }, '')).status, 200);
  });
  await t.test('deleting member retains the latest identity in past rosters', async () => {
    await act('saveMember', { id: memberId, row: { nickname: '新道號', gender: 'female', level: 6 } });
    await act('removeMember', { id: memberId });
    const r = state.events.find(e => e.id === eventId).roster[0];
    assert.equal(r.nickname, '新道號'); assert.equal(r.memberId, null);
  });
  await t.test('data and sessions survive server restart', async () => {
    const version = state.version;
    await close(); app = createApp({ dataDir: directory });
    await new Promise(done => app.listen(0, '127.0.0.1', done)); base = 'http://127.0.0.1:' + app.address().port;
    state = (await request('/api/state')).body;
    assert.equal(state.version, version); assert.ok(state.events.some(e => e.id === eventId));
    assert.ok(state.logs.some(l => l.act === '納入散修'));
    const raw = readFileSync(join(directory, 'club.sqlite'));
    assert.equal(raw.includes(Buffer.from(owner.pin)), false);
  });
  await t.test('logout invalidates session', async () => {
    assert.equal((await request('/api/logout', {})).status, 200);
    assert.equal((await request('/api/state')).status, 401);
  });
  await t.test('repeated failed login is rate limited', async () => {
    for (let i = 0; i < 10; i++) assert.equal((await request('/api/login', { account: 'missing', pin: 'incorrect' }, '')).status, 401);
    assert.equal((await request('/api/login', { account: 'missing', pin: 'incorrect' }, '')).status, 429);
  });
  await t.test('setup token resets a forgotten owner password without touching the roster', async () => {
    const before = (await request('/api/public', undefined, '')).body, adminCount = state.admins.length;
    // 正式站的救援流程：金鑰只存在主機上（這裡是 data/setup-token.txt，雲端是 SETUP_TOKEN）。
    const token = readFileSync(join(directory, 'setup-token.txt'), 'utf8').trim();
    assert.equal((await request('/api/setup', { ...owner, pin: 'Recovered-982!', token: 'wrong' }, '')).status, 403);
    const res = await request('/api/setup', { ...owner, pin: 'Recovered-982!', token }, '');
    assert.equal(res.status, 200, JSON.stringify(res.body)); assert.equal(res.body.me.account, 'owner');
    ownerCookie = res.cookie.split(';')[0];
    assert.equal((await request('/api/login', { account: 'owner', pin: owner.pin }, '')).status, 401);
    assert.equal((await request('/api/login', { account: 'owner', pin: 'Recovered-982!' }, '')).status, 200);
    state = (await request('/api/state')).body;
    assert.equal(state.admins.length, adminCount);
    assert.equal(state.admins.filter(a => a.superAdmin).length, 1);
    assert.ok(state.logs.some(l => l.act === '以初始化金鑰重設掌門密碼'));
    assert.deepEqual((await request('/api/public', undefined, '')).body.events, before.events);
  });
  await t.test('member rename propagates to lineup courts, queue, resting, lockedPairs and stats', async () => {
    // Pick or create a member
    const m = state.members[0];
    const oldNick = m.nickname;
    const newNick = '更名仙尊';

    // Set up lineup with oldNick across courts, queue, resting, lockedPairs, and stats
    await act('updateLineup', { id: eventId, row: { lineup: {
      courts: [{ courtNum: 1, status: 'playing', teamA: [oldNick], teamB: [] }],
      queue: [{ id: 'q-test-1', mode: 'balanced', teamA: [oldNick], teamB: [] }],
      resting: [oldNick],
      lockedPairs: [[oldNick, '道友甲']],
      stats: { [oldNick]: 5 },
      since: { [oldNick]: 1758585600000 },
      pos: { [oldNick]: { x: 0.5, y: 0.5 } },
      locked: [oldNick]
    } } });

    // Rename member via saveMember
    await act('saveMember', { id: m.id, row: { ...m, nickname: newNick } });
    state = (await request('/api/state')).body;

    const ev = state.events.find(e => e.id === eventId);
    assert.deepEqual(ev.lineup.courts[0].teamA, [newNick]);
    assert.deepEqual(ev.lineup.queue[0].teamA, [newNick]);
    assert.deepEqual(ev.lineup.resting, [newNick]);
    assert.equal(ev.lineup.since[newNick], 1758585600000);
    assert.equal(ev.lineup.since[oldNick], undefined);
    assert.deepEqual(ev.lineup.pos[newNick], { x: 0.5, y: 0.5 });
    assert.deepEqual(ev.lineup.locked, [newNick]);
    assert.deepEqual(ev.lineup.lockedPairs, [[newNick, '道友甲']]);
    assert.equal(ev.lineup.stats[newNick], 5);
    assert.equal(ev.lineup.stats[oldNick], undefined);
    const attendee = ev.roster.find(r => r.memberId === m.id);
    if (attendee) assert.equal(attendee.nickname, newNick);

    // Revert rename for clean state
    await act('saveMember', { id: m.id, row: { ...m, nickname: oldNick } });
    state = (await request('/api/state')).body;
  });
});
