'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const APP_SRC = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const SW_SRC = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

function createHarness(isoDate, opts = {}) {
  const store = {};
  const els = new Map();
  const docListeners = {};
  const winListeners = {};
  let vibes = 0, pushes = 0, backs = 0, histState = null;

  const makeEl = () => ({
    style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', disabled: false,
    classList: {
      _s: new Set(),
      add(...a) { a.forEach(x => this._s.add(x)); },
      remove(...a) { a.forEach(x => this._s.delete(x)); },
      contains(x) { return this._s.has(x); },
    },
    addEventListener() {}, querySelectorAll() { return []; }, scrollIntoView() {},
  });
  const getEl = id => { if (!els.has(id)) els.set(id, makeEl()); return els.get(id); };

  const RealDate = Date;
  const fixedMs = new RealDate(isoDate).getTime();
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [fixedMs])); }
    static now() { return fixedMs; }
  }

  const ctx = {
    Date: FakeDate, Math, Set, Map, Array, Object, Number, String, JSON, Blob, RegExp, TypeError, Boolean,
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
    parseInt, setTimeout: () => 1, clearTimeout: () => {},
    navigator: { vibrate: () => { vibes++; } },
    location: { hostname: 'm3hul-raj.github.io', href: 'https://m3hul-raj.github.io/skip-safe/' },
    history: {
      get state() { return histState; },
      pushState(s) { pushes++; histState = s; },
      back() { backs++; if (winListeners.popstate) winListeners.popstate(); },
      go() {}, length: 5,
    },
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    document: {
      body: { style: {}, appendChild() {}, removeChild() {} },
      addEventListener(ev, fn) { (docListeners[ev] = docListeners[ev] || []).push(fn); },
      getElementById: getEl, querySelector: () => makeEl(), querySelectorAll: () => [], createElement: () => makeEl(),
    },
    window: {
      navigator: opts.iosStandalone ? { standalone: true } : {},
      matchMedia: q => ({ matches: Boolean(opts.standalone && q.includes('standalone')) }),
      addEventListener(ev, fn) { winListeners[ev] = fn; },
    },
    FileReader: class { readAsText(f) { this.onload({ target: { result: f } }); } },
  };

  let src = APP_SRC;
  if (opts.threshold !== undefined) {
    src = src.replace(/const THRESHOLD\s*=\s*[\d.]+;/, `const THRESHOLD = ${opts.threshold};`);
  }
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return {
    ctx, store, els, docListeners, winListeners,
    eval: code => vm.runInContext(code, ctx),
    vibes: () => vibes, resetVibes: () => { vibes = 0; },
    historyCounts: () => ({ pushes, backs }),
  };
}

test('calcStats separates planned-skip over-budget from impossible recovery', () => {
  const h = createHarness('2026-10-15T12:00:00');
  const base = h.ctx.calcStats('CA602');
  assert.deepEqual(
    { H: base.H, A: base.A, R: base.R, mustAttend: base.mustAttend, skips: base.skips, imp: base.isRecoveryImpossible, over: base.isOverBudget },
    { H: 8, A: 8, R: 4, mustAttend: 1, skips: 3, imp: false, over: false }
  );

  // Pre-skip all 4 remaining classes: still recoverable if 1 is undone
  for (const r of h.ctx.getScheduled('CA602', '2026-10-16', '2026-11-12')) {
    h.eval(`state.absences.add('${r.k}')`);
  }
  const over = h.ctx.calcStats('CA602');
  assert.equal(over.isRecoveryImpossible, false);
  assert.equal(over.isOverBudget, true);
  assert.equal(over.skips, 0);
  h.ctx.openDetail('CA602');
  assert.match(h.els.get('modal-stats').innerHTML, /undo at least <strong>1<\/strong>/);

  // Miss 4 past classes (A=4, H=8, R=4 -> need 5 of 4): truly impossible
  const h2 = createHarness('2026-10-15T12:00:00');
  for (const r of h2.ctx.getScheduled('CA602', '2026-07-27', '2026-10-15').slice(0, 4)) {
    h2.eval(`state.absences.add('${r.k}')`);
  }
  const imp = h2.ctx.calcStats('CA602');
  assert.equal(imp.isRecoveryImpossible, true);
  assert.equal(imp.isOverBudget, false);
});

test('THRESHOLD drives risk bounds, bar tick, and modal copy', () => {
  const h = createHarness('2026-10-15T12:00:00', { threshold: 0.80 });
  for (const r of h.ctx.getScheduled('CA602', '2026-07-27', '2026-10-15').slice(0, 2)) {
    h.eval(`state.absences.add('${r.k}')`); // 6/8 = 75% -> warning under 80%
  }
  assert.equal(h.ctx.calcStats('CA602').risk, 'warning');
  h.ctx.renderDash();
  assert.ok(h.els.get('subject-list').innerHTML.includes('left:80%'));
  h.ctx.openDetail('CA602');
  assert.ok(h.els.get('modal-stats').innerHTML.includes('80%'));
});

test('load() and importBackup() validate keys, preserve state on bad JSON, and migrate v1 extras', () => {
  const h = createHarness('2026-08-10T12:00:00');
  h.store.ss_data = JSON.stringify({
    a: ["bad'key", '2026-02-30|MA501|II', '2026-08-03|MA501|II'],
    c: [],
    h: ['bad-date', '2026-08-20'],
    e: ["2026-08-10|MA501|EXTRA-1');alert(1)//", '2026-08-10|MA501|EXTRA-0', '2026-08-10|MA501|EXTRA-1'],
  });
  h.ctx.load();
  assert.deepEqual(Array.from(h.eval('state.absences')), ['2026-08-03|MA501|II']);
  assert.deepEqual(Array.from(h.eval('state.customHolidays')), ['2026-08-20']);
  assert.deepEqual(Array.from(h.eval('state.extras')), ['2026-08-10|MA501|EXTRA-1']);

  for (const bad of ['{}', '[]', '"x"', '42', 'null', '{"foo":1}', '{"absences":"x"}', '{"absences":[],"cancellations":null}']) {
    h.ctx.importBackup(bad);
    assert.equal(h.eval('state.absences.size'), 1, `should preserve state on ${bad}`);
  }

  // Legacy v1 EXTRA migrated immediately; XSS payload dropped
  h.ctx.importBackup(JSON.stringify({ extras: ['2026-08-10|MA501|EXTRA', "2026-08-10|MA501|EXTRA-2'x"] }));
  assert.deepEqual(Array.from(h.ctx.findExtras('2026-08-10', 'MA501')), ['2026-08-10|MA501|EXTRA-1']);

  // Valid empty v2 export accepted
  h.ctx.importBackup(JSON.stringify({ absences: [], cancellations: [], customHolidays: [], extras: [], v: 2 }));
  assert.equal(h.eval('state.extras.size'), 0);
});

test('out-of-semester dates clamp view with notice and reject out-of-semester extras', () => {
  const post = createHarness('2026-12-06T12:00:00');
  post.ctx.init();
  assert.equal(post.els.get('today-date').textContent, '12 November 2026');
  assert.equal(post.els.get('class-list').style.display, 'flex');
  assert.equal(post.els.get('semester-notice').style.display, 'flex');
  assert.match(post.els.get('semester-notice').textContent, /Semester ended 12 Nov 2026/);

  post.ctx.openDetail('MA501');
  assert.equal(post.els.get('extra-date-btn').dataset.ds, '2026-11-12');
  post.els.get('extra-date-btn').dataset.ds = '2026-12-06';
  post.ctx.addExtraClass();
  assert.equal(post.eval('state.extras.size'), 0);

  const pre = createHarness('2026-07-01T12:00:00');
  pre.ctx.init();
  assert.equal(pre.els.get('today-date').textContent, '27 July 2026');
  assert.match(pre.els.get('semester-notice').textContent, /Semester starts 27 Jul 2026/);
});

test('back-button interception runs only in standalone PWA mode', () => {
  const browser = createHarness('2026-08-10T12:00:00');
  browser.ctx.init();
  browser.ctx.openDatePicker(new Date(2026, 7, 10), () => {});
  browser.ctx.dismissDatePicker();
  assert.equal(browser.winListeners.popstate, undefined);
  assert.deepEqual(browser.historyCounts(), { pushes: 0, backs: 0 });
  assert.equal(browser.els.get('dp-overlay').classList.contains('active'), false);

  const pwa = createHarness('2026-08-10T12:00:00', { standalone: true });
  pwa.ctx.init();
  pwa.ctx.openDatePicker(new Date(2026, 7, 10), () => {});
  pwa.ctx.dismissDatePicker();
  assert.equal(typeof pwa.winListeners.popstate, 'function');
  assert.equal(pwa.historyCounts().backs, 1);
  assert.equal(pwa.els.get('dp-overlay').classList.contains('active'), false);
});

test('UI labels, skipped extra actions, drag handle, single haptic, and Escape key', () => {
  const fri = createHarness('2026-08-14T12:00:00');
  fri.ctx.renderToday();
  assert.ok(fri.els.get('class-list').innerHTML.includes('CA602 \u00B7 Lab 6'));

  const mon = createHarness('2026-08-10T12:00:00');
  mon.ctx.init();
  mon.eval("state.extras.add('2026-08-10|CA602|EXTRA-1'); state.absences.add('2026-08-10|CA602|EXTRA-1');");
  mon.ctx.renderToday();
  assert.ok(mon.els.get('class-list').innerHTML.includes('<span class="class-meta">MT204</span>'));

  mon.ctx.showDotInfo({ dataset: { k: '2026-08-10|CA602|EXTRA-1', ds: '2026-08-10', period: 'EXTRA-1', extra: 'true' }, classList: { add() {}, remove() {} } });
  const dotHtml = mon.els.get('dot-info').innerHTML;
  assert.ok(dotHtml.includes('Remove Extra'));
  assert.ok(dotHtml.includes('dot-info-status absent'));

  mon.ctx.showActionOverlay('card', { subj: 'CA602', k: '2026-08-10|CA602|EXTRA-1', ds: '2026-08-10' });
  const sheetHtml = mon.els.get('action-sheet').innerHTML;
  assert.ok(sheetHtml.includes('Remove Extra'));
  assert.ok(sheetHtml.includes('drag-handle'));

  mon.ctx.openDetail('MA501');
  mon.resetVibes();
  mon.ctx.markDotAbsent('2026-08-03|MA501|II');
  assert.equal(mon.vibes(), 1);

  // Escape closes overlays in priority order (action-overlay before subject-modal)
  const onKey = mon.docListeners.keydown[0];
  onKey({ key: 'Escape' });
  assert.equal(mon.els.get('action-overlay').classList.contains('active'), false);
  assert.equal(mon.els.get('subject-modal').classList.contains('active'), true);
  onKey({ key: 'Escape' });
  assert.equal(mon.els.get('subject-modal').classList.contains('active'), false);
});

test('service worker handles offline misses without rejecting', async () => {
  const listeners = {};
  const fakeCache = { './index.html': { ok: true, shell: true } };
  const ctx = {
    URL, Promise,
    Response: { error: () => ({ type: 'error' }) },
    caches: {
      match: async req => fakeCache[typeof req === 'string' ? req : req.url],
      open: async () => ({ put: async () => {}, addAll: async () => {} }),
      keys: async () => [],
    },
    fetch: async () => { throw new Error('offline'); },
    self: {
      location: { origin: 'https://m3hul-raj.github.io' },
      addEventListener(ev, fn) { listeners[ev] = fn; },
      skipWaiting() {}, clients: { claim() {} },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(SW_SRC, ctx);
  const fire = req => new Promise(res => listeners.fetch({ request: req, respondWith: p => res(p) }));

  assert.equal((await fire({ method: 'GET', mode: 'navigate', url: 'https://m3hul-raj.github.io/skip-safe/?source=pwa' })).shell, true);
  assert.equal((await fire({ method: 'GET', mode: 'cors', url: 'https://m3hul-raj.github.io/skip-safe/missing.js' })).type, 'error');
  assert.equal((await fire({ method: 'GET', mode: 'no-cors', url: 'https://fonts.gstatic.com/s/inter/a.woff2' })).type, 'error');
});
