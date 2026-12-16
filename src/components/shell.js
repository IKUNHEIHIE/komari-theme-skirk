import { $, preview, pages, reduce, setText } from '../core/ui.js';
import { pane, ic, rail, action } from './icons.js';
import { state, historyPoints } from '../core/store.js';
import { setupAppearance } from './appearance.js';
import { setupCompanion, updateCompanion } from './companion.js';

function buildShell(refresh) {
  $('#app').innerHTML = `
    <header class="orbit">
      <a class="orbit-brand island" href="${preview ? './' : '/'}" data-page="list">${pane}
        <span class="crest">${ic('crystal')}</span><span id="brand-name">SKIRK</span>
      </a>
      <nav class="orbit-nav seg island" role="radiogroup" aria-label="监控视图">${rail}
        ${Object.entries(pages)
          .map(
            ([key, label]) =>
              `<button type="button" role="radio" aria-checked="${key === 'list'}" data-page="${key}">${ic(key)}${label}</button>`,
          )
          .join('')}
      </nav>
      <div class="orbit-tools island">${pane}
        <span class="conn" id="conn" data-state="connecting" role="status"><i class="dot"></i><span id="conn-text">正在连接</span></span>
        <button class="icon-btn" id="appearance-btn" aria-controls="phase-picker" aria-expanded="false" aria-label="昼夜外观">${action(ic(state.appearance === 'dark' ? 'sun' : 'moon'))}</button>
        <button class="icon-btn" id="refresh-btn" title="立即刷新" aria-label="立即刷新">${action(ic('refresh'))}</button>
        <a class="icon-btn" href="${preview ? 'https://github.com/IKUNHEIHIE/komari-theme-skirk' : '/admin'}" title="${preview ? '主题源码' : '后台管理'}" aria-label="${preview ? '主题源码' : '后台管理'}">${action(ic('gear'))}</a>
      </div>
    </header>
    <main id="view"></main>
    <footer class="footer"><span class="foot-brand">SKIRK · 星渊</span>
      <span>Powered by <a href="https://github.com/komari-monitor/komari">Komari</a></span></footer>`;
  $('#refresh-btn').addEventListener('click', (e) => {
    const icon = e.currentTarget.querySelector('svg');
    if (!reduce.matches)
      icon.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 540 });
    refresh();
  });
  setupAppearance();
  const compact = () => {
    if (scrollY > 68) document.body.classList.add('compact');
    if (scrollY < 22) document.body.classList.remove('compact');
  };
  addEventListener('scroll', compact, { passive: true });
  compact();
  generateDecor();
  setupCompanion();
}

function generateDecor() {
  const stars = $('#bg-stars');
  if (stars) {
    let html = '';
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * 100).toFixed(2),
        y = (Math.random() * 100).toFixed(2);
      const s = (Math.random() * 1.4 + 0.8).toFixed(2);
      const tw = (Math.random() * 4 + 2.5).toFixed(2);
      const delay = (Math.random() * 5).toFixed(2);
      html += `<i class="star" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--tw:${tw}s;animation-delay:-${delay}s"></i>`;
    }
    stars.innerHTML = html;
  }
  const petals = $('#bg-petals');
  if (petals) {
    let html = '';
    for (let i = 0; i < 9; i++) {
      const x = (Math.random() * 100).toFixed(2);
      const dur = (Math.random() * 10 + 13).toFixed(1);
      const delay = (Math.random() * -18).toFixed(1);
      const drift = (Math.random() * 140 - 70).toFixed(0);
      const size = (Math.random() * 6 + 9).toFixed(0);
      html += `<i class="petal" style="left:${x}%;width:${size}px;height:${size}px;--dur:${dur}s;--delay:${delay}s;--drift:${drift}px"></i>`;
    }
    petals.innerHTML = html;
  }
}

const CONN_MAP = {
  connecting: '正在连接',
  live: '实时连接',
  reconnecting: '正在重连',
  stale: '数据过期',
  paused: '已暂停',
  error: '连接异常',
  demo: '演示数据',
};
function updateConn() {
  const el = $('#conn');
  if (!el) return;
  el.dataset.state = state.connection;
  const summary = historyPoints.at(-1);
  const text =
    state.connection === 'live' && summary
      ? summary.count + ' / ' + state.nodes.length + ' 在线'
      : CONN_MAP[state.connection];
  if ($('#conn-text').textContent !== text) $('#conn-text').textContent = text;
  el.title = CONN_MAP[state.connection];
  const tag = $('#pulse-label');
  if (tag) setText(tag, state.connection === 'live' ? '每 2 秒更新' : CONN_MAP[state.connection]);
  updateCompanion();
}

export { updateConn, buildShell };
