import { state, historyPoints, nodeStats } from '../core/store.js';
import { updateStats, summaryMarkup, paintChart } from './charts.js';
import { updateGrid, resetGrid } from './grid.js';
import { pane } from './icons.js';
import { $, $$, reduce, setText } from '../core/ui.js';
import { heroMarkup, bindSky, resumeGallery } from './gallery.js';
import { listMarkup, bindListEvents } from './filters.js';
import { esc, flag, bytes, pct, uptime, numeric } from '../core/format.js';

function updateList() {
  if (state.route.name !== 'list') return;
  // Keep collecting websocket samples, then render the latest one once at rest.
  const moving = $('.node-pager.moving');
  if (moving) {
    moving.addEventListener('grid-slide-end', updateList, { once: true });
    return;
  }
  updateStats();
  updateGrid();
}

// Keep one set of optical surfaces. Only the inner content changes tabs.
function reportFaces(renderFace) {
  return ['stats', 'network']
    .map(
      (name) =>
        `<div data-face="${name}" ${name === state.route.name ? '' : 'inert'}>${renderFace(name === 'network')}</div>`,
    )
    .join('');
}
function reportMarkup() {
  const table = (net) => {
    const columns = net
      ? ['下行速率', '上行速率', '下行流量', '上行流量']
      : ['CPU', '内存', '磁盘', '运行时间'];
    return `<div class="report-head"><h2>节点明细</h2><span>${net ? '按实时总速率排序' : '按 CPU 使用率排序'}</span></div>
      <div class="table-wrap" tabindex="0"><table>
        <thead><tr><th>节点</th>${columns.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table></div>`;
  };
  return `
    <section class="panel glass-card">${pane}
      <div class="report-stack report-plots">${reportFaces(
        (net) => `
        <div class="report-head"><h2>${net ? '全站实时速率' : '在线节点平均使用率'}</h2>
          <div class="legend"></div></div>
        <div class="trend"></div>`,
      )}</div>
      <div class="chart-foot"><span id="sample-count"></span><span>本次访问 · 最近 90 次采样</span></div>
    </section>
    <section class="panel glass-card">${pane}
      <div class="report-stack report-tables">${reportFaces(table)}</div>
    </section>`;
}

// All three top-level tabs own the same summary, glass surfaces and controls.
// The two bodies overlap only while fading. Inert removes inactive controls
// from tab order and pointer hit testing without destroying their state.
function mountDashboard() {
  const list = state.route.name === 'list';
  const view = $('#view');
  resetGrid();
  view.dataset.mode = list ? 'list' : 'report';
  view.innerHTML = `<div class="dashboard">
    <div class="dashboard-head">
      <div class="hero-track" ${list ? '' : 'inert'}>${heroMarkup()}</div>
      <div class="report-stack report-titles" ${list ? 'inert' : ''}>
        ${reportFaces((net) => `<h1>${net ? '网络监控' : '资源统计'}</h1>`)}
      </div>
    </div>
    <div class="dashboard-content">
      ${summaryMarkup()}
      <div class="dashboard-body">
        <div class="node-list" ${list ? '' : 'inert'}>${listMarkup()}</div>
        <div class="report" ${list ? 'inert' : ''}>${reportMarkup()}</div>
      </div>
    </div>
  </div>`;
  bindSky();
  bindListEvents();
  for (const tbody of $$('.report tbody')) {
    for (const n of state.nodes) {
      const row = tbody.insertRow();
      row.insertCell().innerHTML = `<button class="nc-title" data-detail="${esc(n.uuid)}">${flag(n)} ${esc(n.name)}</button>`;
      for (let i = 0; i < 4; i++) row.insertCell();
    }
  }
  if (list) updateList();
  else updateReport();
}
function switchDashboard() {
  const view = $('#view');
  const list = state.route.name === 'list';
  const mode = list ? 'list' : 'report';
  const changingMode = view.dataset.mode !== mode;
  if (!list) {
    for (const face of $$('.dashboard [data-face]')) {
      face.toggleAttribute('inert', face.dataset.face !== state.route.name);
    }
    updateReportContent();
  } else if (changingMode) {
    resumeGallery();
    updateGrid();
  }
  if (!changingMode) return;
  // Start at the current visual position, even on a mid-animation reversal.
  const content = $('.dashboard-content');
  const top = content.getBoundingClientRect().top + scrollY;
  for (const animation of content.getAnimations()) animation.cancel();
  for (const el of $$('.hero-track,.node-list')) el.toggleAttribute('inert', !list);
  for (const el of $$('.report-titles,.report')) el.toggleAttribute('inert', list);
  view.dataset.mode = mode;
  // A shorter tab may clamp scrollY. Animate only the header height difference.
  const offset = top - (content.getBoundingClientRect().top + scrollY);
  if (offset && !reduce.matches) {
    const move = content.animate([{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }], {
      duration: 360,
      easing: 'cubic-bezier(.25,.7,.25,1)',
    });
    move.onfinish = () => content.dispatchEvent(new Event('dashboard-settled', { bubbles: true }));
  }
}
function updateReport() {
  updateStats();
  updateReportContent();
}
function updateReportContent() {
  $('#sample-count').textContent = `已采集 ${historyPoints.length} 个数据点`;
  const net = state.route.name === 'network';
  const active = '.report [data-face="' + state.route.name + '"] ';
  const keys = net ? ['down', 'up'] : ['cpu', 'ram', 'disk'];
  const names = { cpu: 'CPU', ram: '内存', disk: '磁盘', down: '下行', up: '上行' };
  const s = historyPoints.at(-1);
  const legend = $(active + '.legend');
  if (!legend.children.length)
    legend.innerHTML = keys.map((k) => `<span style="--key:var(--${k})"></span>`).join('');
  keys.forEach((k, i) =>
    setText(legend.children[i], names[k] + ' ' + (net ? bytes(s?.[k], true) : pct(s?.[k]))),
  );
  paintChart($(active + '.trend'), keys);
  const tbody = $(active + 'tbody');
  const rows = new Map($$('tr', tbody).map((row) => [$('button', row).dataset.detail, row]));
  const ranked = state.nodes
    .map((n) => {
      const { r, st, cpu, ram, disk } = nodeStats(n);
      const v = r?.network;
      const row = rows.get(n.uuid);
      row.className = st;
      const values = net
        ? [bytes(v?.down, true), bytes(v?.up, true), bytes(v?.totalDown), bytes(v?.totalUp)]
        : [pct(cpu), pct(ram), pct(disk), uptime(r?.uptime)];
      if (st === 'offline') values[0] = '离线';
      values.forEach((val, i) => setText(row.cells[i + 1], val));
      return { row, score: net ? (v ? (numeric(v.up) || 0) + (numeric(v.down) || 0) : -1) : (cpu ?? -1) };
    })
    .sort((a, b) => b.score - a.score);
  if (!tbody.contains(document.activeElement))
    ranked.forEach(({ row }, i) => {
      if (tbody.rows[i] !== row) tbody.insertBefore(row, tbody.rows[i]);
    });
}

export { switchDashboard, mountDashboard, updateList, updateReport };
