import { Transport } from './core/websocket.js';
import { render, drawPage, bindGlobal } from './core/router.js';
import { state, historyPoints, measure } from './core/store.js';
import { demoSnapshot, demoNodes } from './core/demo.js';
import { onPresence } from './components/companion.js';
import { updateConn, buildShell } from './components/shell.js';
import { numeric } from './core/format.js';
import { preview, $ } from './core/ui.js';
import { apiGet } from './core/api.js';
import { setWallpaper } from './components/appearance.js';

import './effects/skirk.js';
const transport = new Transport(setConn, onSnapshot);
let demoTimer,
  demoTick = 0,
  frame = 0;
function requestRender() {
  if (!frame && !document.hidden)
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!document.hidden) render();
    });
}
function refresh() {
  if (state.mode === 'demo') onSnapshot(demoSnapshot(++demoTick));
  else if (transport.ws?.readyState === 1) transport.request();
  else if (!loading) load();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    transport.suspend();
    cancelAnimationFrame(frame);
    frame = 0;
  } else {
    transport.resume();
    if (state.mode === 'demo') refresh();
    else requestRender();
  }
});
function setConn(s) {
  if (s !== 'live') onPresence(null);
  state.connection = s;
  if (s !== 'live') updateConn();
}

/* ---------------- snapshot handling ---------------- */
function onSnapshot(snap, sampledAt = Date.now()) {
  if (state.connection === 'live') onPresence(snap.online);
  state.online = snap.online;
  state.reports = snap.reports;
  state.lastUpdate = sampledAt;
  historyPoints.push(measure());
  if (historyPoints.length > 90) historyPoints.shift();
  for (const n of state.nodes) {
    if (!snap.online.has(n.uuid)) continue;
    const r = snap.reports[n.uuid];
    if (!r) continue;
    const arr = state.samples.get(n.uuid) || [];
    arr.push(numeric(r.cpu && r.cpu.usage));
    if (arr.length > 40) arr.shift();
    state.samples.set(n.uuid, arr);
  }
  requestRender();
}

let loading = false;

async function load() {
  if (loading) return;
  loading = true;
  onPresence(null);
  state.connection = 'connecting';
  if (preview) return startDemo();
  try {
    transport.stop();

    const [pub, nodes] = await Promise.all([apiGet('/api/public'), apiGet('/api/nodes')]);
    state.settings = { sitename: pub.sitename || 'SKIRK MONITOR', description: pub.description || '' };
    state.theme = pub.theme_settings || {};
    applyTheme();
    state.nodes = Array.isArray(nodes) ? nodes.filter((n) => !n.hidden) : [];
    state.mode = 'live';
    transport.start();
  } catch (err) {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      loading = false;
      setConn('error');
      if (!state.nodes.length)
        $('#view').innerHTML = '<div class="empty-state">暂时无法获取监控数据，请点击顶部刷新重试。</div>';
      bootDone();
      return;
    }
    return startDemo();
  }
  ready();
}
function startDemo() {
  clearInterval(demoTimer);
  state.mode = 'demo';
  state.settings = {
    sitename: preview ? 'Skirk · 演示' : 'SKIRK MONITOR',
    description: '演示模式 · 未连接 Komari 后端时的示例数据',
  };
  state.theme = {
    accent: '浅蓝',
    background_enabled: true,
    background_blur: 6,
    background_overlay: 40,
    show_sparkline: true,
  };
  applyTheme();
  state.nodes = demoNodes();
  state.connection = 'demo';
  // Spread the example history across one minute, like the live 2s poll.
  const now = Date.now();
  for (let t = -30; t <= 0; t++) onSnapshot(demoSnapshot(t), now + t * 2000);
  demoTimer = setInterval(() => {
    if (!document.hidden) {
      demoTick++;
      onSnapshot(demoSnapshot(demoTick));
    }
  }, 2000);
  ready();
}
function ready() {
  loading = false;
  drawPage();
  bootDone();
}

function applyTheme() {
  const t = state.theme || {};
  document.body.dataset.accent = t.accent || '浅蓝';

  const blur = numeric(t.background_blur);
  const overlay = numeric(t.background_overlay);
  document.documentElement.style.setProperty('--bg-blur', (blur != null ? blur : 8) + 'px');
  setWallpaper();
  if (overlay != null) document.documentElement.style.setProperty('--bg-overlay', (overlay / 100).toString());
  // name
  const bn = $('#brand-name');
  if (bn) bn.textContent = (state.settings.sitename || 'SKIRK MONITOR').toUpperCase();
  document.title = (state.settings.sitename || 'SKIRK') + ' · Komari Monitor';
}

function bootDone() {
  const b = $('#boot');
  if (b) {
    b.classList.add('hidden');
    setTimeout(() => b.remove(), 600);
  }
}

/* ---------------- init ---------------- */
function init() {
  state.appearance = document.body.dataset.appearance;
  buildShell(refresh);
  bindGlobal();
  const pn = $('#brand-name');
  if (pn) pn.textContent = 'SKIRK MONITOR';
  load();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
