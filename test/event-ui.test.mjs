import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../console.html', import.meta.url), 'utf8');

test('弟子名冊跨頁複製及匯出目前篩選結果，CSV 保留中文並將道號當作資料', async () => {
  const members = Array.from({ length: 12 }, (_, i) => ({
    id: String(i), nickname: '驗收' + i, gender: 'female', level: 5, referrer: '不匯出的私人備註'
  }));
  members[11].nickname = '驗收,"飛羽"\n二';
  members.push({ id: 'other', nickname: '其他道號', gender: 'male', level: 1 });
  let hooks, copied, download;
  const E = (tag, props, ...children) => ({ tag, props, children });
  const ctx = vm.createContext({
    E, D: (className, ...children) => E('div', { className }, ...children), S: () => null,
    useState: () => [hooks.shift(), () => {}], useRef: () => ({}), useEffect() {}, byGender: rows => rows,
    copyText: async text => { copied = text; return true; }, Blob,
    downloadBlob: (blob, filename) => { download = { blob, filename }; }, todayKey: () => '2026-12-08',
    PageHead: 'PageHead', Btn: 'Btn', Empty: 'Empty', MemberCard: 'MemberCard', ReadOnlyHint: 'ReadOnlyHint', Icon: 'Icon',
    T3: '', JADE: '', INPUT: ''
  });
  vm.runInContext(html.slice(html.indexOf('  function realmOf('), html.indexOf('  var REALM_INFO=')), ctx);
  vm.runInContext(html.slice(html.indexOf('  function memberRosterColumns('), html.indexOf('  function MemberCard(')), ctx);
  function flatten(node) {
    if (Array.isArray(node)) return node.flatMap(flatten);
    return node && typeof node === 'object' ? [node, ...flatten(node.children)] : [];
  }
  function render(query, isAdmin = true) {
    hooks = ['female', query, 2, 'nascent'];
    return flatten(ctx.MembersPage({ members, isAdmin, flash() {} }));
  }
  const buttons = nodes => nodes.filter(n => n.tag === 'Btn' && ['複製名冊', '匯出 CSV'].includes(n.children[0]));
  const nodes = render('驗收');
  assert.equal(nodes.filter(n => n.tag === 'MemberCard').length, 2);
  const [copy, csv] = buttons(nodes);
  await copy.props.onClick();
  assert.match(copied, /共 12 人/);
  assert.match(copied, /1\. 驗收0｜女｜元嬰期（5 級）/);
  assert.match(copied, /12\. 驗收,"飛羽" 二/);
  assert.doesNotMatch(copied, /其他道號|私人備註/);
  csv.props.onClick();
  assert.equal(download.filename, '落雲宗弟子名冊-2026-12-08.csv');
  const bytes = Buffer.from(await download.blob.arrayBuffer());
  assert.equal(bytes.subarray(0, 3).toString('hex'), 'efbbbf');
  const content = bytes.toString('utf8');
  assert.match(content, /"道號","性別","境界","程度"\r\n"驗收0","女","元嬰期","5"/);
  assert.match(content, /"驗收,""飛羽""\n二","女","元嬰期","5"/);
  assert.doesNotMatch(content, /其他道號|私人備註/);
  assert.match(ctx.memberRosterCsv([{ nickname: '＋道號', gender: 'female', level: 5 }]), /"'＋道號"/);
  assert.ok(buttons(render('沒有符合的搜尋')).every(n => n.props.disabled));
  assert.equal(buttons(render('驗收', false)).length, 0);
});

test('管理輪詢同版本只查登入狀態，版本或帳號變更才下載資料', async () => {
  const owner = { id: 'owner' }, elder = { id: 'elder' };
  let session = { me: owner, version: 7 }, calls = [], displayed, shownAdmin, delayedState;
  const ctx = vm.createContext({
    api: async path => {
      calls.push(path);
      if (path === 'session') return session;
      if (path === 'public') return { events: ['public'], version: session.version };
      if (delayedState) return delayedState();
      return { ...session, events: ['admin'] };
    },
    version: { current: -1 }, epoch: { current: 0 }, syncedAdmin: { current: null }, lastSnap: { current: '' },
    routeRef: { current: { tab: 'events' } }, setSyncLabel() {}, setSyncMinute() {}, setNeedsSetup() {},
    setState: data => { displayed = data; }, setMe: me => { shownAdmin = me; }
  });
  for (const name of ['sameSnap', 'accept', 'clearAdmin', 'refresh']) {
    vm.runInContext(html.match(new RegExp('    (?:async )?function ' + name + '\\([^]*?\\n    \\}'))[0], ctx);
  }
  await ctx.refresh();
  assert.deepEqual(calls.splice(0), ['session', 'state?logs=0']);
  await ctx.refresh();
  assert.deepEqual(calls.splice(0), ['session']);
  session = { me: owner, version: 8 };
  await ctx.refresh();
  assert.deepEqual(calls.splice(0), ['session', 'state?logs=0']);
  assert.equal(displayed.version, 8);
  session = { me: elder, version: 8 };
  await ctx.refresh();
  assert.deepEqual(calls.splice(0), ['session', 'state?logs=0']);
  assert.equal(shownAdmin, elder);
  session = { me: elder, version: 6 };
  await ctx.refresh();
  assert.equal(displayed.version, 6, '同一帳號也能載入已還原的版本');

  let pendingResolve, requestedResolve;
  const requested = new Promise(resolve => { requestedResolve = resolve; });
  delayedState = () => new Promise(resolve => {
    pendingResolve = resolve;
    requestedResolve();
  });
  session = { me: elder, version: 9 };
  const pending = ctx.refresh();
  await requested;
  ctx.epoch.current++;
  session = { me: null, version: 9 };
  await ctx.refresh();
  pendingResolve({ me: elder, version: 9, events: ['private'] });
  await pending;
  assert.equal(shownAdmin, null);
  assert.deepEqual(displayed.events, ['public']);
});

test('掌門備份提醒跨月份滿七天再顯示，略過當天隔日恢復', () => {
  const ctx = vm.createContext({});
  vm.runInContext(html.match(/  function backupReminderDue\([^]*?\n  \}/)[0], ctx);
  assert.equal(ctx.backupReminderDue({}, '2026-12-01'), true);
  assert.equal(ctx.backupReminderDue({ lastDownload: '2026-11-25' }, '2026-12-01'), false);
  assert.equal(ctx.backupReminderDue({ lastDownload: '2026-11-25' }, '2026-12-02'), true);
  assert.equal(ctx.backupReminderDue({ lastDownload: '2026-11-25', snoozedOn: '2026-12-02' }, '2026-12-02'), false);
  assert.equal(ctx.backupReminderDue({ lastDownload: '2026-11-25', snoozedOn: '2026-12-02' }, '2026-12-03'), true);
});

test('日誌完整列出保留的紀錄及多行異動，舊空白紀錄不推測補寫', () => {
  const E = (tag, props, ...children) => ({ tag, props, children });
  const ctx = vm.createContext({ E, D: (cls, ...children) => E('div', { className: cls }, ...children), S: () => null,
    Icon: 'Icon', Btn: 'Btn', Empty: 'Empty', INPUT: '', CARD: '', T1: '', T2: '', T3: '', fmtTime: t => t });
  vm.runInContext(html.match(/  function LogList\([^]*?\n  \}/)[0], ctx);
  const rows = Array.from({ length: 250 }, (_, i) => ({ t: String(i), who: 'owner', name: '掌門', act: '更新陣列', target: '測試活動', detail: i ? '新增：甲\n移除：乙' : '' }));
  function flatten(node) {
    if (Array.isArray(node)) return node.flatMap(flatten);
    return node && typeof node === 'object' ? [node, ...flatten(node.children)] : [node];
  }
  const nodes = flatten(ctx.LogList({ audit: { logs: rows }, rows, q: '' }));
  assert.equal(nodes.filter(n => n?.tag === 'tr').length, 251);
  assert.ok(nodes.includes('新增：甲\n移除：乙'));
  assert.ok(nodes.includes('舊紀錄未保存異動細節'));
});

test('修為提示框在左右邊緣保留留白，不讓頁面橫向溢出', () => {
  for (const viewport of [320, 375, 390, 768, 1440]) {
    const width = Math.min(304, viewport - 32);
    const ctx = vm.createContext({ document: { documentElement: { clientWidth: viewport } } });
    vm.runInContext(html.match(/  function positionRealmTooltip\([^]*?\n  \}/)[0], ctx);
    for (const left of [16, viewport / 2 - 40, viewport - 96]) {
      let shift;
      ctx.positionRealmTooltip({ currentTarget: {
        querySelector: () => ({ getBoundingClientRect: () => ({ width }) }),
        getBoundingClientRect: () => ({ left, width: 80 }),
        style: { setProperty: (key, value) => { assert.equal(key, '--tooltip-shift'); shift = parseFloat(value); } }
      } });
      const center = left + 40 + shift;
      assert.ok(center - width / 2 >= 16, '提示框不可超出左側');
      assert.ok(center + width / 2 <= viewport - 16, '提示框不可超出右側');
    }
  }
});

test('歷史卡片僅供管理者刪除，先確認才執行，且刪除按鈕不嵌在開啟按鈕內', async () => {
  let ended = true, confirmed, deleted = 0, opened = 0, allowed = true;
  const E = (tag, props, ...children) => ({ tag, props, children });
  const ctx = vm.createContext({ E, D: (cls, ...children) => E('div', { className: cls }, ...children), S: () => null,
    capacityOf: () => 7, fillPct: () => 0, eventLabel: () => ({}), eventEnded: () => ended,
    gateQrOf: ev => ev.gateQr, metaLine: () => null, flow: () => null,
    CARD: '', CARD_HOVER: '', JADE: '', GOLD: '', CIN: '', T1: '', T3: '',
    DateSeal: 'DateSeal', CapacityPill: 'CapacityPill', Icon: 'Icon', Btn: 'Btn' });
  vm.runInContext(html.slice(html.indexOf('  function eventVenueName('), html.indexOf('  /* ---------------- event detail')), ctx);
  const ev = { id: 'history-test', title: '測試活動', dateText: '10/1', roster: [{}] };
  const p = { isAdmin: true, eventList: 'history', needAdmin: () => allowed,
    setModal: m => { confirmed = m; }, removeEvent: async row => { assert.equal(row, ev); deleted++; return true; },
    setOpenEventId: () => opened++ };
  const card = ctx.EventCard({ ev, p });
  assert.equal(card.tag, 'div');
  assert.equal(card.children[0].tag, 'article');
  assert.equal(card.children[0].children[0].tag, 'button');
  const button = card.children[1].children[0];
  assert.equal(button.tag, 'Btn'); assert.equal(button.props.ariaLabel, '刪除歷史活動：測試活動');
  button.props.onClick();
  assert.equal(deleted, 0); assert.equal(opened, 0);
  assert.equal(confirmed.type, 'confirm'); assert.equal(confirmed.danger, true);
  assert.match(confirmed.body, /1 筆出席名單，無法復原/);
  await confirmed.run(); assert.equal(deleted, 1);
  confirmed = undefined; allowed = false; button.props.onClick(); assert.equal(confirmed, undefined);
  for (const fields of [{ isAdmin: false }, { eventList: 'upcoming' }, { eventList: 'drafts' }]) {
    const visible = ctx.EventCard({ ev, p: { ...p, ...fields } });
    assert.equal(visible.tag, 'article');
    assert.equal(visible.children[0].tag, 'button');
    assert.equal(visible.children[1].children[1], null);
  }
  ended = false;
  ctx.todayKey = () => '2099-01-01';
  const upcoming = { ...p, eventList: 'upcoming' };
  const today = { ...ev, date: ctx.todayKey(), gateQr: 'fixture' };
  const todayActions = ctx.EventCard({ ev: today, p: upcoming, featured: true }).children[1].children;
  assert.equal(todayActions[0].props.variant, 'soft');
  assert.equal(todayActions[1].props.variant, 'primary');
  assert.match(todayActions[1].props.ariaLabel, /出示門禁/);
  const noGate = ctx.EventCard({ ev: { ...today, gateQr: '' }, p: upcoming, featured: true });
  assert.equal(noGate.children[1].children[0].props.variant, 'primary');
  assert.equal(noGate.children[1].children[1], null);
  const future = ctx.EventCard({ ev: { ...today, date: '2099-01-04' }, p: upcoming, featured: true });
  assert.equal(future.children[1].children[0].props.variant, 'primary');
  const live = ctx.EventCard({ ev: { ...ev, gateQr: 'fixture' }, p });
  assert.equal(live.tag, 'article');
  const [roster, gate] = live.children[1].children;
  gate.props.onClick();
  assert.equal(confirmed.type, 'gateQr');
  assert.equal(confirmed.ev.id, ev.id);
  assert.equal(opened, 0);
  roster.props.onClick();
  assert.equal(opened, 1);
  assert.equal(ctx.eventVenueName({place:'羽球館（東區振興路284巷2號）'}), '羽球館');
  assert.equal(ctx.eventVenueName({place:'羽球館（東區分館）'}), '羽球館（東區分館）');
});
function rules() {
  class Clock extends Date { static now() { return Date.parse('2026-10-15T12:00:00+08:00'); } }
  const ctx = vm.createContext({ Date: Clock, URLSearchParams, location: { search: '' }, GOLD: 'gold', T3: 'muted', JADE: 'jade' });
  vm.runInContext(html.slice(html.indexOf('  function todayKey()'), html.indexOf('  /* 萬劍歸宗 QR 劍陣：')), ctx);
  vm.runInContext(html.match(/  function deadlineInfo\([^]*?\n  \}/)[0], ctx);
  return ctx;
}

test('門禁內建碼只供指定場館當月使用，自訂圖依場館、今天與活動日期判斷', () => {
  const ctx = rules(), venue = { id: 'v1', name: '亞伯林羽球館－東區振興店' };
  const event = { date: '2026-10-26', venueId: 'v1', place: '亞伯林羽球館', venue };
  assert.equal(ctx.gateQrOf(event), '/gate-qr.png');
  assert.equal(ctx.gateQrOf({ ...event, venue: undefined }, [venue]), '/gate-qr.png');
  assert.equal(ctx.gateQrOf({ ...event, venue: { id: 'v1', name: '其他場館' } }), '');
  assert.equal(ctx.gateQrOf({ ...event, date: '2026-11-01' }), '');
  const custom = { ...event, gateQr: 'custom', gateQrVenue: 'v1', gateQrFrom: '2026-10-01', gateQrDate: '2026-10-31' };
  assert.equal(ctx.gateQrOf(custom), 'custom');
  for (const fields of [{ gateQrVenue: 'v2' }, { gateQrFrom: '2026-10-20' }, { gateQrDate: '2026-10-14' },
    { date: '2026-11-01' }, { gateQrUnavailable: true }]) assert.equal(ctx.gateQrOf({ ...custom, ...fields }), '');
  assert.equal(ctx.gateQrOf({ ...event, gateQrUnavailable: true }), '', '無效自訂圖不可退回看似可用的內建圖');
  const venueWithQr = { ...venue, gateQr: 'venue-half-month-qr', gateQrFrom: '2026-10-01', gateQrDate: '2026-10-31' };
  assert.equal(ctx.gateQrOf({ ...event, venue: undefined }, [venueWithQr]), 'venue-half-month-qr', '活動未設自訂圖時自動繼承場館有效門禁圖');
});

test('活動結束與報名截止使用台灣時間，草稿優先顯示未公開', () => {
  const ctx = rules();
  assert.equal(ctx.eventEnded({ date: '2026-10-15', endTime: '11:59' }), true);
  assert.equal(ctx.eventEnded({ date: '2026-10-15', endTime: '12:01' }), false);
  assert.equal(ctx.deadlineInfo('2026-10-15T12:00', 1, 35).closed, true);
  assert.equal(ctx.deadlineInfo('2026-10-15T12:01', 1, 35).closed, false);
  assert.equal(ctx.eventLabel({ publication: 'draft' }, 1, 35).label, '草稿・尚未公開');
});

test('活動專屬連結可還原場次及歷史分類，舊戰術分頁回到佈告', () => {
  const ctx = rules();
  ctx.location.search = '?event=event-42&list=history';
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.readRoute())), { tab: 'events', event: 'event-42', list: 'history' });
  ctx.location.search = '?tab=board';
  assert.equal(ctx.readRoute().tab, 'events');
});

test('補充事項保留問號、網址與查詢參數，只依換行或分隔線拆段', () => {
  for (const file of ['console.html', 'index.html']) {
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const ctx = vm.createContext({});
    vm.runInContext(source.match(/  function notesOf\([^]*?\n  \}/)[0], ctx);
    const result = ctx.notesOf({ note: '導航：https://maps.google.com/?cid=123&x=1\n要帶水嗎？｜請自備' });
    assert.deepEqual(Array.from(result), ['導航：https://maps.google.com/?cid=123&x=1', '要帶水嗎？', '請自備']);
  }
});

test('門禁連結等活動資料到齊才出示這場的 QR，只開一次，已結束或一般活動連結不開', () => {
  const start = html.indexOf('    var gateLink = useRef(');
  const source = html.slice(start, html.indexOf('    }, [state]);', start) + '    }, [state]);'.length);
  function open(search, id = 'e1') {
    const opened = []; let effect;
    const ctx = vm.createContext({ location: { search }, route: { event: id }, events: [], state: {},
      useRef: current => ({ current }), useEffect: fn => { effect = fn; },
      eventEnded: ev => ev.ended, setModal: value => opened.push(value) });
    vm.runInContext(source, ctx);
    return { opened, load(events) { ctx.events = events; effect(); } };
  }
  const link = open('?event=e1&gate=1');
  link.load([]); assert.equal(link.opened.length, 0);
  link.load([{ id: 'e2' }, { id: 'e1' }]); link.load([{ id: 'e1' }]);
  assert.equal(link.opened.length, 1); assert.equal(link.opened[0].type, 'gateQr'); assert.equal(link.opened[0].ev.id, 'e1');
  const ended = open('?event=e1&gate=1'); ended.load([{ id: 'e1', ended: true }]); assert.equal(ended.opened.length, 0);
  const plain = open('?event=e1'); plain.load([{ id: 'e1' }]); assert.equal(plain.opened.length, 0);
});

test('活動頁與傳訊符的舊取消備註跟隨專用期限，保留費用提醒及原始資料', () => {
  for (const file of ['console.html', 'index.html']) {
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const ctx = vm.createContext({});
    vm.runInContext(source.match(/  function notesOf\([^]*?\n  \}/)[0], ctx);
    const note = '用球：輝厲2號｜12/21 (一) 23:00 前可免費取消，之後恕需補場地費\n導航：https://maps.google.com/?cid=123&x=1';
    const ev = { note, cancellationDeadline: '2026-12-21T00:00' };
    assert.deepEqual(Array.from(ctx.notesOf(ev)), ['用球：輝厲2號', '2026-12-21 00:00（台灣時間） 前可免費取消，之後恕需補場地費', '導航：https://maps.google.com/?cid=123&x=1']);
    assert.equal(ev.note, note);
    ev.cancellationDeadline = '2026-12-20T20:30';
    assert.match(ctx.notesOf(ev)[1], /2026-12-20 20:30/);
    assert.equal(ctx.notesOf({ note })[1], '12/21 (一) 23:00 前可免費取消，之後恕需補場地費');
    assert.equal(ctx.notesOf({ note: '請提前通知管理員取消', cancellationDeadline: ev.cancellationDeadline })[0], '請提前通知管理員取消');
    assert.equal(ctx.notesOf({ note: '2026-12-21（星期一） 23:00 前可免費取消', cancellationDeadline: ev.cancellationDeadline })[0], '2026-12-20 20:30（台灣時間） 前可免費取消');
  }
});

test('未儲存表單的取消、離開與重新整理提醒可保留內容，成功儲存後解除提醒', () => {
  const initial = { current: undefined }, listeners = new Set(); let closed = 0, discard;
  const ctx = vm.createContext({
    useRef(value) { if (initial.current === undefined) initial.current = value; return initial; },
    useEffect(fn) { fn(); }, window: {
      addEventListener: type => listeners.add(type), removeEventListener: type => listeners.delete(type) }
  });
  vm.runInContext(html.slice(html.indexOf('  function useFormGuard('), html.indexOf('  function Modal(')), ctx);
  const p = { close() { closed++; }, requestDiscard(run) { discard = run; }, unsavedRef: { current: false } };
  ctx.useFormGuard(p, { title: '' });
  const guard = ctx.useFormGuard(p, { title: '尚未完成' });
  assert.equal(guard.dirty, true); assert.equal(p.unsavedRef.current, true);
  assert.ok(listeners.has('beforeunload'));
  guard.close(); assert.equal(closed, 0);
  assert.equal(typeof discard, 'function'); discard(); assert.equal(closed, 1);
  guard.saved(); assert.equal(p.unsavedRef.current, false);
  assert.equal(ctx.useFormGuard(p, { title: '尚未完成' }).dirty, false);
});

test('QR 儲存失敗不誤報成功，彈窗重新渲染時讀取最新活動圖片', async () => {
  let succeeded = false, seen; const messages = [];
  const ctx = vm.createContext({ useRef: () => ({ current: null }), useState: v => [v, () => {}],
    React: { useId: () => 'test-gate-date' },
    useFormGuard: () => ({ close() {}, saved() {} }), todayKey: () => '2026-10-15', gateQrOf: () => '', eventDayQr: ev => { seen = ev.gateQr; return ev.gateQr; },
    gateQrDateOf: () => '', gateQrHint: () => '', E: (tag, props, ...children) => ({ tag, props, children }), D: () => null, S: () => null,
    Modal: 'Modal', Btn: 'Btn', Icon: 'Icon', Field: 'Field', SwordQrSeal: 'SwordQrSeal', INPUT: '', T1: '', T3: '', DEFAULT_GATE_QR_MONTH: '2026-10' });
  vm.runInContext(html.slice(html.indexOf('  function GateQrModal('), html.indexOf('  /* ---------------- venue page')), ctx);
  const old = { id: 'e1', gateQr: 'old', date: '2026-10-26' };
  const p = { events: [{ ...old, gateQr: 'latest' }], venues: [], modal: { ev: old }, isAdmin: true,
    saveEvent: async () => succeeded, flash: msg => messages.push(msg) };
  let modal = ctx.GateQrModal(p);
  assert.equal(seen, 'latest');
  await modal.props.footer.find(item => item?.props.key === 'del').props.onClick();
  assert.deepEqual(messages, []);
  succeeded = true; modal = ctx.GateQrModal(p);
  await modal.props.footer.find(item => item?.props.key === 'del').props.onClick();
  assert.deepEqual(messages, ['門禁碼已清除']);
  const standaloneModal = ctx.GateQrModal({ events: [], venues: [], modal: { type: 'gateQr', date: '2026-11-05' }, isAdmin: false, flash: () => {} });
  assert.equal(standaloneModal.props.title, '門禁玉令產生器');
  assert.equal(standaloneModal.props.sub, '免開團・指定日期：2026-11-05');
});

test('門禁日期標籤連結到輸入欄位，選日期與今日按鈕仍更新通行日期', () => {
  let values = [], cursor = 0, closed = 0;
  const E = (tag, props, ...children) => ({ tag, props, children });
  const ctx = vm.createContext({ E, D: (cls, ...children) => E('div', { className: cls }, ...children), S: () => null,
    React: { useId: () => 'gate-date-label-test' }, useRef: () => ({ current: null }),
    useState(initial) { const i = cursor++; if (!(i in values)) values[i] = initial; return [values[i], value => values[i] = value]; },
    useFormGuard: p => ({ close: p.close, saved() {} }), todayKey: () => '2026-12-03', gateQrHint: () => '',
    Modal: 'Modal', Btn: 'Btn', Icon: 'Icon', Field: 'Field', SwordQrSeal: 'SwordQrSeal', INPUT: '', T1: '', T3: '' });
  vm.runInContext(html.slice(html.indexOf('  function GateQrModal('), html.indexOf('  /* ---------------- venue page')), ctx);
  const p = { modal: { type: 'gateQr', date: '2026-12-25' }, events: [], venues: [], isAdmin: false, close: () => closed++ };
  function flatten(node) {
    if (Array.isArray(node)) return node.flatMap(flatten);
    return node && typeof node === 'object' ? [node, ...flatten(node.children)] : [];
  }
  function render() { cursor = 0; const modal = ctx.GateQrModal(p); return { modal, nodes: flatten(modal) }; }
  let view = render();
  assert.equal(view.modal.props.className, 'gate-qr-modal');
  const input = view.nodes.find(n => n.tag === 'input' && n.props.type === 'date');
  const label = view.nodes.find(n => n.tag === 'label');
  assert.ok(input.props.id); assert.equal(label.props.htmlFor, input.props.id);
  assert.ok(label.children.includes('指定通行日期')); assert.equal(input.props.value, '2026-12-25');
  input.props.onChange({ target: { value: '2027-01-15' } });
  view = render(); assert.equal(view.nodes.find(n => n.tag === 'input').props.value, '2027-01-15');
  assert.match(view.modal.props.sub, /2027-01-15/);
  view.nodes.find(n => n.tag === 'Btn' && n.children.includes('今日')).props.onClick();
  view = render(); assert.equal(view.nodes.find(n => n.tag === 'input').props.value, '2026-12-03');
  view.modal.props.footer.find(n => n?.props.key === 'c').props.onClick(); assert.equal(closed, 1);
});

test('長老打開門禁碼只看到活動當天會出示的碼：存好才換圖，清除連同場館預設，改期後不沿用舊效期', async () => {
  let values = [], cursor = 0, online = false; const saved = [];
  const E = (tag, props, ...children) => ({ tag, props, children });
  const ctx = Object.assign(rules(), { E, D: (cls, ...children) => E('div', { className: cls }, ...children), S: (cls, ...children) => E('span', {}, ...children),
    React: { useId: () => 'gate' }, useRef: () => ({ current: null }),
    useState(initial) { const i = cursor++; if (!(i in values)) values[i] = initial; return [values[i], value => { values[i] = value; }]; },
    useFormGuard: () => ({ close() {}, saved() {} }), compressImage: async () => 'photo',
    window: { SwordQR: { predictCode: () => ({ code: '場館碼', from: '2026-12-15', until: '2026-12-31' }),
      encodeDataUrl: code => 'img:' + code, decodeImage: async () => '上傳碼', parseGateCode: code => ({ code }) } },
    Modal: 'Modal', Btn: 'Btn', Icon: 'Icon', Field: 'Field', SwordQrSeal: 'SwordQrSeal', INPUT: '', T1: '' });
  vm.runInContext(html.slice(html.indexOf('  function GateQrModal('), html.indexOf('  /* ---------------- venue page')), ctx);
  // 今天是 2026-10-15；活動改過期，伺服器還留著改期前的 12/12
  const venue = { id: 'v1', name: '亞伯林羽球館－東區振興店', gateQr: '' };
  const ev = { id: 'e1', date: '2026-12-25', venueId: 'v1', gateQr: '', gateQrFrom: '2026-12-12', gateQrDate: '2026-12-12' };
  const p = { modal: { ev }, events: [ev], venues: [venue], isAdmin: true, flash() {},
    async saveEvent(row) {
      saved.push(['活動', row.gateQr, row.gateQrFrom, row.gateQrDate]);
      if (online) { Object.assign(ev, row); if (row.syncVenueQr) venue.gateQr = row.gateQr; }
      return online;
    },
    async saveVenue(row) { saved.push(['場館', row.gateQr]); venue.gateQr = ev.gateQr = ''; return true; } };
  const flatten = node => Array.isArray(node) ? node.flatMap(flatten) : node && typeof node === 'object' ? [node, ...flatten(node.children)] : [];
  const render = () => { cursor = 0; const modal = ctx.GateQrModal(p), nodes = flatten(modal); return { modal, nodes, src: nodes.find(n => n.tag === 'SwordQrSeal').props.src }; };
  const input = { files: ['照片'], value: '照片.png' };
  const upload = async () => { render().nodes.find(n => n.tag === 'input' && n.props.type === 'file').props.onChange({ target: input }); await new Promise(resolve => setImmediate(resolve)); };
  const clear = () => render().modal.props.footer.find(n => n?.props.key === 'del').props.onClick();
  const hasFields = () => render().nodes.some(n => /gate-qr-fields/.test(n.props?.className));

  assert.equal(render().src, 'img:場館碼');
  assert.deepEqual(render().nodes.filter(n => n.tag === 'input').map(n => n.props.type), ['file'], '只剩隱藏的上傳欄，沒有校正輸入框');
  assert.equal(hasFields(), false, '不留下空白的設定區');
  await upload();
  assert.equal(render().src, 'img:場館碼', '沒存成功就不換圖'); assert.equal(input.value, '', '再選同一張也會觸發');
  online = true; await upload();
  assert.deepEqual(saved.at(-1), ['活動', 'img:上傳碼', '2026-12-25', '2026-12-25'], '效期預設為活動日期，不沿用改期前的日期');
  assert.equal(render().src, 'img:上傳碼', '還沒到生效日也先顯示');
  assert.equal(hasFields(), true, '已有自訂碼時仍可改有效日期');
  await clear();
  assert.deepEqual(saved.at(-1), ['場館', '']); assert.equal(render().src, 'img:場館碼');
  Object.assign(ev, { gateQr: '只有這場' }); venue.gateQr = '別張碼'; await clear();
  assert.deepEqual(saved.at(-1).slice(0, 2), ['活動', ''], '場館預設是別張碼時只清這場');
  Object.assign(venue, { gateQrFrom: '2026-12-16', gateQrDate: '2026-12-31' });
  assert.equal(render().src, '別張碼', '活動沒設自訂碼時，球友當天看到場館預設碼，長老也要看到同一張');
  // 重開彈窗：活動還掛著改期前的自訂碼
  values = []; venue.gateQr = ''; Object.assign(ev, { gateQr: '改期前的碼', gateQrFrom: '2026-12-12', gateQrDate: '2026-12-12' });
  assert.equal(render().src, 'img:場館碼'); assert.match(JSON.stringify(render().modal.children), /月公用門禁碼，不需上傳/, '顯示公用碼時，說明不能寫成自訂碼');
  await upload();
  assert.deepEqual(saved.at(-1), ['活動', 'img:上傳碼', '2026-12-25', '2026-12-25'], '舊效期不含活動日期時改帶活動日期');
});

test('備份下載建立 JSON 檔並釋放暫存網址，失敗時不產生檔案且可重試', async () => {
  const clicked = [], messages = [], revoked = [], saved = new Map(), states = [], refs = [];
  let fail = true, stateCursor = 0, refCursor = 0, mounted = false;
  const ctx = vm.createContext({ Blob, todayKey: () => '2026-10-15',
    useState(initial) {
      const index = stateCursor++;
      if (index >= states.length) states[index] = initial;
      return [states[index], value => { states[index] = value; }];
    },
    useRef(value) { const index = refCursor++; return refs[index] ??= { current: value }; },
    useEffect(run) { if (!mounted) { mounted = true; run(); } },
    window: { addEventListener() {} },
    localStorage: { getItem: key => saved.get(key) ?? null, setItem: (key, record) => saved.set(key, record) },
    URL: { createObjectURL: blob => { assert.equal(blob.type, 'application/json'); return 'blob:backup'; }, revokeObjectURL: url => revoked.push(url) },
    document: { createElement: () => ({ click() { clicked.push({ href: this.href, name: this.download }); }, remove() {} }), body: { appendChild() {} } },
    setTimeout: fn => fn()
  });
  vm.runInContext(html.slice(html.indexOf('  function backupReminderDue('), html.indexOf('  function BackupReminder(')), ctx);
  const render = () => {
    stateCursor = 0; refCursor = 0;
    return ctx.useBackupReminder('owner-id', async route => {
      assert.equal(route, 'backup');
      if (fail) throw new Error('需要掌門權限');
      return { format: 'luoyun-data-v1', events: [] };
    }, (message, type) => messages.push({ message, type }));
  };
  render();
  await render().download();
  assert.deepEqual(messages[0], { message: '需要掌門權限', type: 'bad' });
  assert.equal(clicked.length, 0);
  assert.equal(saved.size, 0);
  assert.equal(render().due, true);

  fail = false;
  await render().download();
  assert.deepEqual(clicked, [{ href: 'blob:backup', name: 'luoyun-backup-2026-10-15.json' }]);
  assert.deepEqual(revoked, ['blob:backup']);
  assert.equal(messages[1].type, 'ok');
  assert.equal(render().due, false);
  assert.equal(render().lastDownload, '2026-10-15');
  assert.deepEqual([...saved.values()].map(JSON.parse), [{ lastDownload: '2026-10-15' }]);
  assert.equal(render().backingUp, false);
});

test('門禁線性同餘公式命中全部 14 組歷史樣本，並支援 Base64 解析與偏移校正', () => {
  const swordJs = readFileSync(new URL('../public/sword-qr.js', import.meta.url), 'utf8');
  const win = { atob: s => Buffer.from(s, 'base64').toString('binary') };
  const ctx = vm.createContext({ window: win, atob: win.atob });
  vm.runInContext(swordJs, ctx);
  const sqr = win.SwordQR;

  const expected = [
    ['2026-02-23', 'QRCo16H4765210910867232'],
    ['2026-03-01', 'QRCo16H5750618259972192'],
    ['2026-03-15', 'QRCo16H2422661316803232'],
    ['2026-04-01', 'QRCo16H3408068665908192'],
    ['2026-04-15', 'QRCo16H0080111722739232'],
    ['2026-05-01', 'QRCo16H1065519071844192'],
    ['2026-05-15', 'QRCo16H7737562128675232'],
    ['2026-06-01', 'QRCo16H8722969477780192'],
    ['2026-06-15', 'QRCo16H5395012534611232'],
    ['2026-07-01', 'QRCo16H6380419883716192'],
    ['2026-07-15', 'QRCo16H3052462940547232'],
    ['2026-08-01', 'QRCo16H4037870289652192'],
    ['2026-08-17', 'QRCo16H0709913346483232'],
    ['2026-08-31', 'QRCo16H0709913346483232'],
    ['2026-09-01', 'QRCo16H1695320695588192'],
    ['2026-10-12', 'QRCo16H9352771101524192'],
    ['2026-10-26', 'QRCo16H6024814158355232']
  ];
  for (const [dateStr, code] of expected) {
    assert.equal(sqr.predictCode(dateStr).code, code, dateStr + ' 推算碼應完全吻合');
  }

  const cal = sqr.calibrateOffset('2026-10-26', 'UVJDbzE2SD    YwMjQ4MTQxNTgzNTUyMzIK    CgoKCg==');
  assert.equal(cal.code, 'QRCo16H6024814158355232');
  assert.equal(cal.isDefaultOffset, true);
  assert.equal(cal.offsetB, '2849449904504832');
  assert.equal(cal.mod160Ok, true);
  assert.equal(sqr.calibrateOffset('2027-01-01', '6180758041700192').matchedYearModel, 'YYYYMMDD');
  assert.equal(sqr.calibrateOffset('2027-01-01', '2325122319332192').matchedYearModel, '連續月份');
  assert.equal(sqr.calibrateOffset('2027-01-01', '0435717448100192').matchedYearModel, '每年重設');

  const grid = sqr.encodeQrV3H('QRCo16H6024814158355232');
  assert.equal(grid.length, 29);
  assert.equal(grid[0].length, 29);
});

test('下載 .ics 每一行都是合法欄位，說明保留換行、標點與活動短網址', async () => {
  let blob;
  const ctx = vm.createContext({ Blob, location: { origin: 'https://example.test' }, downloadBlob: value => { blob = value; } });
  vm.runInContext(html.match(/  function eventLink\(.*\r?\n/)[0]
    + html.slice(html.indexOf('  function getEventDatesUTC('), html.indexOf('  function downloadBlob(')), ctx);
  ctx.downloadIcs({ id: 'c3239431-e14c-434a-b0a0-bc8e6e5f8ac8', title: '補假, 羽球; 團', date: '2026-12-25', dateText: '12/25 (五)',
    startTime: '09:00', endTime: '14:00', place: 'A,B 館', fee: 220, courts: 4 });
  const lines = (await blob.text()).split('\r\n');
  for (const line of lines) { assert.match(line, /^[A-Z-]+:/); assert.ok(!line.includes('\n'), line); }
  assert.ok(lines.includes('SUMMARY:【落雲宗】補假\\, 羽球\\; 團')); assert.ok(lines.includes('LOCATION:A\\,B 館'));
  const details = lines.find(line => line.startsWith('DESCRIPTION:')).slice(12).replace(/\\(.)/g, (_, c) => c === 'n' ? '\n' : c).split('\n');
  assert.equal(details.length, 6); assert.equal(details[2], '地點：A,B 館'); assert.equal(details[5], '活動連結：https://example.test/c32394');
});
