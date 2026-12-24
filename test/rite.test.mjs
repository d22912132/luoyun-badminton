import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .match(/<script id="rite-js">([\s\S]*?)<\/script>/)[1];

test('skipping the curtain before its first frame cancels startup and reports completion once', () => {
  const classes = new Set(), frames = [], timers = new Map(), listeners = {}, messages = [];
  let nextTimer = 0, removed = 0, geometryReads = 0;
  const root = { classList: { contains: () => true, remove() {} } };
  const rite = {
    classList: { contains: key => classes.has(key), add: key => classes.add(key) },
    parentNode: { removeChild() { removed++; } },
    querySelector: () => ({ querySelector() {} }),
    addEventListener: (name, fn) => { listeners[name] = fn; },
    getBoundingClientRect() { geometryReads++; throw new Error('Dismissed curtain must not build geometry'); }
  };
  const window = {
    setTimeout: fn => { timers.set(++nextTimer, fn); return nextTimer; },
    addEventListener() {},
    parent: { postMessage: message => messages.push(message) }
  };
  runInNewContext(script, {
    window, document: { documentElement: root, getElementById: () => rite, readyState: 'complete' },
    location: { search: '', origin: 'http://localhost' },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: fn => frames.push(fn),
    clearTimeout: id => timers.delete(id), clearInterval() {},
    sessionStorage: { setItem() {} }
  });
  listeners.click();
  listeners.click();
  while (frames.length) frames.shift()();
  for (const [id, fn] of timers) { timers.delete(id); fn(); }
  assert.equal(removed, 1);
  assert.equal(geometryReads, 0);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].rite, 'done');
});

function player(tall, reduced = false) {
  const events = {}, frames = [], timers = new Map(), messages = [], reads = [], paints = [];
  const parent = { postMessage: ({ rite }) => messages.push(rite) };
  const location = { search: '?rite=1&embedded=1&hold=1', origin: 'https://club.example' };
  const register = (type, fn) => { events[type] = fn; };
  const window = {
    parent, addEventListener: register,
    setTimeout(fn, ms) { timers.set(ms, fn); return ms; }
  };
  let plays = 0;
  const video = {
    videoWidth: tall ? 6 : 3, videoHeight: tall ? 3 : 6, readyState: 4, currentTime: 0,
    play() { plays++; return Promise.resolve(); }, pause() {}, addEventListener: register
  };
  const output = {
    drawImage(...args) { paints.push(args.slice(1)); },
    putImageData(image) { paints.push([image.data[3], image.data[7], image.data[11]]); },
    clearRect() { paints.push('clear'); }
  };
  const packed = {
    drawImage() {},
    getImageData(x, y) {
      reads.push([x,y]);
      return { data: new Uint8ClampedArray([16,0,0,255, 118,0,0,255, 235,0,0,255]) };
    }
  };
  const rite = {
    clientWidth: tall ? 390 : 844, clientHeight: tall ? 844 : 390,
    querySelector: name => name === 'video' ? video : { getContext: () => output },
    classList: { add() {} }, addEventListener: register
  };
  runInNewContext(script, {
    window, location, document: {
      documentElement: { classList: { contains: () => true, remove() {} } },
      getElementById: () => rite, createElement: () => ({ getContext: () => packed })
    },
    matchMedia: () => ({ matches: reduced, addEventListener: register }),
    requestAnimationFrame: fn => frames.push(fn), clearTimeout: id => timers.delete(id),
    sessionStorage: { setItem() {} }
  });
  const start = { origin: location.origin, source: parent, data: { rite: 'start' } };
  return { events, messages, video, reads, paints, start, frames, timers, plays: () => plays };
}

for (const tall of [true, false]) {
  test('九劍破界只回應同源父頁一次，碎裂時依方向套用透明遮罩 ' + (tall ? '直式' : '橫式'), () => {
    const p = player(tall);
    p.frames.shift()();
    assert.equal(p.video.src, '/assets/rite-nine-' + (tall ? 'tall' : 'wide') + '-v1.mp4');
    assert.equal(p.video.muted, true);
    p.events.message(p.start);
    p.events.loadedmetadata();
    assert.deepEqual(p.messages, ['ready']);
    p.events.message({ ...p.start, source: {} });
    p.events.message({ ...p.start, origin: 'https://other.example' });
    assert.equal(p.plays(), 0);
    p.events.message(p.start);
    p.events.message(p.start);
    assert.equal(p.plays(), 1);
    p.frames.shift()();
    assert.deepEqual(p.paints[0], [0,0,3,3,0,0,3,3]);
    assert.equal(p.reads.length, 0);
    p.video.currentTime = 2.2;
    p.frames.shift()();
    assert.deepEqual(p.reads, [[0,0], tall ? [3,0] : [0,3]]);
    assert.deepEqual(p.paints[1], [0,118,255]);
    p.video.currentTime = 2.4;
    p.frames.shift()();
    assert.equal(p.paints[2], 'clear');
    p.events.ended();
    p.events.error();
    p.events.message(p.start);
    p.frames.shift()();
    assert.deepEqual(p.messages, ['ready', 'done']);
    assert.equal(p.frames.length, 0);
    assert.equal(p.plays(), 1);
  });
}

test('減少動態效果免載入，媒體失敗或逾時均直接回到首頁', () => {
  const off = player(true, true);
  assert.equal(off.frames.length, 0);
  assert.deepEqual(off.messages, ['done']);
  for (const cause of ['error', 'timeout']) {
    const p = player(true);
    p.frames.shift()();
    if (cause === 'error') p.events.error();
    else p.timers.get(5000)();
    p.events.loadedmetadata();
    p.events.message(p.start);
    assert.deepEqual(p.messages, ['done']);
    assert.equal(p.plays(), 0);
  }
});
