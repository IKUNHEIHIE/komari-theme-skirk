import { bytes, capacity, numeric } from '../core/format.js';
import { clamp, setAttr, setText } from '../core/ui.js';

function readings(n, { r, cpu, ram, disk }) {
  const usage = (report, total) =>
    report ? `${bytes(report.used)} / ${bytes(capacity(report.total, total))}` : bytes(total);
  return [
    [cpu, r?.load ? '负载 ' + (numeric(r.load.load1) ?? 0).toFixed(2) : ''],
    [ram, usage(r?.ram, n.mem_total)],
    [disk, usage(r?.disk, n.disk_total)],
  ];
}
function updateBar(bar, value) {
  const v = clamp(value ?? 0);
  setAttr(bar, 'class', v >= 90 ? 'bar danger' : v >= 75 ? 'bar warn' : 'bar');
  const fill = bar.firstElementChild;
  const width = v.toFixed(3) + '%';
  if (fill.dataset.target !== width) {
    fill.dataset.target = width;
    fill.style.setProperty('--fill', String(v / 100));
  }
}
function updateStatus(el, st) {
  setAttr(el, 'class', 'status ' + st);
  setText(el.lastElementChild, st === 'online' ? '在线' : st === 'offline' ? '离线' : '待更新');
}
function sparkMarkup(w = 300, h = 30) {
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" style="display:none"><path fill="none" stroke="var(--primary)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function updateSpark(svg, samples = []) {
  const pts = samples.filter(Number.isFinite);
  const display = pts.length < 2 ? 'none' : '';
  if (svg.style.display !== display) svg.style.display = display;
  if (pts.length < 2) return;
  const { width, height } = svg.viewBox.baseVal;
  const d = pts
    .map(
      (v, i) =>
        (i ? 'L' : 'M') +
        ((i * width) / (pts.length - 1)).toFixed(1) +
        ' ' +
        (height - (clamp(v) / 100) * (height - 3) - 1.5).toFixed(1),
    )
    .join(' ');
  setAttr(svg.firstElementChild, 'd', d);
}

export { sparkMarkup, readings, updateBar, updateSpark, updateStatus };
