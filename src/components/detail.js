import { state, nodeStats } from '../core/store.js';
import { $, pages, setText } from '../core/ui.js';
import { action, ic, pane } from './icons.js';
import { esc, flag, bytes, expiry, numeric, uptime, pct } from '../core/format.js';
import { sparkMarkup, readings, updateBar, updateSpark, updateStatus } from './readings.js';

/* ---------------- detail view ---------------- */
function renderDetail(uuid) {
  const n = state.nodes.find((x) => x.uuid === uuid);
  if (!n) {
    const v = $('#view');
    if (v)
      v.innerHTML = `<div class="detail"><div class="detail-top"><button class="back-btn glass-btn glass-btn--plain glass-btn--sm" data-back>${action(ic('back') + '返回', '#bg-wallpaper')}</button></div><div class="empty-state"><h3>节点不存在</h3></div></div>`;
    return;
  }
  const { st } = nodeStats(n);
  const statusTxt = st === 'online' ? '在线' : st === 'offline' ? '离线' : '待更新';
  $('#view').innerHTML = `<section class="detail" data-detail-root="${esc(uuid)}">
    <div class="detail-top">
      <button class="back-btn glass-btn glass-btn--plain glass-btn--sm" data-back>${action(ic('back') + '返回' + pages[state.route.from || 'list'], '#bg-wallpaper')}</button>
      <div class="detail-title"><span class="flag">${flag(n)}</span><h1>${esc(n.name)}</h1><span class="status ${st}" id="d-status"><i class="dot"></i><span>${statusTxt}</span></span></div>
    </div>
    <div class="d-badges">
      <span class="chip">${esc(n.cpu_cores || '—')} vCPU</span>
      <span class="chip">${esc(bytes(n.mem_total))} RAM</span>
      <span class="chip">${esc(n.arch || '—')}</span>
      <span class="chip">${esc(n.os || '未知系统')}</span>
      ${n.group ? `<span class="chip">${esc(n.group)}</span>` : ''}
    </div>
    <div class="d-cards" id="d-cards"></div>
    <div class="panels">
      <div class="panel glass-card">${pane}
        <h3 class="panel-title">实时资源</h3>
        <div class="detail-metrics" id="d-metrics"></div>
        <div class="detail-spark" id="d-spark"></div>
      </div>
      <div class="panel glass-card">${pane}
        <h3 class="panel-title">系统信息</h3>
        <div class="info-grid">
          ${infoRow('CPU 型号', n.cpu_name)}
          ${infoRow('虚拟化', n.virtualization)}
          ${infoRow('操作系统', n.os)}
          ${infoRow('内核版本', n.kernel_version)}
          ${infoRow('架构', n.arch)}
          ${infoRow('内存容量', bytes(n.mem_total))}
          ${infoRow('磁盘容量', bytes(n.disk_total))}
          ${infoRow('Swap', bytes(n.swap_total))}
          ${infoRow('流量配额', n.traffic_limit ? bytes(n.traffic_limit) : '∞')}
          ${infoRow('节点 UUID', n.uuid)}
        </div>
      </div>
    </div>
  </section>`;
  updateDetail(uuid);
}
function infoRow(k, v) {
  return `<div class="info-row"><span class="k">${esc(k)}</span><span class="v">${esc(v ?? '—')}</span></div>`;
}

function updateDetail(uuid) {
  const n = state.nodes.find((x) => x.uuid === uuid);
  if (!n) return;
  const { st, r, cpu, ram, disk } = nodeStats(n);
  // overview cards
  const exp = expiry(n);
  const daysLeft = Math.max(0, (Date.parse(n.expired_at) - Date.now()) / 86400000);
  const price = numeric(n.price);
  const cycle = numeric(n.billing_cycle) || 30;
  const monthly = price ? (price * 30) / Math.max(1, cycle) : 0;
  const cards = [
    ['节点价格', price ? `${n.currency || '$'}${price}` : '免费', false],
    ['月均支出', price ? `${n.currency || '$'}${monthly.toFixed(2)} / 月` : '免费', false],
    ['剩余时间', exp.text, exp.urgent],
    [
      '剩余价值估算',
      price && Number.isFinite(daysLeft) && numeric(n.billing_cycle) > 0
        ? (n.currency || '$') + ((price * daysLeft) / cycle).toFixed(2)
        : '—',
      false,
    ],
    ['累计流量', { up: bytes(r?.network?.totalUp), down: bytes(r?.network?.totalDown) }, true],
    ['流量配额', n.traffic_limit ? bytes(n.traffic_limit) : '∞', false],
    ['运行时间', st === 'online' ? uptime(r?.uptime) : '—', false],
    [
      '连接数',
      r?.connections ? String((numeric(r.connections.tcp) || 0) + (numeric(r.connections.udp) || 0)) : '—',
      false,
    ],
  ];
  const cEl = $('#d-cards');
  if (cEl && !cEl.children.length) {
    cEl.innerHTML = cards
      .map(
        ([l]) =>
          `<div class="d-card glass-card">${pane}<div class="d-card-label">${l}</div><div class="d-card-value"></div></div>`,
      )
      .join('');
  }
  if (cEl)
    cards.forEach(([, v, acc], i) => {
      const value = $('.d-card-value', cEl.children[i]);
      value.classList.toggle('accent', acc);
      if (typeof v === 'object' && v) {
        if (!value.children.length)
          value.innerHTML = '<span class="d-split"><span></span><span></span></span>';
        const split = value.firstElementChild;
        setText(split.firstElementChild, '↑ 上行 ' + v.up);
        setText(split.lastElementChild, '↓ 下行 ' + v.down);
      } else setText(value, v);
    });
  const metrics = $('#d-metrics'),
    samples = state.samples.get(uuid) || [];
  const trend = $('#d-spark');
  if (!metrics.children.length) {
    metrics.innerHTML = ['CPU', '内存', '磁盘']
      .map(
        (label) =>
          `<div class="dm"><div class="dm-top"><span class="k">${label}</span><span class="v"></span></div><div class="bar"><span></span></div></div>`,
      )
      .join('');
    trend.innerHTML =
      '<div class="dm-top"><span class="k">CPU 趋势</span><span class="v"></span></div>' +
      sparkMarkup(640, 120);
  }
  readings(n, { r, cpu, ram, disk }).forEach(([value, sub], i) => {
    const row = metrics.children[i];
    setText($('.v', row), pct(value) + (sub ? ' · ' + sub : ''));
    updateBar($('.bar', row), value);
  });
  setText($('.v', trend), '近 ' + samples.length + ' 次采样');
  updateSpark($('.spark', trend), samples);
  updateStatus($('#d-status'), st);
}

export { renderDetail, updateDetail };
