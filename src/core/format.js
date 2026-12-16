import { clamp, ASSET } from './ui.js';

const GIB = 1024 ** 3;

/* ---------------- formatting ---------------- */
function numeric(v) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function bytes(v, speed = false) {
  const n = numeric(v);
  if (n === null || n < 0) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = n === 0 ? 0 : Math.max(0, Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024))));
  const val = n / 1024 ** i;
  return `${val.toFixed(i === 0 ? 0 : val < 10 ? 2 : 1)} ${u[i]}${speed ? '/s' : ''}`;
}
function pct(v) {
  const n = numeric(v);
  return n === null ? '—' : clamp(n).toFixed(1) + '%';
}
function percent(u, t) {
  const a = numeric(u),
    b = numeric(t);
  return a === null || b === null || b <= 0 ? null : clamp((a / b) * 100);
}
function capacity(...vals) {
  for (const v of vals) {
    const n = numeric(v);
    if (n !== null && n > 0) return n;
  }
  return null;
}
function uptime(v) {
  const n = numeric(v);
  if (n === null || n < 0) return '—';
  const d = Math.floor(n / 86400),
    h = Math.floor((n % 86400) / 3600),
    m = Math.floor((n % 3600) / 60);
  return d > 0 ? `${d} 天 ${h} 时` : h > 0 ? `${h} 时 ${m} 分` : `${m} 分`;
}
function esc(v) {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
// Komari sends regional indicator pairs. Render local SVGs even without an emoji font.
const flagCodes = new Set(
  'ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cp cr cu cv cw cx cy cz de dg dj dk dm do dz ec ee eg eh er es et eu fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu ic id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pc pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um un us uy uz va vc ve vg vi vn vu wf ws xk xx ye yt za zm zw'.split(
    ' ',
  ),
);
const regionNames =
  typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['zh-CN'], { type: 'region' }) : null;
function flag(n) {
  const region = String(n?.region || '').trim();
  let code = region.toLowerCase();
  if (/^[\u{1f1e6}-\u{1f1ff}]{2}\ufe0f?$/u.test(region)) {
    code = Array.from(region)
      .slice(0, 2)
      .map((c) => String.fromCharCode(c.codePointAt(0) - 0x1f1e6 + 97))
      .join('');
  }
  if (!flagCodes.has(code)) return esc(region) || '🌐';
  const label = esc(regionNames?.of(code.toUpperCase()) || code.toUpperCase());
  return `<img class="country-flag" src="${ASSET}flags/${code}.svg" alt="${label}" title="${label}" draggable="false">`;
}
function priceText(n) {
  const p = numeric(n.price);
  if (!p) return '免费';
  return `${n.currency || '$'}${p}`;
}
function expiry(n) {
  if (!n.expired_at) return { text: '—', urgent: false };
  const t = Date.parse(n.expired_at);
  if (!Number.isFinite(t)) return { text: '—', urgent: false };
  const diff = t - Date.now();
  if (diff <= 0) return { text: '已到期', urgent: true };
  const d = Math.floor(diff / 86400000),
    h = Math.floor((diff % 86400000) / 3600000);
  return { text: d > 0 ? `${d} 天 ${h} 时` : `${h} 小时`, urgent: d < 7 };
}

export { numeric, GIB, percent, capacity, bytes, pct, esc, flag, uptime, expiry, priceText };
