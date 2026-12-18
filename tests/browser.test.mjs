import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
});
after(async () => await browser?.close());

// Both hosts are intercepted. No real monitor data or network is needed in CI.
const nodes = Array.from({ length: 15 }, (_, i) => ({
  uuid: 'node-' + i,
  name: '节点 ' + i,
  group: i < 6 ? '韩国' : '中国',
  region: i < 6 ? 'KR' : '🇨🇳',
  cpu_cores: 2,
  os: 'Debian 13',
  arch: 'amd64',
  mem_total: 4096,
  disk_total: 8192,
}));
function sample(count, cpu) {
  const online = nodes.slice(0, count).map((n) => n.uuid);
  return JSON.stringify({
    status: 'success',
    data: {
      online,
      data: Object.fromEntries(
        online.map((id) => [
          id,
          {
            cpu: { usage: cpu },
            ram: { used: 2048 },
            disk: { used: 2048 },
            uptime: 1200,
            network: { down: 1234, up: 123, totalUp: 99999, totalDown: 88888 },
          },
        ]),
      ),
    },
  });
}
async function open(t, { preview = false, mobile = false } = {}) {
  const start = preview ? 'https://demo.invalid/komari-theme-skirk/' : 'https://monitor.invalid/';
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1380, height: 950 },
    hasTouch: mobile,
    isMobile: mobile,
  });
  const errors = [],
    requests = [],
    connections = [];
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.route('**/*', async (route) => {
    const url = route.request().url().split('?')[0];
    requests.push(url);
    if (!url.startsWith(start)) {
      errors.push(url);
      return route.abort();
    }
    let path = url.slice(start.length);
    if (path === 'api/public' && !preview) return route.fulfill({ json: { data: { sitename: 'Test' } } });
    if (path === 'api/nodes' && !preview) return route.fulfill({ json: { data: nodes } });
    if (!path || path.startsWith('instance/')) path = 'index.html';
    if (!/^(?:index\.html|assets\/)/.test(path)) {
      errors.push(path);
      return route.abort();
    }
    await route.fulfill({ path: (preview ? 'docs/' : 'dist/') + path });
  });
  await page.routeWebSocket('**/api/clients', (socket) => {
    connections.push(socket);
    socket.latest = sample(14, 12);
    socket.onMessage((msg) => {
      if (msg === 'get' && connections.at(-1) === socket) {
        socket.send(socket.latest);
      }
    });
  });
  await page.addInitScript(() => {
    const NativeDate = Date;
    window.hour = 7;
    window.Date = class extends NativeDate {
      constructor(...args) {
        super(...(args.length ? args : [2026, 1, 3, window.hour]));
      }
    };
    const timer = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...args) => {
      if (ms === 90000) window.rest = fn;
      return timer(fn, ms, ...args);
    };
  });
  await page.goto(start);
  await page.waitForSelector('.node-card.online');
  await page.waitForFunction(() => document.querySelector('.stat-grid skirk-lens[ready]'));
  return { page, requests, connections, start };
}

test('desktop keeps the summary, nodes and selected filters across dashboard views', async (t) => {
  const { page: p } = await open(t);
  await p.evaluate(() => {
    window.summary = document.querySelector('.stat-grid');
    window.first = document.querySelector('.node-card');
    window.lens = first.querySelector('skirk-lens');
  });
  await p.fill('#search-input', '节点 0');
  for (const key of ['stats', 'network', 'list']) {
    await p.locator('.orbit-nav [data-page=' + key + ']').press('Enter');
    await p.waitForFunction(
      (mode) => document.querySelector('#view').dataset.mode === mode,
      key === 'list' ? 'list' : 'report',
    );
    assert(
      await p.evaluate(
        () => summary.isConnected && first.isConnected && first.querySelector('skirk-lens') === lens,
      ),
    );
  }
  assert.equal(await p.inputValue('#search-input'), '节点 0');
  await p.click('.node-card .nc-title');
  await p.waitForSelector('.d-card');
  await p.click('[data-back]');
  assert.equal(await p.inputValue('#search-input'), '节点 0');
  await p.emulateMedia({ contrast: 'more' });
  await p.waitForFunction(() => !document.querySelector('.node-card>skirk-lens[ready]'));
});

test('realtime readings reuse DOM, defer offscreen work and reset presence on reconnect', async (t) => {
  const { page: p, connections } = await open(t);
  const send = (count, cpu) => {
    const socket = connections.at(-1);
    socket.latest = sample(count, cpu);
    socket.send(socket.latest);
  };
  const expectCPU = (val) =>
    p.waitForFunction((v) => document.querySelector('.node-card .pct').textContent === v, val + '.0%');
  await p.emulateMedia({ contrast: 'more', reducedMotion: 'reduce' });
  await p.locator('.node-card').first().scrollIntoViewIfNeeded();
  send(14, 30);
  await expectCPU(30);
  await p.evaluate(() => {
    const grid = document.querySelector('#nodes-grid');
    window.spark = grid.querySelector('.spark path');
    window.mutations = 0;
    new MutationObserver((rows) => {
      for (const r of rows)
        for (const node of [...r.addedNodes, ...r.removedNodes]) if (node.nodeType === 1) window.mutations++;
    }).observe(grid, { subtree: true, childList: true });
  });
  send(14, 61);
  await expectCPU(61);
  assert(await p.evaluate(() => spark.isConnected && mutations === 0));
  const far = p.locator('[data-node="node-12"] .pct').first();
  assert.notEqual(await far.innerText(), '61.0%');
  await far.scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelector('[data-node="node-12"] .pct').textContent === '61.0%');
  send(15, 62);
  await p.waitForSelector('#pet-speech');
  assert.match(await p.innerText('#pet-speech'), /1 台节点恢复在线/);
  await p.evaluate(() => (document.querySelector('#pet-speech').hidden = true));
  await connections.at(-1).close();
  await p.waitForFunction(
    () => document.querySelector('#conn').dataset.state === 'reconnecting',
    {},
    { polling: 50 },
  );
  await p.waitForFunction(() => document.querySelector('#conn').dataset.state === 'live');
  assert.equal(connections.length, 2);
  assert(await p.isHidden('#pet-speech'));
  const hide = (hidden) =>
    p.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  assert.equal(await p.getAttribute('#conn', 'data-state'), 'paused');
  await hide(false);
  await p.waitForFunction(() => document.querySelector('#conn').dataset.state === 'live');
  assert.equal(connections.length, 3);
  assert(await p.isHidden('#pet-speech'));
});

test('touch swipe, groups, status and reduced motion', async (t) => {
  const { page: p } = await open(t, { mobile: true });
  // Let the first card settle and confirm the hit target before sending real touch input.
  await p.evaluate(() => document.fonts.ready);
  const card = p.locator('#nodes-grid .node-card').first();
  await card.scrollIntoViewIfNeeded();
  const position = { x: 260, y: 120 };
  await card.click({ position, trial: true });
  const box = await card.boundingBox();
  const y = box.y + position.y;
  const cd = await p.context().newCDPSession(p);
  const touch = (type, offset) =>
    cd.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: offset == null ? [] : [{ x: box.x + position.x - offset, y, id: 1 }],
    });
  await touch('touchStart', 0);
  for (const offset of [29, 80, 208]) await touch('touchMove', offset);
  await p.waitForSelector('.slide-copy', { state: 'attached' });
  await touch('touchEnd');
  await p.waitForSelector('.slide-copy', { state: 'detached' });
  assert.equal(await p.locator('#nodes-grid .node-card').count(), 14);
  await p.click('#group-seg [data-group="韩国"]');
  await p.waitForSelector('.slide-copy', { state: 'detached' });
  assert.equal(await p.locator('#nodes-grid .node-card').count(), 6);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.click('#group-seg [data-group=all]');
  await p.click('#status-seg [data-status=offline]');
  assert.equal(await p.locator('.slide-copy').count(), 0);
  assert.equal(await p.locator('#nodes-grid .node-card').count(), 1);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('mobile Pages preview uses demo data, local phases, pet interactions and deep links', async (t) => {
  const { page: p, requests, connections, start } = await open(t, { preview: true, mobile: true });
  // A demo with identical timestamps collapses the initial chart into a vertical line.
  await p.waitForFunction(() => {
    const path = document.querySelector('#mini-cpu path');
    return path && new Set(path.getAttribute('d').match(/[ML][0-9.]+/g).map(point => point.slice(1))).size >= 25;
  });
  for (const [hour, phase] of [
    [4, 'night'],
    [5, 'dawn'],
    [9, 'day'],
    [17, 'dusk'],
    [20, 'night'],
  ]) {
    await p.evaluate((h) => {
      window.hour = h;
      dispatchEvent(new Event('focus'));
    }, hour);
    assert.equal(await p.getAttribute('body', 'data-phase'), phase);
  }
  await p.click('#appearance-btn');
  await p.click('[data-mode="dusk"]');
  await p.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 91000;
    window.rest();
    Date.now = now;
  });
  await p.waitForSelector('.sleeping .sleep-mark');
  await p.tap('#pet');
  await p.waitForSelector('#pet-menu');
  await p.tap('#pet-face');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.sleeping').count(), 0);
  await p.locator('.node-card .nc-title').first().click();
  await p.waitForSelector('.d-card');
  assert(p.url().startsWith(start + '?instance='));
  await p.reload();
  await p.waitForSelector('.d-card');
  assert.equal(await p.getAttribute('body', 'data-phase'), 'dusk');
  await p.click('[data-back]');
  await p.waitForSelector('.node-card');
  assert.equal(p.url(), start);
  assert.equal(await p.locator('.node-card').count(), 8);
  assert.equal(connections.length, 0);
  assert(!requests.some((url) => url.includes('/api/')));
  assert(requests.some((url) => url.includes('day-mobile-')));
  assert(!requests.some((url) => url.match(/day-[a-f\d]{16}\.webp/)));
});

test('third banner fades from its own left edge at dawn and dusk across breakpoints', async (t) => {
  const { page } = await open(t, { preview: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 840 });
    const faded = await page.evaluate(() => {
      const picture = document.querySelector('.sky-picture');
      const matches = [];
      for (const phase of ['dawn', 'day', 'dusk', 'night']) {
        document.querySelector(`#phase-picker [data-mode="${phase}"]`).click();
        for (const button of document.querySelectorAll('[data-scene]')) {
          button.click();
          const mask = getComputedStyle(picture).maskImage;
          if (mask.startsWith('linear-gradient(90deg, rgba(0, 0, 0, 0)')) {
            matches.push([phase, button.dataset.scene]);
          }
        }
      }
      return matches;
    });
    assert.deepEqual(faded, [['dawn', '2'], ['dusk', '2']], 'viewport width ' + width);
  }
});

test('mobile filters reuse cards and apply websocket changes after sliding', async (t) => {
  const { page, connections } = await open(t, { mobile: true });
  await page.locator('#status-seg').scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    window.savedCards = Array.from(document.querySelectorAll('#nodes-grid .node-card'));
    document.querySelector('[data-status=online]').click();
    document.querySelector('.node-track').getAnimations()[0].pause();
  });
  assert.equal(await page.locator('.slide-copy').count(), 1);
  assert.equal(await page.locator('skirk-lens .lg-surface, svg filter').count(), 0);
  const socket = connections.at(-1);
  socket.latest = sample(15, 65);
  socket.send(socket.latest);
  await page.waitForSelector('#pet-speech');
  assert.equal(await page.locator('#nodes-grid .node-card').count(), 14);
  await page.evaluate(() => document.querySelector('.node-track').getAnimations()[0].finish());
  await page.waitForSelector('#nodes-grid [data-node="node-14"].online');
  await page.waitForFunction(() => savedCards[0].querySelector('.pct').textContent === '65.0%');
  assert(await page.evaluate(() => savedCards.every((card, i) =>
    document.querySelector('#nodes-grid').children[i] === card)));
  await page.emulateMedia({ contrast: 'more' });
  await page.waitForFunction(() => !document.querySelector('skirk-lens[ready]'));
  await page.emulateMedia({ contrast: 'no-preference' });
  await page.waitForSelector('.node-card skirk-lens[ready]', { state: 'attached' });
});

test('changing viewport restores desktop refraction without duplicate lenses', async (t) => {
  const { page } = await open(t);
  const selector = '.stat-grid skirk-lens .lg-surface__copy';
  await page.waitForSelector(selector);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-light-glass'));
  assert.equal(await page.locator('skirk-lens .lg-surface').count(), 0);
  await page.setViewportSize({ width: 1380, height: 950 });
  await page.waitForSelector(selector);
  assert.equal(await page.locator('.orbit-nav .rail-lens .lg-surface').count(), 1);
});

test('mobile glass follows the wallpaper and shares cached textures during a swipe', async (t) => {
  const { page } = await open(t, { mobile: true });
  await page.evaluate(() => {
    document.querySelector('[data-mode=day]').click();
    document.querySelector('.nodes-toolbar').scrollIntoView();
    scrollBy(0, -100);
  });
  const ready = () => page.waitForFunction(() =>
    document.querySelector('#nodes-grid .node-card img.mobile-reflection')?.naturalWidth > 0);
  await ready();
  const day = await page.evaluate(() => {
    const img = document.querySelector('#nodes-grid .mobile-reflection');
    const slot = img.dataset.box;
    document.querySelector('[data-status=offline]').click();
    const move = document.querySelector('.node-track').getAnimations()[0];
    move.pause();
    move.currentTime = 100;
    return { src: img.src, slot };
  });
  assert(day.src.startsWith('data:image/'));
  assert(await page.evaluate((src) => {
    const out = document.querySelector('.slide-copy .mobile-reflection');
    const into = document.querySelector('#nodes-grid .mobile-reflection');
    return out?.src === src && into?.src === src;
  }, day.src));
  await page.evaluate(() => document.querySelector('.node-track').getAnimations()[0].finish());
  await page.waitForSelector('.slide-copy', { state: 'detached' });
  await page.evaluate(() => document.querySelector('[data-mode=night]').click());
  await ready();
  assert(await page.evaluate((src) => document.querySelector('#nodes-grid .mobile-reflection').src !== src, day.src));
  await page.emulateMedia({ contrast: 'more' });
  await page.waitForFunction(() => !document.querySelector('.mobile-reflection'));
  await page.emulateMedia({ contrast: 'no-preference' });
  await ready();
  await page.evaluate(() => { document.querySelector('#bg-wallpaper').style.backgroundImage = 'none'; });
  await page.waitForFunction(() => !document.querySelector('.mobile-reflection'));
  assert.equal(await page.locator('#nodes-grid .node-card.online').count(), 0);
  assert.equal(await page.locator('#nodes-grid .node-card.offline').count(), 1);
});
