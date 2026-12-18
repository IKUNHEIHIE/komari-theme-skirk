import { pane, ic } from './icons.js';
import { state, historyPoints } from '../core/store.js';
import { $, clamp, $$, setAttr, setText, mobile, reduce } from '../core/ui.js';
import { bytes, pct } from '../core/format.js';

function summaryMarkup() {
  const tile = (icon, name, content) => `<section class="stat glass-card">${pane}
     <div class="tile-name">${ic(icon)}${name}</div>${content}</section>`;
  const pair = (a, b) =>
    `<div class="duo"><span>${ic('down')}<b id="${a}">—</b></span><span>${ic('up')}<b id="${b}">—</b></span></div>`;
  return `<div class="stat-grid">
    ${tile(
      'server',
      '在线节点',
      `<div class="big-num"><b id="stat-online">—</b><small> / ${state.nodes.length}</small></div>
      <span id="offline-count"></span><div class="dial"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/><circle id="arc" cx="30" cy="30" r="25" pathLength="100" stroke-dasharray="0 100"/></svg><b id="ratio">—</b></div>`,
    )}
    ${tile('cpu', '平均 CPU', '<div class="big-num" id="stat-cpu">—</div><div id="mini-cpu" class="mini"></div>')}
    ${tile('network', '实时网络速率', pair('stat-down', 'stat-up') + '<div id="mini-net" class="mini"></div>')}
    ${tile('traffic', '累计流量', pair('stat-in', 'stat-out') + '<div class="split-bar"><i></i></div>')}
  </div>`;
}
function paintChart(host, keys, mini = false) {
  const data = historyPoints.slice(mini ? -30 : -90);
  const values = data.flatMap((d) => keys.map((k) => d[k])).filter(Number.isFinite);
  if (data.length < 2 || !values.length) {
    if (!$('.waiting', host)) host.innerHTML = '<small class="waiting">等待采样</small>';
    return;
  }
  const rates = keys.includes('up');
  const max = !mini && !rates ? 100 : Math.max(1, ...values) * 1.1;
  const end = data.at(-1).time,
    start = data[0].time;
  const w = mini ? 240 : 900,
    h = mini ? 30 : 180;
  const paths = keys.map((k) => {
    let d = '',
      prev = null;
    for (const s of data) {
      if (!Number.isFinite(s[k])) {
        prev = null;
        continue;
      }
      const x = ((s.time - start) * w) / Math.max(1, end - start),
        y = h - 3 - clamp(s[k] / max, 0, 1) * (h - 6);
      d += (prev && s.time - prev < 6000 ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      prev = s.time;
    }
    return d;
  });
  if (!host.querySelector('svg')) {
    const svg = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" fill="none" aria-hidden="true">${keys.map((k) => `<path stroke="var(--${k})" stroke-width="${mini ? 1.9 : 2.4}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`;
    host.innerHTML = mini
      ? svg
      : `<div class="plot"><div class="axis"><span></span><span></span><span></span></div>${svg}</div><div class="axis-time"><span></span><span></span></div>`;
  }
  $$('path', host).forEach((path, i) => setAttr(path, 'd', paths[i]));
  if (mini) return;
  $$('.axis span', host).forEach((el, i) =>
    setText(el, rates ? bytes(max * (1 - i / 2), true) : pct(max * (1 - i / 2))),
  );
  $$('.axis-time span', host).forEach((el, i) =>
    setText(el, new Date(i ? end : start).toLocaleTimeString('zh-CN', { hour12: false })),
  );
}
// Animate values only within a unit. Do not interpolate through a unit change.
function number(id, value, format = String) {
  const el = document.getElementById(id);
  const old = el.previousValue;
  el.previousValue = value;
  cancelAnimationFrame(el.frame);
  const final = value == null ? '—' : format(value);
  if (
    old == null ||
    value == null ||
    old === value ||
    reduce.matches ||
    mobile.matches ||
    format(old).split(' ')[1] !== final.split(' ')[1]
  ) {
    setText(el, final);
    return;
  }
  const start = performance.now();
  const tick = (t) => {
    if (!el.isConnected) return;
    const p = clamp((t - start) / 390, 0, 1);
    setText(el, p === 1 ? final : format(old + (value - old) * (1 - (1 - p) ** 3)));
    if (p < 1) el.frame = requestAnimationFrame(tick);
  };
  el.frame = requestAnimationFrame(tick);
}
function updateStats() {
  if (!$('#stat-online')) return;
  const s = historyPoints.at(-1);
  if (!s) return;
  const total = state.nodes.length;
  const rate = total ? (100 * s.count) / total : 0;
  number('stat-online', s.count, (v) => String(Math.round(v)));
  setText(
    $('#offline-count'),
    total - s.count ? `${total - s.count} 台离线` : total ? '全部在线' : '暂无节点',
  );
  setAttr($('#arc'), 'stroke-dasharray', rate + ' 100');
  setText($('#ratio'), total ? Math.round(rate) + '%' : '—');
  number('stat-cpu', s.cpu, pct);
  number('stat-down', s.down, (v) => bytes(v, true));
  number('stat-up', s.up, (v) => bytes(v, true));
  number('stat-in', s.incoming, bytes);
  number('stat-out', s.out, bytes);
  paintChart($('#mini-net'), ['down', 'up'], true);
  paintChart($('#mini-cpu'), ['cpu'], true);
  const bar = $('.split-bar');
  const sum = s.incoming + s.out;
  bar.hidden = !sum || s.incoming == null || s.out == null;
  bar.firstChild.style.width = (sum ? (s.incoming / sum) * 100 : 0) + '%';
  bar.title = `下行 ${bytes(s.incoming)} · 上行 ${bytes(s.out)}`;
}

export { updateStats, summaryMarkup, paintChart };
