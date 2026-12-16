/* ============================================================
 * Skirk Monitor · Komari Theme  (app.js)
 * Vanilla JS SPA. Data: GET /api/public, /api/nodes (+ /api/me)
 * Realtime: WebSocket /api/clients  -> {status,data:{online:[],data:{uuid:report}}}
 * Falls back to built-in demo data when no Komari backend is present.
 * ============================================================ */
(() => {
  "use strict";

  const GIB = 1024 ** 3;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));

  /* ---------------- formatting ---------------- */
  function numeric(v) {
    if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function bytes(v, speed = false) {
    const n = numeric(v);
    if (n === null || n < 0) return "—";
    const u = ["B", "KB", "MB", "GB", "TB", "PB"];
    let i = n === 0 ? 0 : Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    const val = n / 1024 ** i;
    return `${val.toFixed(i === 0 ? 0 : val < 10 ? 2 : 1)} ${u[i]}${speed ? "/s" : ""}`;
  }
  function pct(v) { const n = numeric(v); return n === null ? "—" : clamp(n).toFixed(1) + "%"; }
  function percent(u, t) {
    const a = numeric(u), b = numeric(t);
    return a === null || b === null || b <= 0 ? null : clamp((a / b) * 100);
  }
  function capacity(...vals) { for (const v of vals) { const n = numeric(v); if (n !== null && n > 0) return n; } return null; }
  function uptime(v) {
    const n = numeric(v);
    if (n === null || n < 0) return "—";
    const d = Math.floor(n / 86400), h = Math.floor((n % 86400) / 3600), m = Math.floor((n % 3600) / 60);
    return d > 0 ? `${d} 天 ${h} 时` : h > 0 ? `${h} 时 ${m} 分` : `${m} 分`;
  }
  function esc(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  // Komari sends regional indicator pairs. Render local SVGs even without an emoji font.
  const flagCodes=new Set('ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cp cr cu cv cw cx cy cz de dg dj dk dm do dz ec ee eg eh er es et eu fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu ic id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pc pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um un us uy uz va vc ve vg vi vn vu wf ws xk xx ye yt za zm zw'.split(' '));
  const regionNames=typeof Intl.DisplayNames==='function' ? new Intl.DisplayNames(['zh-CN'],{type:'region'}) : null;
  function flag(n) {
    const region=String(n?.region || '').trim();
    let code=region.toLowerCase();
    if (/^[\u{1f1e6}-\u{1f1ff}]{2}\ufe0f?$/u.test(region)) {
      code=Array.from(region).slice(0,2).map(c=>String.fromCharCode(c.codePointAt(0)-0x1f1e6+97)).join('');
    }
    if (!flagCodes.has(code)) return esc(region) || '🌐';
    const label=esc(regionNames?.of(code.toUpperCase()) || code.toUpperCase());
    return `<img class="country-flag" src="${ART}flags/${code}.svg" alt="${label}" title="${label}" draggable="false">`;
  }
  function priceText(n) {
    const p = numeric(n.price);
    if (!p) return "免费";
    return `${n.currency || "$"}${p}`;
  }
  function expiry(n) {
    if (!n.expired_at) return { text: "—", urgent: false };
    const t = Date.parse(n.expired_at);
    if (!Number.isFinite(t)) return { text: "—", urgent: false };
    const diff = t - Date.now();
    if (diff <= 0) return { text: "已到期", urgent: true };
    const d = Math.floor(diff / 86400000), h = Math.floor((diff % 86400000) / 3600000);
    return { text: d > 0 ? `${d} 天 ${h} 时` : `${h} 小时`, urgent: d < 7 };
  }

  /* ---------------- icons ---------------- */
  const S = (p, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
  const ICON = {
    search: S('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
    up: S('<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>'),
    down: S('<path d="M12 5v14"/><path d="M18 13l-6 6-6-6"/>'),
    clock: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    calendar: S('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'),
    chevron: S('<path d="M9 6l6 6-6 6"/>'),
    gear: S('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>'),
    sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: S('<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8z"/>'),
    refresh: S('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>'),
    back: S('<path d="M15 18l-6-6 6-6"/>'),
    server: S('<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>'),
  };
  const ic = n => ICON[n] || "";

  /* ---------------- state ---------------- */
  const state = {
    appearance: "light",
    settings: { sitename: "SKIRK MONITOR", description: "" },
    theme: {},
    nodes: [],
    online: new Set(),
    reports: {},
    samples: new Map(),
    prevStats: new Map(),
    connection: "connecting",
    mode: "live",
    route: { name: "list", uuid: null },
    filter: { q: "", group: "all", status: "all" },
    lastUpdate: 0,
    booted: false,
  };

  /* ---------------- asset base (works under /themes/<short>/dist/ or /assets/) ---------------- */
  function assetBase() {
    const cs = document.currentScript;
    if (cs && cs.src) return new URL(".", cs.src).href;
    const tag = Array.from(document.scripts).find(s => /app\.js/.test(s.src));
    if (tag) return new URL(".", tag.src).href;
    return "/assets/";
  }
  const ASSET = new URL("../", assetBase()).href;

  /* ---------------- REST ---------------- */
  async function apiGet(path) {
    const res = await fetch(path, { credentials: "same-origin", headers: { Accept: "application/json" } });
    if (!res.ok) { const e = new Error("HTTP " + res.status); e.status = res.status; throw e; }
    const j = await res.json();
    return j && j.data !== undefined ? j.data : j;
  }

  /* ---------------- WebSocket transport ---------------- */
  class Transport {
    constructor() { this.ws = null; this.stopped = true; this.paused = false; this.attempt = 0; this.timer = null; this.poll = null; this.watch = null; this.last = 0; this.openAt = 0; }
    start() { this.stop(); this.stopped = false; this.connect(); }
    connect() {
      if (this.stopped) return;
      setConn(this.attempt ? "reconnecting" : "connecting");
      this.last = 0; this.openAt = Date.now();
      let ws;
      try { ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/clients"); }
      catch { return this.retry(); }
      this.ws = ws;
      ws.onopen = () => {
        if (this.ws !== ws || this.stopped) return;
        this.request();
        this.poll = setInterval(() => { if (!this.paused) this.request(); }, 2000);
      };
      ws.onmessage = e => {
        if (this.ws !== ws || this.stopped) return;
        try {
          const s = normalizeSnapshot(JSON.parse(e.data));
          this.last = Date.now(); this.attempt = 0;
          setConn(this.paused ? "paused" : "live");
          onSnapshot(s);
        } catch { setConn("error"); ws.close(); }
      };
      ws.onclose = () => { if (this.ws !== ws || this.stopped) return; clearInterval(this.poll); clearInterval(this.watch); this.retry(); };
      ws.onerror = () => { if (this.ws === ws && !this.stopped) setConn("reconnecting"); };
      this.watch = setInterval(() => {
        if (!this.paused && Date.now() - (this.last || this.openAt) > 15000) { setConn("stale"); try { ws.close(); } catch {} }
      }, 3000);
    }
    request() { if (this.ws && this.ws.readyState === 1) this.ws.send("get"); }
    retry() {
      if (this.stopped) return;
      setConn("reconnecting");
      const d = Math.min(30000, 1000 * 2 ** Math.min(this.attempt++, 5));
      this.timer = setTimeout(() => this.connect(), d);
    }
    stop() { this.stopped = true; clearTimeout(this.timer); clearInterval(this.poll); clearInterval(this.watch); const w = this.ws; this.ws = null; if (w) { try { w.close(); } catch {} } }
  }
  const transport = new Transport();

  function setConn(s) {
    if(s!=='live') onPresence(null);
    state.connection=s;
    updateConn();
  }

  function normalizeSnapshot(payload) {
    if (!payload || payload.status === "error") throw new Error("bad");
    const body = payload.data && Array.isArray(payload.data.online) ? payload.data : payload;
    if (!Array.isArray(body.online) || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) throw new Error("bad struct");
    const online = new Set(body.online.filter(x => typeof x === "string"));
    const reports = {};
    for (const [uuid, r] of Object.entries(body.data)) if (r && typeof r === "object") reports[uuid] = r;
    return { online, reports };
  }

  let raf = null, dirty = true;
  function scheduleRender() { dirty = true; if (!raf) raf = requestAnimationFrame(() => { raf = null; if (dirty) render(); }); }

  /* ---------------- demo data ---------------- */
  // columns: 0 id | 1 name | 2 region | 3 cpu | 4 virt | 5 os | 6 arch | 7 cores
  //          | 8 memGB | 9 diskGB | 10 price | 11 currency | 12 billingDays | 13 expireDays | 14 limitGB | 15 seed
  const DEMO = [
    ["d-1", "阿里云北京", "🇨🇳", "Intel Xeon Platinum 8269CY", "kvm", "Debian GNU/Linux 13", "amd64", 4, 8, 40, 129, "¥", 30, 12, 0, 0.42],
    ["d-2", "华为云香港", "🇭🇰", "Kunpeng 920", "kvm", "Ubuntu 24.04", "aarch64", 2, 4, 80, 25, "$", 25, 90, 0, 0.28],
    ["d-3", "Azure 日本", "🇯🇵", "AMD EPYC 7763", "kvm", "Windows Server 2022", "amd64", 4, 2, 60, 260, "$", 12, 40, 0, 0.6],
    ["d-4", "GCP 台湾", "🇹🇼", "Intel Xeon Gold 6271C", "kvm", "Debian 12", "amd64", 2, 2, 30, 20, "$", 20, 200, 0, 0.18],
    ["d-5", "本机 · 深渊节点", "🇰🇷", "Intel Xeon Platinum 8259CL", "amazon", "Debian GNU/Linux 13", "amd64", 2, 1, 96, 15, "$", 15, 5, 88, 0.55],
    ["d-6", "移动云 上海", "🇨🇳", "Hygon C86", "kvm", "CentOS Stream 9", "amd64", 8, 6, 200, 10, "¥", 10, 18, 0, 0.7],
    ["d-7", "Oracle 新加坡", "🇸🇬", "Ampere Altra", "kvm", "Ubuntu 22.04", "aarch64", 2, 3, 120, 8, "$", 8, 300, 0, 0.35],
    ["d-8", "Azure 澳大利亚", "🇦🇺", "Intel Xeon Platinum 8370C", "kvm", "Debian 12", "amd64", 2, 2, 64, 6, "$", 6, 30, 0, 0.45],
  ];
  const GRP_CN = ["🇨🇳", "🇭🇰", "🇹🇼"];
  function demoNodes() {
    return DEMO.map(d => ({
      uuid: d[0], name: d[1], region: d[2], cpu_name: d[3], virtualization: d[4], os: d[5], arch: d[6],
      cpu_cores: d[7], cpu_physical_cores: Math.max(1, d[7] >> 1), mem_total: d[8] * GIB, swap_total: 2 * GIB,
      disk_total: d[9] * GIB, price: d[10], currency: d[11], billing_cycle: d[12],
      group: GRP_CN.includes(d[2]) ? "中国" : "海外",
      traffic_limit: d[14] * GIB, traffic_limit_type: "max",
      expired_at: new Date(Date.now() + d[13] * 86400000).toISOString(),
      tags: "", hidden: false, _seed: d[15],
    }));
  }
  function demoSnapshot(tick) {
    const data = {}, online = [];
    for (const d of DEMO) {
      const seed = d[15], wave = Math.sin(tick * 0.37 + seed * 6);
      if (d[0] !== "d-3") online.push(d[0]);
      const memGB = d[8], diskGB = d[9];
      const cpu = clamp(18 + seed * 42 + wave * 8);
      const memUsed = memGB * GIB * clamp(45 + seed * 30 + wave * 6) / 100;
      const diskUsed = diskGB * GIB * clamp(38 + seed * 22) / 100;
      const up = Math.max(0, (seed * 220 + wave * 60)) * 1024;
      const down = Math.max(0, (seed * 400 + wave * 120)) * 1024;
      data[d[0]] = {
        cpu: { usage: cpu },
        ram: { total: memGB * GIB, used: memUsed },
        swap: { total: 2 * GIB, used: 0.12 * GIB },
        disk: { total: diskGB * GIB, used: diskUsed },
        network: { up, down, totalUp: (90 + seed * 210) * GIB, totalDown: (120 + seed * 320) * GIB },
        uptime: (40 + seed * 60) * 86400 + tick * 2,
        load: { load1: seed, load5: seed * 0.7, load15: seed * 0.5 },
        connections: { tcp: 20 + Math.round(seed * 80), udp: 3 + Math.round(seed * 8) },
        process: 110 + Math.round(seed * 40),
        updated_at: new Date().toISOString(),
        message: "",
      };
    }
    return { online: new Set(online), reports: data };
  }
  let demoTimer = null, demoTick = 0;

  /* ---------------- snapshot handling ---------------- */
  function onSnapshot(snap) {
    if(state.connection==='live') onPresence(snap.online);
    state.online = snap.online;
    state.reports = snap.reports;
    state.lastUpdate = Date.now();
    historyPoints.push(measure());
    if(historyPoints.length>90) historyPoints.shift();
    for (const n of state.nodes) {
      if (!snap.online.has(n.uuid)) continue;
      const r = snap.reports[n.uuid];
      if (!r) continue;
      const arr = state.samples.get(n.uuid) || [];
      arr.push(numeric(r.cpu && r.cpu.usage));
      if (arr.length > 40) arr.shift();
      state.samples.set(n.uuid, arr);
    }
    scheduleRender();
  }

  /* ---------------- helpers for a node ---------------- */
  function statusOf(uuid) {
    if (!state.lastUpdate) return "unknown";
    return state.online.has(uuid) ? "online" : "offline";
  }
  function reportOf(uuid) {
    const st = statusOf(uuid);
    return (st === "online" && state.reports[uuid]) ? state.reports[uuid] : (state.reports[uuid] || null);
  }
  function nodeStats(n) {
    const st = statusOf(n.uuid);
    const r = st === "online" ? state.reports[n.uuid] : null;
    const cpu = r ? numeric(r.cpu && r.cpu.usage) : null;
    const ram = r ? percent(numeric(r.ram && r.ram.used), capacity(r.ram && r.ram.total, n.mem_total)) : null;
    const disk = r ? percent(numeric(r.disk && r.disk.used), capacity(r.disk && r.disk.total, n.disk_total)) : null;
    return { st, r, cpu, ram, disk };
  }
  function usedTraffic(n, r) {
    if (!r || !r.network) return null;
    const up = numeric(r.network.totalUp) || 0, down = numeric(r.network.totalDown) || 0;
    return up + down;
  }

  /* ---------------- sparkline svg ---------------- */
  function sparkline(samples, w = 300, h = 30, stroke = "var(--primary)") {
    const pts = samples.filter(v => v !== null && Number.isFinite(v));
    if (pts.length < 2) return "";
    const max = 100;
    const step = w / (pts.length - 1);
    let d = "";
    pts.forEach((v, i) => { const x = i * step, y = h - (clamp(v) / max) * (h - 3) - 1.5; d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1) + " "; });
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  /* ---------------- topbar / shell ---------------- */
  // Enhancement only. The native controls also work without the ES module.
  const pane = '<skirk-lens aria-hidden="true" backdrop="#bg-wallpaper"></skirk-lens>';
  const rail = '<skirk-lens aria-hidden="true" backdrop="#bg-wallpaper" rail></skirk-lens>';
  function action(label, backdrop = "") {
    return `<skirk-lens aria-hidden="true" elastic ${backdrop ? 'backdrop="' + backdrop + '"' : ''}></skirk-lens><span class="action-label">${label}</span>`;
  }

  const ART = ASSET + 'starfall-5.1.0/';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const pages = {list:'总览', stats:'统计', network:'网络'};
  Object.assign(ICON,{
    list:S('<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'),
    stats:S('<path d="M4 20V10M12 20V4M20 20v-7"/>','stroke-width="3"'),
    network:S('<path d="M2 12h5l3-8 4 16 3-8h5"/>'),
    cpu:S('<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3"/><rect x="9" y="9" width="6" height="6" rx="1"/>'),
    traffic:S('<path d="M7 4v16l-4-4m4 4 4-4M17 20V4l-4 4m4-4 4 4"/>'),
    pause:S('<path d="M8 5v14m8-14v14"/>','stroke-width="3"'),
    play:S('<path d="M7 4v16l12-8Z" fill="currentColor"/>'),
    cycle:S('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/>'),
    crystal:S('<path d="m12 1 2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6Z" fill="currentColor" stroke="none"/><path d="m4 4 16 16M20 4 4 20" stroke-width="1.2"/>'),
  });
  function buildShell() {
    $("#app").innerHTML = `
      <header class="orbit">
        <a class="orbit-brand island" href="/" data-page="list">${pane}
          <span class="crest">${ic("crystal")}</span><span id="brand-name">SKIRK</span>
        </a>
        <nav class="orbit-nav seg island" role="radiogroup" aria-label="监控视图">${rail}
          ${Object.entries(pages).map(([key,label])=>`<button type="button" role="radio" aria-checked="${key==='list'}" data-page="${key}">${ic(key)}${label}</button>`).join('')}
        </nav>
        <div class="orbit-tools island">${pane}
          <span class="conn" id="conn" data-state="connecting" role="status"><i class="dot"></i><span id="conn-text">正在连接</span></span>
          <button class="icon-btn" id="appearance-btn" aria-controls="phase-picker" aria-expanded="false" aria-label="昼夜外观">${action(ic(state.appearance==="dark"?"sun":"moon"))}</button>
          <button class="icon-btn" id="refresh-btn" title="立即刷新" aria-label="立即刷新">${action(ic("refresh"))}</button>
          <a class="icon-btn" href="/admin" title="后台管理" aria-label="后台管理">${action(ic("gear"))}</a>
        </div>
      </header>
      <main id="view"></main>
      <footer class="footer"><span class="foot-brand">SKIRK · 星渊</span>
        <span>Powered by <a href="https://github.com/komari-monitor/komari">Komari</a></span></footer>`;
    $("#refresh-btn").addEventListener("click", e => {
      const icon = e.currentTarget.querySelector('svg');
      if (!reduce.matches) icon.animate([{transform:'rotate(0)'},{transform:'rotate(360deg)'}],{duration:540});
      if (state.mode==="demo") onSnapshot(demoSnapshot(++demoTick));
      else if (transport.ws?.readyState===1) transport.request();
      else if (!loading) load();
    });
    setupAppearance();
    const compact = () => {
      if (scrollY>68) document.body.classList.add('compact');
      if (scrollY<22) document.body.classList.remove('compact');
    };
    addEventListener('scroll',compact,{passive:true});
    compact();
    generateDecor();
    setupCompanion();
  }

  const slides = ['banner-bg.jpg', 'starfall-5.1.0/skirk-varhan-1920.webp','starfall-5.1.0/skirk-mareboshi-1200.webp'];
  let slide = 0, playing = !reduce.matches, timer;
  function showSlide(index) {
    slide=(index+slides.length)%slides.length;
    const hero = $('.sky');
    if (!hero) return;
    hero.dataset.slide=slide;
    $('.sky-picture').style.backgroundImage=`url("${ASSET+slides[slide]}")`;
    $$('[data-scene]').forEach((b,i)=>b.setAttribute('aria-pressed',String(slide===i)));
    $('#sky-toggle').innerHTML=ic(playing?'pause':'play');
    $('#sky-toggle').setAttribute('aria-label',playing?'暂停轮播':'开始轮播');
    clearInterval(timer);
    if (playing && state.route.name==='list') timer=setInterval(()=>{
      if (!document.hidden && hero.getBoundingClientRect().bottom>0) showSlide(slide+1);
    },18000);
  }
  function bindSky() {
    showSlide(slide);
    $('#sky-toggle').onclick=()=>{playing=!playing;showSlide(slide)};
    $('#sky-prev').onclick=()=>showSlide(slide-1);
    $('#sky-next').onclick=()=>showSlide(slide+1);
    $$('[data-scene]').forEach(b=>b.onclick=()=>showSlide(Number(b.dataset.scene)));
  }
  reduce.addEventListener('change',()=>{
    if (reduce.matches) {playing=false;showSlide(slide)}
  });
  function heroMarkup() {
    return `<section class="sky" aria-label="星渊画廊">
      <div class="sky-picture"></div><div class="sky-mist"></div><div class="sky-dust"></div>
      <div class="sky-text">
        <div class="kicker">${ic('crystal')} SKIRK MONITOR <i></i></div>
        <h1>星海无声，<em>万物有讯。</em></h1>
        <p>深渊之上，守望每一次心跳。</p>
        <div class="gallery">
          <button id="sky-prev" aria-label="上一张">${ic('back')}</button>
          ${slides.map((_,i)=>`<button data-scene="${i}" aria-label="第 ${i+1} 张"></button>`).join('')}
          <button id="sky-next" aria-label="下一张">${ic('chevron')}</button>
          <button id="sky-toggle" aria-label="暂停轮播"></button>
        </div>
      </div>
    </section>`;
  }
  function setWallpaper() {
    const dark=state.appearance==='dark';
    const wp=$('#bg-wallpaper');
    wp.dataset.ratio=dark ? 1920/909 : 2560/1440;
    wp.style.backgroundImage=state.theme.background_enabled===false?'none':`url("${dark?ART+'skirk-varhan-1920.webp':ASSET+'bg.jpg'}")`;
  }

  let updateCompanion=()=>{},onPresence=()=>{};
  function setupCompanion(){
    const key='skirk-monitor-companion';
    const prefs={};
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if(Number.isFinite(saved?.x) && Number.isFinite(saved?.y)){
        prefs.x=saved.x;
        prefs.y=saved.y;
      }
    } catch {}
    const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}};
    document.body.insertAdjacentHTML('beforeend',`<aside id="companion" aria-label="丝柯克">
      <button id="pet" aria-label="查看节点状态，可拖动" aria-controls="pet-menu" aria-expanded="false"><span class="pet-motion"><span class="companion-art"></span></span><span class="sleep-mark" aria-hidden="true">Z<span>z</span></span><i></i></button>
      <div id="pet-menu" hidden>
        <strong>丝柯克</strong><span id="pet-greeting"></span><p id="pet-line"></p><div id="pet-summary"></div>
        <div class="pet-actions"><button id="pet-face">换表情</button><button id="pet-top">${ic('up')}回到顶部</button></div>
      </div>
      <div id="pet-speech" hidden></div></aside>`);
    const panel=$('#companion'),pet=$('#pet'),menu=$('#pet-menu'),speech=$('#pet-speech');
    let drag=null, manual=0,timeout,suppress=false;
    function dock(){
      const sky=document.querySelector('.hero-track:not([inert]) .sky');
      const r=sky?.getBoundingClientRect();
      const active=!Number.isFinite(prefs.x) && r && r.bottom>190;
      panel.classList.toggle('docked',Boolean(active));
      if(active){
        panel.style.setProperty('--dock-x',document.documentElement.clientWidth-r.right+16+'px');
        panel.style.setProperty('--dock-y',scrollY+r.bottom-panel.offsetWidth-10+'px');
      }
    }
    function place(x,y){
      panel.classList.remove('docked');
      panel.style.left=clamp(x,4,document.documentElement.clientWidth-panel.offsetWidth-4)+'px';
      panel.style.top=clamp(y,4,innerHeight-panel.offsetHeight-4)+'px';
    }
    function align(){
      dock();
      if(Number.isFinite(prefs.x) && Number.isFinite(prefs.y)) place(prefs.x,prefs.y);
      else {panel.style.left='';panel.style.top=''}
      const r=pet.getBoundingClientRect();
      if(!menu.hidden){
        menu.style.left=clamp(r.right-menu.offsetWidth,8,innerWidth-menu.offsetWidth-8)+'px';
        menu.style.top=clamp(r.top>menu.offsetHeight+16?r.top-menu.offsetHeight-8:r.bottom+8,8,innerHeight-menu.offsetHeight-8)+'px';
      }
      if(!speech.hidden){
        const w=speech.offsetWidth,h=speech.offsetHeight,center=r.left+r.width/2;
        const left=clamp(center-w/2,8,document.documentElement.clientWidth-w-8);
        const below=r.top<h+22;
        speech.classList.toggle('below',below);
        speech.style.left=left+'px';
        speech.style.top=clamp(below?r.bottom+14:r.top-h-14,8,innerHeight-h-8)+'px';
        speech.style.setProperty('--tip',clamp(center-left,18,w-18)+'px');
      }
    }
    function toggle(open){
      menu.hidden=!open;
      dismissSpeech();
      restartRest();
      pet.setAttribute('aria-expanded',String(open));
      align();
    }
    // Adapted from the novel CMS companion: retain the last image until the
    // requested face has loaded and dismiss stale callbacks after a fast change.
    const artwork=$('.companion-art',pet);
    const pictures=new Map();
    let shownFace=0;
    function showFace(number){
      if(shownFace===number)return;
      shownFace=number;
      function reveal(){
        if(number!==shownFace)return;
        for(const [id,picture] of pictures) picture.classList.toggle('is-current',id===number);
        pet.dataset.face=number;
      }
      const existing=pictures.get(number);
      if(existing){
        if(existing.naturalWidth) reveal();
        else existing.onload=reveal;
        return;
      }
      const picture=new Image();
      picture.alt='';
      picture.draggable=false;
      picture.onload=reveal;
      picture.onerror=()=>{
        pictures.delete(number);
        picture.remove();
        if(shownFace===number) shownFace=0;
      };
      pictures.set(number,picture);
      artwork.append(picture);
      picture.src=ART+'skirk-'+number+'.png';
    }
    const greetings={
      dawn:['早安，晨光已经落在星海上了。','早安，今天也一起守望吧。'],
      day:['日安，今天想看看哪台节点？','日安，记得让眼睛休息一下。'],
      dusk:['傍晚好，窗外的晚霞也这么美吗？','晚霞来了，今天辛苦了。'],
      night:['夜深了，记得早点休息。','晚上好，今夜的星海很安静。']
    };
    const baseFace=()=>manual||(panel.dataset.mood==='warn'?2:1);
    let sleepTimer,expressionTimer,lastGreeting=0,lastActivity=0;
    function dismissSpeech(){
      clearTimeout(timeout);
      speech.hidden=true;
    }
    function speak(text){
      if(!menu.hidden||document.hidden||drag||!$('#phase-picker').hidden)return;
      clearTimeout(timeout);
      speech.textContent=text;
      speech.hidden=false;
      align();
      timeout=setTimeout(dismissSpeech,3600);
    }
    function syncMotion(){
      panel.classList.toggle('idle',!document.hidden&&!drag&&menu.hidden&&!reduce.matches);
    }
    function temporaryFace(id){
      clearTimeout(expressionTimer);
      showFace(id);
      expressionTimer=setTimeout(()=>{
        expressionTimer=0;
        if(!panel.classList.contains('sleeping')) showFace(baseFace());
      },3600);
    }
    function rest(){
      sleepTimer=0;
      if(document.hidden||drag||!menu.hidden||reduce.matches)return;
      const remaining=90000-(Date.now()-lastActivity);
      if(remaining>0){sleepTimer=setTimeout(rest,remaining);return}
      dismissSpeech();
      panel.classList.add('sleeping');
      showFace(3);
    }
    function wake(){
      lastActivity=Date.now();
      if(panel.classList.contains('sleeping')){
        panel.classList.remove('sleeping');
        showFace(baseFace());
      }
      if(!sleepTimer&&!reduce.matches&&!document.hidden) sleepTimer=setTimeout(rest,90000);
    }
    function restartRest(){
      clearTimeout(sleepTimer);
      sleepTimer=0;
      syncMotion();
      wake();
    }
    function greet(){
      if(document.hidden||drag||!menu.hidden||Date.now()-lastGreeting<6000||!speech.hidden||!$('#phase-picker').hidden)return;
      lastGreeting=Date.now();
      wake();
      const lines=greetings[skirkDaylight.localPhase().id];
      const choices=lines.filter(line=>line!==speech.textContent);
      speak(choices[Math.floor(Math.random()*choices.length)]);
      if(!reduce.matches){
        temporaryFace(shownFace===1?4:1);
        artwork.animate([{rotate:'0deg'},{rotate:'-7deg'},{rotate:'5deg'},{rotate:'-2deg'},{rotate:'0deg'}],{duration:740,easing:'ease-in-out'});
      }
    }
    pet.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!e.buttons)greet()});
    pet.addEventListener('focus',()=>{if(pet.matches(':focus-visible'))greet()});
    pet.addEventListener('blur',dismissSpeech);
    for(const type of ['pointermove','pointerdown','keydown','scroll','wheel']){
      document.addEventListener(type,wake,{passive:true,capture:true});
    }
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) dismissSpeech();
      restartRest();
    });
    reduce.addEventListener('change',restartRest);
    // Only compare consecutive live samples. A reconnect or a first visit
    // establishes a baseline and must not look like a recovery.
    let lastOnline=null;
    onPresence=online=>{
      const before=lastOnline;
      lastOnline=online;
      if(!before||!online||document.hidden||drag||!menu.hidden)return;
      let restored=0,lost=0;
      for(const {uuid} of state.nodes){
        if(online.has(uuid)&&!before.has(uuid)) restored++;
        if(!online.has(uuid)&&before.has(uuid)) lost++;
      }
      if(!restored&&!lost)return;
      wake();
      if(restored){
        speak(lost?`${restored} 台恢复在线，${lost} 台离线。`:`有 ${restored} 台节点恢复在线了！`);
        if(!reduce.matches){
          temporaryFace(4);
          $('.pet-motion',pet).animate([
            {transform:'translateY(0)',offset:0,easing:'ease-out'},
            {transform:'translateY(-17%)',offset:.38,easing:'ease-in'},
            {transform:'translateY(0)',offset:.73,easing:'ease-out'},
            {transform:'translateY(-4%)',offset:.85,easing:'ease-in'},
            {transform:'translateY(0)'}
          ],{duration:660});
        }
      }else speak(`有 ${lost} 台节点离线了，去看看吧。`);
    };
    updateCompanion=()=>{
      const s=historyPoints.at(-1);
      const count=state.nodes.length;
      const live=state.connection==='live'||state.connection==='demo';
      const missing=count-(s?.count??0);
      const mood=!live||!s||!count?'wait':missing?'warn':'fine';
      if(mood!==panel.dataset.mood) panel.dataset.mood=mood;
      if(!expressionTimer&&!panel.classList.contains('sleeping')) showFace(baseFace());
      if(menu.hidden)return;
      const phase=skirkDaylight.localPhase().id;
      $('#pet-greeting').textContent=({dawn:'早安',day:'日安',dusk:'傍晚好',night:'晚上好'})[phase];
      $('#pet-line').textContent=mood==='wait'?'等待新的监控数据。':missing?`${missing} 台节点离线了，去检查一下吧。`:'今日的深渊格外平静。';
      $('#pet-summary').textContent=s?`${live?'':'上次采样 · '}${s.count}/${count} 在线 · CPU ${pct(s.cpu)}`:'尚未收到采样';
      align();
    };
    pet.onpointerdown=e=>{
      if(e.button!==0 || !e.isPrimary) return;
      const r=pet.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,fx:(e.clientX-r.left)/r.width,fy:(e.clientY-r.top)/r.height};
      dismissSpeech();
      syncMotion();
      suppress=false;
      pet.setPointerCapture(e.pointerId);
    };
    pet.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!suppress && Math.hypot(dx,dy)<6) return;
      if(!suppress) toggle(false);
      suppress=true;
      panel.classList.remove('docked');
      place(e.clientX-drag.fx*panel.offsetWidth,e.clientY-drag.fy*panel.offsetHeight);
    };
    pet.onlostpointercapture=()=>{
      if(drag&&suppress){
        prefs.x=panel.offsetLeft;prefs.y=panel.offsetTop;save();
      }
      drag=null;
      restartRest();
    };
    pet.onclick=e=>{
      if(suppress && e.detail){suppress=false;return}
      toggle(menu.hidden);
      updateCompanion();
    };
    $('#pet-face').onclick=()=>{clearTimeout(expressionTimer);expressionTimer=0;manual=shownFace%4+1;updateCompanion()};
    $('#pet-top').onclick=()=>{
      toggle(false);
      pet.focus({preventScroll:true});
      window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'});
    };
    document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&(!menu.hidden||!speech.hidden)) toggle(false)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggle(false);pet.focus()}});
    addEventListener('resize',align);
    addEventListener('scroll',()=>{if(!drag) align()},{passive:true});
    new ResizeObserver(align).observe(document.querySelector('#view'));
    new MutationObserver(align).observe(document.querySelector('#view'),{childList:true,attributes:true,attributeFilter:['data-mode']});
    align();
    updateCompanion();
    restartRest();
  }

  function generateDecor() {
    const stars = $("#bg-stars");
    if (stars) {
      let html = "";
      for (let i = 0; i < 40; i++) {
        const x = (Math.random() * 100).toFixed(2), y = (Math.random() * 100).toFixed(2);
        const s = (Math.random() * 1.4 + 0.8).toFixed(2);
        const tw = (Math.random() * 4 + 2.5).toFixed(2);
        const delay = (Math.random() * 5).toFixed(2);
        html += `<i class="star" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;--tw:${tw}s;animation-delay:-${delay}s"></i>`;
      }
      stars.innerHTML = html;
    }
    const petals = $("#bg-petals");
    if (petals) {
      let html = "";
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

  const CONN_MAP = { connecting: "正在连接", live: "实时连接", reconnecting: "正在重连", stale: "数据过期", paused: "已暂停", error: "连接异常", demo: "演示数据" };
  function updateConn() {
    const el = $("#conn"); if (!el) return;
    el.dataset.state = state.connection;
    const summary=historyPoints.at(-1);
    const text=state.connection==="live" && summary ? summary.count+" / "+state.nodes.length+" 在线" : CONN_MAP[state.connection];
    if($("#conn-text").textContent!==text) $("#conn-text").textContent=text;
    el.title=CONN_MAP[state.connection];
    const tag=$('#pulse-label');
    if(tag) tag.textContent=state.connection==='live'?'每 2 秒更新':CONN_MAP[state.connection];
    updateCompanion();
  }

  function setupAppearance(){
    const btn=$('#appearance-btn');
    const panel=document.createElement('section');
    panel.id='phase-picker';
    panel.hidden=true;
    panel.setAttribute('aria-label','昼夜外观');
    const hour=n=>String(n).padStart(2,'0')+':00';
    const phases=skirkDaylight.phases;
    panel.innerHTML=`<button data-mode="auto">${ic('clock')}<span>跟随当地时间</span><small></small></button>
      <div>${phases.map((phase,i)=>`<button data-mode="${phase.id}" title="${hour(phase.start)} – ${hour(phases[(i+1)%4].start)}">
        <i aria-hidden="true"></i>${phase.name}</button>`).join('')}</div>`;
    document.body.append(panel);
    const options=$$('button',panel);
    function sync(){
      const {mode,current}=skirkDaylight;
      state.appearance=document.body.dataset.appearance;
      setWallpaper();
      btn.title='昼夜外观 · '+(mode==='auto'?'自动 · ':'')+current.name;
      btn.setAttribute('aria-label',btn.title);
      $('.action-label',btn).innerHTML=ic(mode==='auto'?'cycle':current.id==='night'?'moon':'sun');
      for(const option of options) option.setAttribute('aria-pressed',String(option.dataset.mode===mode));
      $('small',panel).textContent=skirkDaylight.localPhase().name;
    }
    function place(){
      if(panel.hidden) return;
      const r=btn.getBoundingClientRect();
      panel.style.left=clamp(r.right-panel.offsetWidth+12,8,document.documentElement.clientWidth-panel.offsetWidth-8)+'px';
      panel.style.top=clamp($('.orbit').getBoundingClientRect().bottom+9,8,innerHeight-panel.offsetHeight-8)+'px';
    }
    function toggle(open,restore=false){
      panel.hidden=!open;
      btn.setAttribute('aria-expanded',String(open));
      if(open){
        $('small',panel).textContent=skirkDaylight.localPhase().name;
        place();
        $('[aria-pressed=true]',panel).focus({preventScroll:true});
      }else if(restore) btn.focus({preventScroll:true});
    }
    btn.onclick=()=>toggle(panel.hidden);
    panel.onclick=e=>{
      const option=e.target.closest('button');
      if(!option)return;
      skirkDaylight.choose(option.dataset.mode);
      toggle(false,true);
    };
    function outside(e){
      if(!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) toggle(false);
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape') toggle(false,true)});
    addEventListener('resize',place);
    addEventListener('scroll',place,{passive:true});
    document.addEventListener('skirk-appearance',sync);
    sync();
  }

  /* ---------------- list view ---------------- */
  function listMarkup() {
    const groups = [...new Set(state.nodes.map(n => n.group).filter(Boolean))];
    return `
      <div class="section-head">
        <h2 class="section-title">${ic('crystal')}节点总览 <small id="shown-count"></small></h2>
        <span class="section-desc">${ic('network')}<span id="pulse-label">每 2 秒更新</span></span>
      </div>
      <div class="nodes-toolbar">
        <div class="search glass-search" role="search">${pane}
          <svg class="glass-search__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
          <input class="glass-search__input" id="search-input" type="search" placeholder="搜索节点 / 地区 / 系统" aria-label="搜索节点" />
        </div>
        <div class="seg glass-segmented" id="group-seg" role="radiogroup" aria-label="节点分组">${rail}
          <button class="glass-segmented__option active" data-group="all" role="radio" aria-checked="true">全部</button>
          ${groups.map(g => `<button class="glass-segmented__option" data-group="${esc(g)}" role="radio" aria-checked="false">${esc(g)}</button>`).join("")}
        </div>
        <div class="seg glass-segmented" id="status-seg" role="radiogroup" aria-label="在线状态">${rail}
          <button class="glass-segmented__option active" data-status="all" role="radio" aria-checked="true">全部</button>
          <button class="glass-segmented__option" data-status="online" role="radio" aria-checked="false">在线</button>
          <button class="glass-segmented__option" data-status="offline" role="radio" aria-checked="false">离线</button>
        </div>
      </div>
      <div class="node-pager"><div class="node-track"><div class="nodes-grid" id="nodes-grid"></div></div></div>`;
  }

  let finishFilterSlide=()=>{};
  // Move both pages on one track. Only the visible part of the departing
  // page is copied; the incoming grid keeps its live cards and controls.
  function bindFilterPager(){
    const filters={group:$('#group-seg'),status:$('#status-seg')};
    const options={group:$$('button',filters.group),status:$$('button',filters.status)};
    // Each rail always controls its own filter. The grid follows the last one used.
    let swipeKey='status';
    const pager=$('.node-pager'),track=$('.node-track'),grid=$('#nodes-grid');
    const index=key=>options[key].findIndex(b=>b.dataset[key]===state.filter[key]);
    const translate=x=>'translate3d('+x+'px,0,0)';
    let slide=null, drag=null;
    function select(key,i){
      const buttons=options[key];
      state.filter[key]=buttons[i].dataset[key];
      buttons.forEach((b,k)=>{
        b.classList.toggle('active',k===i);
        b.setAttribute('aria-checked',String(k===i));
      });
      updateGrid({filterOnly:true,sliding:true});
    }
    function finish(){
      if(!slide) return;
      const {copy,move,key,from,cancel}=slide;
      slide=null;
      move?.cancel();
      if(cancel) select(key,from);
      copy.remove();
      track.style.transform='';
      track.style.minHeight='';
      grid.style.paddingTop='';
      pager.classList.remove('moving');
      grid.dispatchEvent(new Event('grid-slide-end',{bubbles:true}));
      grid.dispatchEvent(new Event('dashboard-settled',{bubbles:true}));
    }
    function begin(key,to){
      const from=index(key);
      const rect=grid.getBoundingClientRect();
      const previousScroll=scrollY;
      if(reduce.matches || rect.top>=innerHeight || !rect.width){
        select(key,to);
        if(scrollY>previousScroll) window.scrollTo({top:previousScroll,behavior:'instant'});
        return;
      }
      const distance=Math.sign(to-from)*(rect.width+32);
      const copy=document.createElement('div');
      copy.className='slide-copy';
      copy.inert=true;
      copy.style.transform=translate(-distance);
      for(const el of grid.children){
        const r=el.getBoundingClientRect();
        if(r.bottom< -45 || r.top>innerHeight+45) continue;
        const tile=el.cloneNode(true);
        Object.assign(tile.style,{position:'absolute',left:el.offsetLeft+'px',top:el.offsetTop+'px',
          width:el.offsetWidth+'px',height:el.offsetHeight+'px'});
        copy.append(tile);
      }
      slide={key,from,distance,copy};
      pager.classList.add('moving');
      track.style.minHeight=rect.height+'px';
      track.append(copy);
      select(key,to);
      // Browsers may restore an older deep scroll when the list grows again.
      if(scrollY>previousScroll) window.scrollTo({top:previousScroll,behavior:'instant'});
      // At a deep scroll position, align a shorter page to its final viewport.
      const bottom=document.documentElement.scrollHeight-rect.bottom-scrollY;
      const shift=innerHeight-rect.top-grid.offsetHeight-bottom;
      if(shift>0 && grid.offsetHeight<rect.height)
        grid.style.paddingTop=Math.min(shift,rect.height-grid.offsetHeight)+'px';
      grid.dispatchEvent(new Event('grid-slide-start',{bubbles:true}));
      track.style.transform=translate(distance);
    }
    function settle(dx,cancel=false){
      if(!slide) return;
      const current=slide;
      const start=current.distance+dx,end=cancel?current.distance:0;
      current.cancel=cancel;
      const duration=180+200*Math.min(1,Math.abs((end-start)/current.distance));
      current.move=track.animate([{transform:translate(start)},{transform:translate(end)}],
        {duration,easing:'cubic-bezier(.22,.72,.22,1)',fill:'forwards'});
      current.move.onfinish=()=>{if(slide===current) finish()};
    }
    function activate(key,i){
      swipeKey=key;
      if(i===index(key)&&!slide?.cancel) return;
      // Only a reversal on the same rail can resume the current offset.
      const reverse=slide?.key===key && i===slide.from && !slide.cancel;
      const dx=reverse?new DOMMatrixReadOnly(getComputedStyle(track).transform).m41:0;
      finish();
      if(i===index(key)) return;
      begin(key,i);
      settle(dx);
    }
    function down(e){
      if(e.pointerType!=='touch'||!e.isPrimary||e.clientX<18||e.clientX>innerWidth-18) return;
      const key=e.currentTarget===pager?swipeKey:e.currentTarget.dataset.filter;
      drag={key,id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,dx:0};
    }
    function move(e){
      if(!drag||e.pointerId!==drag.id) return;
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(!drag.locked){
        if(Math.max(Math.abs(x),Math.abs(y))<9) return;
        if(Math.abs(x)<Math.abs(y)*1.3){drag=null;return}
        finish();
        drag.locked=true;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.sign=Math.sign(x);
        drag.to=index(drag.key)-drag.sign;
        if(!options[drag.key][drag.to]) return;
        if(!reduce.matches) begin(drag.key,drag.to);
      }
      drag.dx=drag.sign*Math.max(0,x*drag.sign);
      if(slide) track.style.transform=translate(slide.distance+drag.dx);
    }
    function release(e){
      if(e.type==='lostpointercapture' && e.target!==e.currentTarget) return;
      if(!drag||e.pointerId!==drag.id) return;
      const {key,dx,time,to,locked}=drag;
      drag=null;
      // A second touch may suppress the browser's synthetic click after a tap.
      // Commit a rail tap on release. A later click on the active option is a no-op.
      if(!locked){
        if(e.type==='pointerup' && e.currentTarget===filters[key]){
          const i=options[key].indexOf(e.target.closest('button'));
          if(i>=0) activate(key,i);
        }
        return;
      }
      if(!options[key][to]) return;
      const distance=Math.abs(dx);
      const commit=e.type==='pointerup' && (distance>=Math.min(110,pager.clientWidth*.22)
        || (distance>32 && distance/(e.timeStamp-time)>.45));
      if(commit) swipeKey=key;
      if(slide) settle(dx,!commit);
      else if(commit) begin(key,to);
    }
    for(const key of Object.keys(filters)){
      filters[key].dataset.filter=key;
      options[key].forEach((button,i)=>button.addEventListener('click',()=>activate(key,i)));
    }
    for(const surface of [pager,...Object.values(filters)]){
      surface.addEventListener('pointerdown',down);
      surface.addEventListener('pointermove',move);
      for(const type of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(type,release);
    }
    return ()=>{drag=null;finish()};
  }

  function bindListEvents() {
    const search = $("#search-input");
    search.value = state.filter.q;
    for (const key of ["group", "status"]) {
      const options = $$("#" + key + "-seg button");
      if (!options.some(b => b.dataset[key] === state.filter[key])) state.filter[key] = "all";
      for (const b of options) {
        const checked = b.dataset[key] === state.filter[key];
        b.classList.toggle("active", checked);
        b.setAttribute("aria-checked", String(checked));
      }
    }
    finishFilterSlide=bindFilterPager();
    search.addEventListener("input", e => { finishFilterSlide(); state.filter.q = e.target.value.trim(); updateGrid({filterOnly:true}); });
  }

  function bindSearchKey() {
    document.addEventListener("keydown", e => {
      const search = $("#search-input");
      if (e.key === "/" && state.route.name==="list" && search && document.activeElement !== search) { e.preventDefault(); search.focus(); }
    });
  }

  function filteredNodes() {
    const q = state.filter.q.toLowerCase();
    return state.nodes.filter(n => {
      if (state.filter.group !== "all" && n.group !== state.filter.group) return false;
      const st = statusOf(n.uuid);
      if (state.filter.status !== "all" && st !== state.filter.status) return false;
      if (q) {
        const hay = [n.name, n.group, n.region, n.os, n.cpu_name, n.tags].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updateList() {
    if (state.route.name !== "list") return;
    updateStats();
    updateGrid();
  }

  // One point per received snapshot. Missing measurements stay missing.
  const historyPoints=[];
  const average=values=>{
    const measured=values.filter(Number.isFinite);
    return measured.length ? measured.reduce((a,b)=>a+b,0)/measured.length : null;
  };
  function measure(){
    const rows=state.nodes.filter(n=>state.online.has(n.uuid)).map(nodeStats);
    const values=k=>rows.map(s=>numeric(s.r?.network?.[k])).filter(n=>n!==null && n>=0);
    const sum=k=>{const v=values(k);return v.length?v.reduce((a,b)=>a+b,0):null};
    return {time:state.lastUpdate, count:rows.length,cpu:average(rows.map(s=>s.cpu)),
      ram:average(rows.map(s=>s.ram)),disk:average(rows.map(s=>s.disk)),
      up:sum('up'), down:sum('down'), out:sum('totalUp'), incoming:sum('totalDown')};
  }
  function summaryMarkup(){
    const tile=(icon,name,content)=>`<section class="stat glass-card">${pane}
       <div class="tile-name">${ic(icon)}${name}</div>${content}</section>`;
    const pair=(a,b)=>`<div class="duo"><span>${ic('down')}<b id="${a}">—</b></span><span>${ic('up')}<b id="${b}">—</b></span></div>`;
    return `<div class="stat-grid">
      ${tile('server','在线节点',`<div class="big-num"><b id="stat-online">—</b><small> / ${state.nodes.length}</small></div>
        <span id="offline-count"></span><div class="dial"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/><circle id="arc" cx="30" cy="30" r="25" pathLength="100" stroke-dasharray="0 100"/></svg><b id="ratio">—</b></div>`)}
      ${tile('cpu','平均 CPU','<div class="big-num" id="stat-cpu">—</div><div id="mini-cpu" class="mini"></div>')}
      ${tile('network','实时网络速率',pair('stat-down','stat-up')+'<div id="mini-net" class="mini"></div>')}
      ${tile('traffic','累计流量',pair('stat-in','stat-out')+'<div class="split-bar"><i></i></div>')}
    </div>`;
  }
  function chart(keys,mini=false) {
    const data=historyPoints.slice(mini?-30:-90);
    const values=data.flatMap(d=>keys.map(k=>d[k])).filter(Number.isFinite);
    if (data.length<2 || !values.length) return '<small class="waiting">等待采样</small>';
    const rates=keys.includes('up');
    const max= !mini && !rates ? 100 : Math.max(1,...values)*1.1;
    const end=data.at(-1).time, start=data[0].time;
    const w=mini?240:900,h=mini?30:180;
    const paths=keys.map(k=>{
      let d='',prev=null;
      for(const s of data){
        if(!Number.isFinite(s[k])) {prev=null;continue}
        const x=(s.time-start)*w/Math.max(1,end-start),y=h-3-clamp(s[k]/max,0,1)*(h-6);
        d+=(prev && s.time-prev<6000?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
        prev=s.time;
      }
      return `<path d="${d}" stroke="var(--${k})" stroke-width="${mini?1.9:2.4}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    }).join('');
    const svg=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" fill="none" aria-hidden="true">${paths}</svg>`;
    if(mini) return svg;
    const time=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false});
    return `<div class="plot"><div class="axis">${[1,.5,0].map(x=>`<span>${rates?bytes(max*x,true):pct(max*x)}</span>`).join('')}</div>${svg}</div>
      <div class="axis-time"><span>${time(start)}</span><span>${time(end)}</span></div>`;
  }
  // Animate values only within a unit. Do not interpolate through a unit change.
  function number(id,value,format=String){
    const el=document.getElementById(id);
    const old=el.previousValue;
    el.previousValue=value;
    cancelAnimationFrame(el.frame);
    const final=value==null?'—':format(value);
    if(old==null || value==null || old===value || reduce.matches || format(old).split(' ')[1]!==final.split(' ')[1]) {
      el.textContent=final;return;
    }
    const start=performance.now();
    const tick=t=>{
      if (!el.isConnected) return;
      const p=clamp((t-start)/390,0,1);
      el.textContent=p===1?final:format(old+(value-old)*(1-(1-p)**3));
      if(p<1) el.frame=requestAnimationFrame(tick);
    };
    el.frame=requestAnimationFrame(tick);
  }
  function updateStats(){
    if (!$('#stat-online')) return;
    const s=historyPoints.at(-1);
    if(!s) return;
    const total=state.nodes.length;
    const rate=total?100*s.count/total:0;
    number('stat-online',s.count,v=>String(Math.round(v)));
    $('#offline-count').textContent=total-s.count ? `${total-s.count} 台离线` : total?'全部在线':'暂无节点';
    $('#arc').setAttribute('stroke-dasharray',rate+' 100');
    $('#ratio').textContent=total?Math.round(rate)+'%':'—';
    number('stat-cpu',s.cpu,pct);
    number('stat-down',s.down,v=>bytes(v,true));
    number('stat-up',s.up,v=>bytes(v,true));
    number('stat-in',s.incoming,bytes);
    number('stat-out',s.out,bytes);
    $('#mini-net').innerHTML=chart(['down','up'],true);
    $('#mini-cpu').innerHTML=chart(['cpu'],true);
    const bar=$('.split-bar');
    const sum=s.incoming+s.out;
    bar.hidden=!sum || s.incoming==null || s.out==null;
    bar.firstChild.style.width=(sum?s.incoming/sum*100:0)+'%';
    bar.title=`下行 ${bytes(s.incoming)} · 上行 ${bytes(s.out)}`;
  }

  // Keep one set of optical surfaces. Only the inner content changes tabs.
  function reportFaces(renderFace) {
    return ['stats','network'].map(name =>
      `<div data-face="${name}" ${name===state.route.name?'':'inert'}>${renderFace(name==='network')}</div>`
    ).join('');
  }
  function reportMarkup(){
    const table = net => {
      const columns=net?['下行速率','上行速率','下行流量','上行流量']:['CPU','内存','磁盘','运行时间'];
      return `<div class="report-head"><h2>节点明细</h2><span>${net?'按实时总速率排序':'按 CPU 使用率排序'}</span></div>
        <div class="table-wrap" tabindex="0"><table>
          <thead><tr><th>节点</th>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
          <tbody></tbody>
        </table></div>`;
    };
    return `
      <section class="panel glass-card">${pane}
        <div class="report-stack report-plots">${reportFaces(net=>`
          <div class="report-head"><h2>${net?'全站实时速率':'在线节点平均使用率'}</h2>
            <div class="legend"></div></div>
          <div class="trend"></div>`)}</div>
        <div class="chart-foot"><span id="sample-count"></span><span>本次访问 · 最近 90 次采样</span></div>
      </section>
      <section class="panel glass-card">${pane}
        <div class="report-stack report-tables">${reportFaces(table)}</div>
      </section>`;
  }

  // All three top-level tabs own the same summary, glass surfaces and controls.
  // The two bodies overlap only while fading. Inert removes inactive controls
  // from tab order and pointer hit testing without destroying their state.
  function mountDashboard(){
    const list=state.route.name==='list';
    const view=$('#view');
    view.dataset.mode=list?'list':'report';
    view.innerHTML=`<div class="dashboard">
      <div class="dashboard-head">
        <div class="hero-track" ${list?'':'inert'}>${heroMarkup()}</div>
        <div class="report-stack report-titles" ${list?'inert':''}>
          ${reportFaces(net=>`<h1>${net?'网络监控':'资源统计'}</h1>`)}
        </div>
      </div>
      <div class="dashboard-content">
        ${summaryMarkup()}
        <div class="dashboard-body">
          <div class="node-list" ${list?'':'inert'}>${listMarkup()}</div>
          <div class="report" ${list?'inert':''}>${reportMarkup()}</div>
        </div>
      </div>
    </div>`;
    bindSky();
    bindListEvents();
    for (const tbody of $$('.report tbody')) {
      for (const n of state.nodes){
        const row=tbody.insertRow();
        row.insertCell().innerHTML=`<button class="nc-title" data-detail="${esc(n.uuid)}">${flag(n)} ${esc(n.name)}</button>`;
        for (let i=0;i<4;i++) row.insertCell();
      }
    }
    if(list) updateList();
    else updateReport();
  }
  function switchDashboard(){
    const view=$('#view');
    const list=state.route.name==='list';
    const mode=list?'list':'report';
    const changingMode=view.dataset.mode!==mode;
    if(!list){
      for(const face of $$('.dashboard [data-face]')){
        face.toggleAttribute('inert',face.dataset.face!==state.route.name);
      }
      updateReportContent();
    } else if(changingMode) {
      showSlide(slide);
      updateGrid();
    }
    if(!changingMode) return;
    // Start at the current visual position, even on a mid-animation reversal.
    const content=$('.dashboard-content');
    const top=content.getBoundingClientRect().top+scrollY;
    for(const animation of content.getAnimations()) animation.cancel();
    for(const el of $$('.hero-track,.node-list')) el.toggleAttribute('inert',!list);
    for(const el of $$('.report-titles,.report')) el.toggleAttribute('inert',list);
    view.dataset.mode=mode;
    // A shorter tab may clamp scrollY. Animate only the header height difference.
    const offset=top-(content.getBoundingClientRect().top+scrollY);
    if(offset && !reduce.matches){
      const move=content.animate([
        {transform:`translateY(${offset}px)`},{transform:'translateY(0)'}
      ],{duration:360,easing:'cubic-bezier(.25,.7,.25,1)'});
      move.onfinish=()=>content.dispatchEvent(new Event('dashboard-settled',{bubbles:true}));
    }
  }
  function updateReport(){
    updateStats();
    updateReportContent();
  }
  function updateReportContent(){
    $('#sample-count').textContent=`已采集 ${historyPoints.length} 个数据点`;
    const net=state.route.name==='network';
    const active='.report [data-face="'+state.route.name+'"] ';
    const keys=net?['down','up']:['cpu','ram','disk'];
    const names={cpu:'CPU',ram:'内存',disk:'磁盘',down:'下行',up:'上行'};
    const s=historyPoints.at(-1);
    $(active+'.legend').innerHTML=keys.map(k=>`<span style="--key:var(--${k})">${names[k]} ${net?bytes(s?.[k],true):pct(s?.[k])}</span>`).join('');
    $(active+'.trend').innerHTML=chart(keys);
    const tbody=$(active+'tbody');
    const rows=new Map($$('tr',tbody).map(row=>[$('button',row).dataset.detail,row]));
    const ranked=state.nodes.map(n=>{
      const {r,st,cpu,ram,disk}=nodeStats(n);
      const v=r?.network;
      const row=rows.get(n.uuid);
      row.className=st;
      const values=net?[bytes(v?.down,true),bytes(v?.up,true),bytes(v?.totalDown),bytes(v?.totalUp)]:[pct(cpu),pct(ram),pct(disk),uptime(r?.uptime)];
      if(st==='offline') values[0]='离线';
      values.forEach((val,i)=>row.cells[i+1].textContent=val);
      return {row,score:net?(v?(numeric(v.up)||0)+(numeric(v.down)||0):-1):(cpu??-1)};
    }).sort((a,b)=>b.score-a.score);
    if(!tbody.contains(document.activeElement)) ranked.forEach(({row},i)=>{
      if(tbody.rows[i]!==row) tbody.insertBefore(row,tbody.rows[i]);
    });
  }

  function updateGrid({filterOnly=false,sliding=false}={}) {
    const grid = $("#nodes-grid"); if (!grid) return;
    const list = filteredNodes();
    $('#shown-count').textContent=list.length===state.nodes.length?list.length:list.length+' / '+state.nodes.length;

    // Every filter preserves state.nodes order. Remove only excluded cards, then
    // insert missing ones in the gaps so retained lenses never disconnect.
    const wanted = new Set(list.map(n => n.uuid));
    let changed = false;
    for (const card of $$(".node-card", grid)) {
      if (!wanted.has(card.dataset.node)) {
        card.remove();
        changed = true;
      }
    }
    const empty = $(".empty-state", grid);
    if (!list.length) {
      if (!empty) grid.innerHTML = state.nodes.length
        ? '<div class="empty-state"><h3>没有匹配的节点</h3><p>试试更换分组或清空搜索。</p></div>'
        : '<div class="empty-state"><h3>暂无节点</h3><p>通过 Komari 后台或 Agent 添加节点后即可在此展示。</p></div>';
      return;
    }
    empty?.remove();
    let next = grid.firstElementChild;
    const tpl = document.createElement("template");
    for (const n of list) {
      const card = next?.dataset.node === n.uuid ? next : null;
      if (card) {
        next = card.nextElementSibling;
        if (filterOnly) continue;
      }
      tpl.innerHTML = nodeCard(n).trim();
      const fresh = tpl.content.firstElementChild;
      if (!card) {
        grid.insertBefore(fresh, next);
        changed = true;
        if (filterOnly) {
          animateBars(fresh);
          if (!sliding && !reduce.matches) fresh.animate([{opacity:0},{}], {duration:200,easing:"ease-out"});
        }
        continue;
      }
      // Only live data updates need to replace the readings.
      card.className = fresh.className;
      for (const selector of [".status", ".nc-metrics", ".nc-net", ".nc-foot-info"]) {
        card.querySelector(selector).replaceWith(fresh.querySelector(selector));
      }
      card.querySelector(".spark")?.remove();
      const spark = fresh.querySelector(".spark");
      if (spark) card.querySelector(".nc-foot").before(spark);
    }
    // A card can change columns without changing the page height.
    if (changed) grid.dispatchEvent(new Event("dashboard-settled",{bubbles:true}));
    if (filterOnly) return;
    animateBars(grid);
    for (const n of state.nodes) {
      const s = nodeStats(n);
      state.prevStats.set(n.uuid, { cpu: s.cpu, ram: s.ram, disk: s.disk });
    }
  }

  function animateBars(root) {
    const bars = root.querySelectorAll(".bar > span[data-target]");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bars.forEach(el => { el.style.width = el.dataset.target + "%"; });
    }));
  }

  function barRow(label, pctVal, sub, fromVal) {
    const v = pctVal === null ? null : clamp(pctVal);
    const from = (fromVal === null || fromVal === undefined) ? (v === null ? 0 : v) : clamp(fromVal);
    const cls = v === null ? "" : v >= 90 ? "danger" : v >= 75 ? "warn" : "";
    return `<div class="metric">
      <div class="metric-top"><span class="metric-name">${label}</span><small>${sub}</small><span class="metric-val"><span class="pct">${v === null ? "—" : v.toFixed(1) + "%"}</span></span></div>
      <div class="bar ${cls}"><span style="width:${from}%" data-target="${v === null ? 0 : v}"></span></div>
    </div>`;
  }

  const OS_LOGOS = [
    { re: /windows/i, slug: "windows", name: "Windows" },
    { re: /mac\s?os|darwin|os\s?x/i, slug: "apple", name: "macOS" },
    { re: /freebsd/i, slug: "freebsd", name: "FreeBSD" },
    { re: /kali/i, slug: "kalilinux", name: "Kali Linux" },
    { re: /deepin/i, slug: "deepin", name: "Deepin" },
    { re: /ubuntu/i, slug: "ubuntu", name: "Ubuntu" },
    { re: /debian/i, slug: "debian", name: "Debian" },
    { re: /almalinux|alma\s?linux/i, slug: "almalinux", name: "AlmaLinux" },
    { re: /rocky/i, slug: "rockylinux", name: "Rocky Linux" },
    { re: /centos/i, slug: "centos", name: "CentOS" },
    { re: /fedora/i, slug: "fedora", name: "Fedora" },
    { re: /arch/i, slug: "archlinux", name: "Arch Linux" },
    { re: /alpine/i, slug: "alpinelinux", name: "Alpine Linux" },
    { re: /open\s?suse|suse/i, slug: "opensuse", name: "openSUSE" },
    { re: /red\s?hat|rhel/i, slug: "redhat", name: "Red Hat" },
    { re: /linux/i, slug: "linux", name: "Linux" },
  ];

  function osLogo(n) {
    const text = [n.os, n.kernel_version, n.arch].filter(Boolean).join(" ").toLowerCase();
    const hit = OS_LOGOS.find(x => x.re.test(text));
    if (hit) {
      return `<span class="nc-avatar nc-avatar--os" role="img" aria-label="${hit.name}" title="${hit.name}"><img src="${ASSET}os-icons/${hit.slug}.svg" alt="${hit.name}" loading="lazy" /></span>`;
    }
    return `<span class="nc-avatar" aria-hidden="true">${esc((n.name || "?").trim().charAt(0))}</span>`;
  }

  function remaining(n) {
    if (!n.expired_at) return { text: "长期", state: "none", title: "未设置到期时间" };
    const t = Date.parse(n.expired_at);
    if (!Number.isFinite(t)) return { text: "—", state: "none", title: "到期时间未知" };
    const diff = t - Date.now();
    const date = new Date(t).toLocaleDateString("zh-CN");
    if (diff <= 0) return { text: "已到期", state: "expired", title: `到期：${date}` };
    const days = Math.floor(diff / 86400000);
    let text;
    if (days >= 365) {
      const y = Math.floor(days / 365);
      const m = Math.floor((days % 365) / 30);
      text = `剩余 ${y} 年${m ? ` ${m} 月` : ""}`;
    } else if (days >= 30) {
      const m = Math.floor(days / 30);
      const d = days % 30;
      text = `剩余 ${m} 月${d ? ` ${d} 天` : ""}`;
    } else {
      text = `剩余 ${days} 天`;
    }
    return { text, state: days < 7 ? "urgent" : "ok", title: `到期：${date}` };
  }

  function nodeCard(n) {
    const { st, r, cpu, ram, disk } = nodeStats(n);
    const prev = state.prevStats.get(n.uuid) || {};
    const rem = remaining(n);
    const statusTxt = st === "online" ? "在线" : st === "offline" ? "离线" : "待更新";
    const cpuSub = r?.load ? `负载 ${(numeric(r.load.load1) ?? 0).toFixed(2)}` : "";
    const memSub = r ? `${bytes(r.ram?.used)} / ${bytes(capacity(r.ram?.total, n.mem_total))}` : bytes(n.mem_total);
    const diskSub = r ? `${bytes(r.disk?.used)} / ${bytes(capacity(r.disk?.total, n.disk_total))}` : bytes(n.disk_total);
    const spark = (state.theme.show_sparkline !== false && st === "online") ? sparkline(state.samples.get(n.uuid) || []) : "";
    return `<article class="node-card glass-card glass-sheen ${st}" data-node="${esc(n.uuid)}">${pane}
      <div class="nc-head">
        <span class="node-flag">${flag(n)}</span>
        <div class="nc-title-wrap">
          <button class="nc-title" data-detail="${esc(n.uuid)}" title="${esc(n.name)}">${esc(n.name)}</button>
          <div class="nc-sub">${osLogo(n)} ${esc([n.os?.split(" (")[0], n.virtualization].filter(Boolean).join(" · ") || "系统信息待上报")}</div>
        </div>
        <span class="status ${st}"><i class="dot"></i>${statusTxt}</span>
      </div>
      <div class="nc-meta">
        <span class="chip">${esc(n.cpu_cores || "—")} vCPU</span>
        <span class="chip">${esc(n.arch || "—")}</span>
        ${n.group ? `<span class="chip">${esc(n.group)}</span>` : ""}
        <span class="price">${esc(priceText(n))}${n.billing_cycle && numeric(n.price) ? ' / '+esc(n.billing_cycle)+' 天':''}</span>
      </div>
      <div class="nc-metrics">
        ${barRow("CPU", cpu, cpuSub, prev.cpu)}
        ${barRow("内存", ram, memSub, prev.ram)}
        ${barRow("磁盘", disk, diskSub, prev.disk)}
      </div>
      <div class="nc-net">
        <div><span class="rate down">${ic('down')}<strong>${bytes(r?.network?.down,true)}</strong></span><small>累计下行 ${bytes(r?.network?.totalDown)}</small></div>
        <div><span class="rate up">${ic('up')}<strong>${bytes(r?.network?.up,true)}</strong></span><small>累计上行 ${bytes(r?.network?.totalUp)}</small></div>
      </div>
      ${spark}
      <div class="nc-foot">
        <div class="nc-foot-info">
          <span class="uptime">${ic("clock")}${st === "online" ? uptime(r?.uptime) : "—"}</span>
          <span class="remain ${rem.state}" title="${esc(rem.title)}">${ic("calendar")}${esc(rem.text)}</span>
        </div>
        <button class="btn-detail glass-btn glass-btn--plain" aria-label="${esc(n.name)} 详情" data-detail="${esc(n.uuid)}">${action("详情" + ic("chevron"))}</button>
      </div>
    </article>`;
  }

  /* ---------------- detail view ---------------- */
  function renderDetail(uuid) {
    const n = state.nodes.find(x => x.uuid === uuid);
    if (!n) { const v = $("#view"); if (v) v.innerHTML = `<div class="detail"><div class="detail-top"><button class="back-btn glass-btn glass-btn--plain glass-btn--sm" data-back>${action(ic("back") + "返回", "#bg-wallpaper")}</button></div><div class="empty-state"><h3>节点不存在</h3></div></div>`; return; }
    const { st } = nodeStats(n);
    const statusTxt = st === "online" ? "在线" : st === "offline" ? "离线" : "待更新";
    $("#view").innerHTML = `<section class="detail" data-detail-root="${esc(uuid)}">
      <div class="detail-top">
        <button class="back-btn glass-btn glass-btn--plain glass-btn--sm" data-back>${action(ic("back") + "返回"+pages[state.route.from||"list"], "#bg-wallpaper")}</button>
        <div class="detail-title"><span class="flag">${flag(n)}</span><h1>${esc(n.name)}</h1><span class="status ${st}" id="d-status"><i class="dot"></i>${statusTxt}</span></div>
      </div>
      <div class="d-badges">
        <span class="chip">${esc(n.cpu_cores || "—")} vCPU</span>
        <span class="chip">${esc(bytes(n.mem_total))} RAM</span>
        <span class="chip">${esc(n.arch || "—")}</span>
        <span class="chip">${esc(n.os || "未知系统")}</span>
        ${n.group ? `<span class="chip">${esc(n.group)}</span>` : ""}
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
            ${infoRow("CPU 型号", n.cpu_name)}
            ${infoRow("虚拟化", n.virtualization)}
            ${infoRow("操作系统", n.os)}
            ${infoRow("内核版本", n.kernel_version)}
            ${infoRow("架构", n.arch)}
            ${infoRow("内存容量", bytes(n.mem_total))}
            ${infoRow("磁盘容量", bytes(n.disk_total))}
            ${infoRow("Swap", bytes(n.swap_total))}
            ${infoRow("流量配额", n.traffic_limit ? bytes(n.traffic_limit) : "∞")}
            ${infoRow("节点 UUID", n.uuid)}
          </div>
        </div>
      </div>
    </section>`;
    updateDetail(uuid);
  }
  function infoRow(k, v) { return `<div class="info-row"><span class="k">${esc(k)}</span><span class="v">${esc(v ?? "—")}</span></div>`; }

  function updateDetail(uuid) {
    const n = state.nodes.find(x => x.uuid === uuid); if (!n) return;
    const { st, r, cpu, ram, disk } = nodeStats(n);
    // overview cards
    const exp = expiry(n);
    const daysLeft = Math.max(0, (Date.parse(n.expired_at) - Date.now()) / 86400000);
    const price = numeric(n.price);
    const cycle = numeric(n.billing_cycle) || 30;
    const monthly = price ? (price * 30 / Math.max(1, cycle)) : 0;
    const cards = [
      ["节点价格", price ? `${n.currency || "$"}${price}` : "免费", false],
      ["月均支出", price ? `${n.currency || "$"}${monthly.toFixed(2)} / 月` : "免费", false],
      ["剩余时间", exp.text, exp.urgent],
      ["剩余价值估算", price && Number.isFinite(daysLeft) && numeric(n.billing_cycle)>0 ? (n.currency || "$") + (price*daysLeft/cycle).toFixed(2) : "—", false],
      ["累计流量", { up: bytes(r?.network?.totalUp), down: bytes(r?.network?.totalDown) }, true],
      ["流量配额", n.traffic_limit ? bytes(n.traffic_limit) : "∞", false],
      ["运行时间", st === "online" ? uptime(r?.uptime) : "—", false],
      ["连接数", r?.connections ? String((numeric(r.connections.tcp) || 0) + (numeric(r.connections.udp) || 0)) : "—", false],
    ];
    const cEl = $("#d-cards");
    if (cEl && !cEl.children.length) {
      cEl.innerHTML = cards.map(([l]) => `<div class="d-card glass-card">${pane}<div class="d-card-label">${l}</div><div class="d-card-value"></div></div>`).join("");
    }
    if (cEl) cards.forEach(([, v, acc], i) => {
      const inner = (v && typeof v === "object")
        ? `<span class="d-split"><span>↑ 上行 ${esc(v.up)}</span><span>↓ 下行 ${esc(v.down)}</span></span>`
        : esc(v);
      const value = cEl.children[i].querySelector(".d-card-value");
      value.classList.toggle("accent", acc);
      value.innerHTML = inner;
    });

    const mEl = $("#d-metrics");
    if (mEl) {
      const prev = state.prevStats.get(uuid) || {};
      mEl.innerHTML = [
        ["CPU", cpu, r?.load ? `负载 ${(numeric(r.load.load1) ?? 0).toFixed(2)}` : "", "cpu"],
        ["内存", ram, r ? `${bytes(r.ram?.used)} / ${bytes(capacity(r.ram?.total, n.mem_total))}` : bytes(n.mem_total), "ram"],
        ["磁盘", disk, r ? `${bytes(r.disk?.used)} / ${bytes(capacity(r.disk?.total, n.disk_total))}` : bytes(n.disk_total), "disk"],
      ].map(([k, v, s, key]) => {
        const from = (prev[key] === null || prev[key] === undefined) ? (v === null ? 0 : clamp(v)) : clamp(prev[key]);
        return `<div class="dm"><div class="dm-top"><span class="k">${k}</span><span class="v">${v === null ? "—" : clamp(v).toFixed(1) + "%"}${s ? " · " + s : ""}</span></div><div class="bar ${v >= 90 ? "danger" : v >= 75 ? "warn" : ""}"><span style="width:${from}%" data-target="${v === null ? 0 : clamp(v)}"></span></div></div>`;
      }).join("");
      animateBars(mEl);
      state.prevStats.set(uuid, { cpu, ram, disk });
    }

    const sEl = $("#d-spark");
    if (sEl) { sEl.innerHTML = `<div class="dm-top"><span class="k">CPU 趋势</span><span class="v">近 ${ (state.samples.get(uuid) || []).length } 次采样</span></div>` + sparkline(state.samples.get(uuid) || [], 640, 120); }

    const stEl = $("#d-status");
    if (stEl) { stEl.className = "status " + st; stEl.innerHTML = `<i class="dot"></i>${st === "online" ? "在线" : st === "offline" ? "离线" : "待更新"}`; }
  }

  /* ---------------- routing ---------------- */
  function parseRoute(){
    const m=location.pathname.match(/^\/instance\/([^/?#]+)/);
    const page=['stats','network'].includes(location.hash.slice(1))?location.hash.slice(1):'list';
    return m?{name:'detail',uuid:decodeURIComponent(m[1]),from:page}:{name:page};
  }
  function drawPage(reuse=false){
    finishFilterSlide();
    clearInterval(timer);
    state.route=parseRoute();
    for(const b of $$('.orbit-nav button')){
      const active=b.dataset.page===(state.route.from||state.route.name);
      b.setAttribute('aria-checked',String(active));
      b.classList.toggle('active',active);
    }
    if(state.route.name==='detail'){
      finishFilterSlide=()=>{};
      $('#view').removeAttribute('data-mode');
      renderDetail(state.route.uuid);
    }else if(reuse && $('#view > .dashboard')) switchDashboard();
    else mountDashboard();
    updateConn();
  }
  function navigate(page,uuid){
    const url=(uuid?'/instance/'+encodeURIComponent(uuid):'/')+(page==='list'?'':'#'+page);
    const dashboard=!uuid && !!$('#view > .dashboard');
    if(location.pathname+location.hash===url && dashboard) return;
    if(location.pathname+location.hash!==url) history.pushState({},'',url);
    drawPage(dashboard);
    if(!dashboard) window.scrollTo({top:0,behavior:'instant'});
  }
  function render(){
    if(state.route.name==='detail') updateDetail(state.route.uuid);
    else if(state.route.name==='list') updateList();
    else updateReport();
    updateConn();
  }
  function bindGlobal(){
    bindSearchKey();
    document.addEventListener('click',e=>{
      const page=e.target.closest('[data-page]');
      if(page && !e.ctrlKey && !e.metaKey){
        e.preventDefault();
        navigate(page.dataset.page);
        return;
      }
      const d=e.target.closest('[data-detail]');
      if(d) navigate(state.route.name,d.dataset.detail);
      if(e.target.closest('[data-back]')) navigate(state.route.from||'list');
    });
    document.addEventListener('pointermove',e=>{
      if(reduce.matches||e.pointerType==='touch') return;
      const card=e.target.closest('.node-card,.sky');
      if(!card)return;
      const r=card.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      card.style.setProperty('--glass-mx',Math.round(x)+'px');
      card.style.setProperty('--glass-my',Math.round(y)+'px');
      card.style.setProperty('--lean-x',(1-2*y/r.height).toFixed(2)+'deg');
      card.style.setProperty('--lean-y',(2*x/r.width-1).toFixed(2)+'deg');
      if(card.matches('.sky')){
        card.style.setProperty('--px',Math.round(16*x/r.width-8)+'px');
        card.style.setProperty('--py',Math.round(12*y/r.height-6)+'px');
      }
    },{passive:true});
    addEventListener('popstate',()=>drawPage(true));
  }
  addEventListener('resize',()=>finishFilterSlide());
  reduce.addEventListener('change',()=>finishFilterSlide());
  let loading=false;

  async function load() {
    if(loading)return;
    loading=true;
    onPresence(null);
    state.connection = "connecting";
    try {
      const [pub, nodes] = await Promise.all([apiGet("/api/public"), apiGet("/api/nodes")]);
      state.settings = { sitename: pub.sitename || "SKIRK MONITOR", description: pub.description || "" };
      state.theme = pub.theme_settings || {};
      applyTheme();
      state.nodes = Array.isArray(nodes) ? nodes.filter(n => !n.hidden) : [];
      state.mode = "live";
      transport.start();
    } catch (err) {
      if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
        loading=false;
        setConn('error');
        if (!state.nodes.length) $('#view').innerHTML='<div class="empty-state">暂时无法获取监控数据，请点击顶部刷新重试。</div>';
        bootDone();
        return;
      }
      // Sample data for localhost previews only.
      state.mode = "demo";
      state.settings = { sitename: "SKIRK MONITOR", description: "演示模式 · 未连接 Komari 后端时的示例数据" };
      state.theme = { accent: "浅蓝", background_enabled: true, background_blur: 6, background_overlay: 40, show_sparkline: true };
      applyTheme();
      state.nodes = demoNodes();
      state.connection = "demo";
      for (let t = -30; t < 0; t++) { onSnapshot(demoSnapshot(t)); } // seed sparkline history
      onSnapshot(demoSnapshot(0));
      demoTimer = setInterval(() => { if (!document.hidden) { demoTick++; onSnapshot(demoSnapshot(demoTick)); } }, 2000);
    }
    loading=false;
    drawPage();
    bootDone();
  }

  function applyTheme() {
    const t = state.theme || {};
    document.body.dataset.accent = t.accent || "浅蓝";

    const blur = numeric(t.background_blur);
    const overlay = numeric(t.background_overlay);
    document.documentElement.style.setProperty("--bg-blur", (blur != null ? blur : 8) + "px");
    setWallpaper();
    if (overlay != null) document.documentElement.style.setProperty("--bg-overlay", (overlay / 100).toString());
    // name
    const bn = $("#brand-name"); if (bn) bn.textContent = (state.settings.sitename || "SKIRK MONITOR").toUpperCase();
    document.title = (state.settings.sitename || "SKIRK") + " · Komari Monitor";
  }

  function bootDone() { const b = $("#boot"); if (b) { b.classList.add("hidden"); setTimeout(() => b.remove(), 600); } }

  /* ---------------- init ---------------- */
  function init() {
    state.appearance=document.body.dataset.appearance;
    buildShell();
    bindGlobal();
    const pn = $("#brand-name"); if (pn) pn.textContent = "SKIRK MONITOR";
    load();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
