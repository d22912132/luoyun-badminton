import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../public/demo-tabs.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function loadDemo(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  function element(tab) {
    const classes = new Set();
    return {
      getAttribute: () => tab,
      addEventListener(name, fn) { this[name] = fn; },
      classList: {
        contains: name => classes.has(name),
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name))
      }
    };
  }
  const tabs = ['events', 'members', 'venues', 'admin'].map(element);
  const elements = new Map();
  const document = {
    body: element(),
    documentElement: { style: { setProperty() {} } },
    querySelectorAll: () => tabs,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    }
  };
  runInNewContext(script, { document, lucide: { createIcons() {} }, setTimeout, clearTimeout });
  return { elements, tabs, overlay: document.getElementById('cinematic-fx'), body: document.body };
}

test('展示頁快速重播和切速後，只在最後一段動畫的期限清除特效', t => {
  const { elements, overlay } = loadDemo(t);
  const replay = elements.get('btn-replay');
  t.mock.timers.tick(800);
  replay.click();
  t.mock.timers.tick(100);
  elements.get('btn-speed').click();
  t.mock.timers.tick(300);
  assert.match(overlay.innerHTML, /fx-sword-rift/);
  t.mock.timers.tick(200);
  replay.click();
  t.mock.timers.tick(2199);
  assert.match(overlay.innerHTML, /fx-sword-rift/);
  t.mock.timers.tick(1);
  assert.equal(overlay.innerHTML, '');
});

test('掌門震屏快速切速及切換特效開關後使用最新動畫的計時', t => {
  const { elements, tabs, overlay, body } = loadDemo(t);
  tabs[3].click();
  t.mock.timers.tick(250);
  elements.get('btn-speed').click();
  t.mock.timers.tick(150);
  assert.ok(body.classList.contains('screen-shake'));
  const toggle = elements.get('btn-fx-toggle');
  toggle.click();
  assert.equal(overlay.innerHTML, '');
  assert.ok(!body.classList.contains('screen-shake'));
  toggle.click();
  t.mock.timers.tick(759);
  assert.ok(body.classList.contains('screen-shake'));
  t.mock.timers.tick(1);
  assert.ok(!body.classList.contains('screen-shake'));
  t.mock.timers.tick(1439);
  assert.match(overlay.innerHTML, /fx-seal-drop/);
  t.mock.timers.tick(1);
  assert.equal(overlay.innerHTML, '');
});
