import { ASSET, $, $$, setText, setAttr } from '../core/ui.js';
import { esc, flag, priceText, numeric, pct, bytes, uptime } from '../core/format.js';
import { pane, ic, action } from './icons.js';
import { state, nodeStats } from '../core/store.js';
import { sparkMarkup, updateStatus, readings, updateBar, updateSpark } from './readings.js';

const OS_LOGOS = [
  { re: /windows/i, slug: 'windows', name: 'Windows' },
  { re: /mac\s?os|darwin|os\s?x/i, slug: 'apple', name: 'macOS' },
  { re: /freebsd/i, slug: 'freebsd', name: 'FreeBSD' },
  { re: /kali/i, slug: 'kalilinux', name: 'Kali Linux' },
  { re: /deepin/i, slug: 'deepin', name: 'Deepin' },
  { re: /ubuntu/i, slug: 'ubuntu', name: 'Ubuntu' },
  { re: /debian/i, slug: 'debian', name: 'Debian' },
  { re: /almalinux|alma\s?linux/i, slug: 'almalinux', name: 'AlmaLinux' },
  { re: /rocky/i, slug: 'rockylinux', name: 'Rocky Linux' },
  { re: /centos/i, slug: 'centos', name: 'CentOS' },
  { re: /fedora/i, slug: 'fedora', name: 'Fedora' },
  { re: /arch/i, slug: 'archlinux', name: 'Arch Linux' },
  { re: /alpine/i, slug: 'alpinelinux', name: 'Alpine Linux' },
  { re: /open\s?suse|suse/i, slug: 'opensuse', name: 'openSUSE' },
  { re: /red\s?hat|rhel/i, slug: 'redhat', name: 'Red Hat' },
  { re: /linux/i, slug: 'linux', name: 'Linux' },
];

function osLogo(n) {
  const text = [n.os, n.kernel_version, n.arch].filter(Boolean).join(' ').toLowerCase();
  const hit = OS_LOGOS.find((x) => x.re.test(text));
  if (hit) {
    return `<span class="nc-avatar nc-avatar--os" role="img" aria-label="${hit.name}" title="${hit.name}"><img src="${ASSET}os-icons/${hit.slug}.svg" alt="${hit.name}" loading="lazy" /></span>`;
  }
  return `<span class="nc-avatar" aria-hidden="true">${esc((n.name || '?').trim().charAt(0))}</span>`;
}

function remaining(n) {
  if (!n.expired_at) return { text: '长期', state: 'none', title: '未设置到期时间' };
  const t = Date.parse(n.expired_at);
  if (!Number.isFinite(t)) return { text: '—', state: 'none', title: '到期时间未知' };
  const diff = t - Date.now();
  const date = new Date(t).toLocaleDateString('zh-CN');
  if (diff <= 0) return { text: '已到期', state: 'expired', title: `到期：${date}` };
  const days = Math.floor(diff / 86400000);
  let text;
  if (days >= 365) {
    const y = Math.floor(days / 365);
    const m = Math.floor((days % 365) / 30);
    text = `剩余 ${y} 年${m ? ` ${m} 月` : ''}`;
  } else if (days >= 30) {
    const m = Math.floor(days / 30);
    const d = days % 30;
    text = `剩余 ${m} 月${d ? ` ${d} 天` : ''}`;
  } else {
    text = `剩余 ${days} 天`;
  }
  return { text, state: days < 7 ? 'urgent' : 'ok', title: `到期：${date}` };
}

// The template owns static metadata and the lens. Snapshot updates only
// touch cached data elements, never the card, controls or focus targets.
const bindings = new WeakMap();
function cardNode(card) {
  return bindings.get(card).node;
}
function createCard(n) {
  const template = document.createElement('template');
  template.innerHTML = `<article class="node-card glass-card glass-sheen" data-node="${esc(n.uuid)}">${pane}
 <div class="nc-head">
 <span class="node-flag">${flag(n)}</span>
 <div class="nc-title-wrap">
 <button class="nc-title" data-detail="${esc(n.uuid)}" title="${esc(n.name)}">${esc(n.name)}</button>
 <div class="nc-sub">${osLogo(n)} ${esc([n.os?.split(' (')[0], n.virtualization].filter(Boolean).join(' · ') || '系统信息待上报')}</div>
 </div>
 <span class="status"><i class="dot"></i><span></span></span></div>
 <div class="nc-meta">
 <span class="chip">${esc(n.cpu_cores || '—')} vCPU</span><span class="chip">${esc(n.arch || '—')}</span>
 ${n.group ? `<span class="chip">${esc(n.group)}</span>` : ''}
 <span class="price">${esc(priceText(n))}${n.billing_cycle && numeric(n.price) ? ' / ' + esc(n.billing_cycle) + ' 天' : ''}</span>
 </div>
 <div class="nc-metrics">${['CPU', '内存', '磁盘']
   .map(
     (label) => `<div class="metric">
 <div class="metric-top"><span class="metric-name">${label}</span><small></small><span class="metric-val"><span class="pct"></span></span></div>
 <div class="bar"><span></span></div></div>`,
   )
   .join('')}</div>
 <div class="nc-net">${['down', 'up'].map((key) => `<div><span class="rate ${key}">${ic(key)}<strong></strong></span><small></small></div>`).join('')}</div>
 ${state.theme.show_sparkline === false ? '' : sparkMarkup()}
 <div class="nc-foot"><div class="nc-foot-info">
 <span class="uptime">${ic('clock')}<span></span></span><span class="remain">${ic('calendar')}<span></span></span></div>
 <button class="btn-detail glass-btn glass-btn--plain" aria-label="${esc(n.name)} 详情" data-detail="${esc(n.uuid)}">${action('详情' + ic('chevron'))}</button>
 </div></article>`;
  const card = template.content.firstElementChild;
  bindings.set(card, {
    node: n,
    status: $('.status', card),
    metrics: $$('.metric', card).map((m) => ({ sub: $('small', m), pct: $('.pct', m), bar: $('.bar', m) })),
    rates: $$('.nc-net strong', card),
    totals: $$('.nc-net small', card),
    time: $('.uptime span', card),
    remain: $('.remain', card),
    spark: $('.spark', card),
  });
  patchCard(card, n);
  return card;
}
function patchCard(card, n) {
  const refs = bindings.get(card);
  const stats = nodeStats(n),
    { r, st } = stats;
  if (refs.lastState !== st) {
    refs.lastState = st;
    card.className = 'node-card glass-card glass-sheen ' + st;
    updateStatus(refs.status, st);
  }
  readings(n, stats).forEach(([value, sub], i) => {
    const fields = refs.metrics[i];
    setText(fields.sub, sub);
    setText(fields.pct, pct(value));
    updateBar(fields.bar, value);
  });
  const net = r?.network;
  setText(refs.rates[0], bytes(net?.down, true));
  setText(refs.rates[1], bytes(net?.up, true));
  setText(refs.totals[0], '累计下行 ' + bytes(net?.totalDown));
  setText(refs.totals[1], '累计上行 ' + bytes(net?.totalUp));
  setText(refs.time, st === 'online' ? uptime(r?.uptime) : '—');
  const rem = remaining(n);
  setAttr(refs.remain, 'class', 'remain ' + rem.state);
  setAttr(refs.remain, 'title', rem.title);
  setText(refs.remain.lastElementChild, rem.text);
  if (refs.spark) updateSpark(refs.spark, st === 'online' ? state.samples.get(n.uuid) : []);
}

export { patchCard, createCard, cardNode };
