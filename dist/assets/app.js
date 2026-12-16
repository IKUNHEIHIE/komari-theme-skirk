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
  function flag(n) { return n && n.region ? esc(n.region) : "🌐"; }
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
  const ASSET = assetBase();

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

  function setConn(s) { state.connection = s; updateConn(); }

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
    state.online = snap.online;
    state.reports = snap.reports;
    state.lastUpdate = Date.now();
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

  function buildShell() {
    const app = $("#app");
    app.innerHTML = `
      <header class="topbar glass-toolbar" role="banner">${pane}
        <nav class="glass-toolbar__content" aria-label="站点导航">
          <div class="brand">
            <img class="brand-logo" src="${ASSET}logo.svg" alt="SKIRK" />
            <div class="brand-text">
              <span class="brand-name" id="brand-name">SKIRK MONITOR</span>
              <span class="brand-sub" id="brand-sub">二次元 · Anime Monitor</span>
            </div>
          </div>
          <div class="topbar-right glass-toolbar__actions">
            <span class="conn" id="conn" data-state="connecting"><i class="dot"></i><span id="conn-text">正在连接</span></span>
            <button class="icon-btn glass-toolbar__btn" id="appearance-btn" title="切换明暗模式" aria-label="切换明暗模式">${action(ic(state.appearance === "dark" ? "sun" : "moon"))}</button>
            <button class="icon-btn glass-toolbar__btn" id="refresh-btn" title="立即刷新" aria-label="立即刷新">${action(ic("refresh"))}</button>
            <a class="icon-btn glass-toolbar__btn" href="/admin" title="后台管理" aria-label="后台管理">${action(ic("gear"))}</a>
          </div>
        </nav>
      </header>
      <main id="view"></main>
      <footer class="footer">
        <span class="foot-brand">SKIRK <span class="sp">/</span> MONITOR</span>
        <span>Powered by <a href="https://github.com/komari-monitor/komari" target="_blank" rel="noopener noreferrer">Komari Monitor</a> · Theme <a href="#" onclick="return false">Skirk</a> v4.2.0</span>
      </footer>`;
    $("#refresh-btn").addEventListener("click", () => { if (state.mode === "demo") { demoTick++; onSnapshot(demoSnapshot(demoTick)); } else if (transport.ws && transport.ws.readyState === 1) transport.request(); else load(); });
    $("#appearance-btn").addEventListener("click", toggleAppearance);
    generateDecor();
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
    $("#conn-text").textContent = CONN_MAP[state.connection] || state.connection;
  }

  function getAppearance() {
    let a = "light";
    try { a = localStorage.getItem("appearance") || "light"; } catch (e) { a = "light"; }
    if (a === "system") a = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    return a === "dark" ? "dark" : "light";
  }
  function applyAppearance(a) {
    state.appearance = a === "dark" ? "dark" : "light";
    document.body.dataset.appearance = state.appearance;
    document.body.dataset.glassScheme = state.appearance === "dark" ? "dark" : "light";
    try { localStorage.setItem("appearance", state.appearance); } catch (e) { /* ignore */ }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.appearance === "dark" ? "#0B1B2A" : "#EAF6FF");
    const btn = $("#appearance-btn");
    if (btn) btn.querySelector(".action-label").innerHTML = ic(state.appearance === "dark" ? "sun" : "moon");
  }
  function toggleAppearance() { applyAppearance(state.appearance === "dark" ? "light" : "dark"); }

  /* ---------------- list view ---------------- */
  function renderList() {
    const groups = [...new Set(state.nodes.map(n => n.group).filter(Boolean))];
    const body = `
      <section class="banner">
        <div class="banner-bg" aria-hidden="true"></div>
        <div class="banner-overlay" aria-hidden="true"></div>
        <div class="banner-inner">
          <div class="banner-main">
            <div class="banner-eyebrow">— SKIRK · ABYSS MONITOR</div>
            <h1 class="banner-title">深渊之下，<em>万物有讯。</em></h1>
            <p class="banner-sub">让每一次心跳，都被看见。</p>
            <div class="banner-meta">
              <span class="meta-live"><span class="meta-bars"><i></i><i></i><i></i><i></i></span><strong id="banner-online">—</strong> 台服务器在线 · 连接正在回响</span>
              <span class="meta-sep">|</span>
              <span id="banner-date">—</span>
              <span class="meta-sep">|</span>
              <span>SKIRK THEME / 4.2.0</span>
            </div>
          </div>
          <div class="banner-side">
            <img class="banner-chibi" id="banner-chibi" src="${ASSET}chibi-1.png" alt="丝柯克" />
            <button class="banner-action glass-btn glass-btn--sm" id="banner-action" type="button" data-glass-scheme="dark">${action(ic("refresh") + "换个伙伴", ".banner-bg")}</button>
          </div>
          <span class="banner-tag">ABYSS / 01</span>
        </div>
      </section>
      <div class="stat-grid stat-grid-banner">
        <div class="stat glass-card">${pane}<div class="stat-label">在线节点</div><div class="stat-value" id="stat-online">—<small id="stat-total"></small></div><div class="stat-sub">在线 / 全部</div></div>
        <div class="stat glass-card">${pane}<div class="stat-label">平均 CPU</div><div class="stat-value" id="stat-cpu">—</div><div class="stat-sub">在线节点均值</div></div>
        <div class="stat glass-card">${pane}<div class="stat-label">实时网络速率</div><div class="stat-split"><span>↓ 下行 <strong id="stat-down">—</strong></span><span>↑ 上行 <strong id="stat-up">—</strong></span></div></div>
        <div class="stat glass-card">${pane}<div class="stat-label">累计流量</div><div class="stat-split"><span>↑ 上行 <strong id="stat-traffic-up">—</strong></span><span>↓ 下行 <strong id="stat-traffic-down">—</strong></span></div></div>
      </div>
      <div class="section-head">
        <div>
          <h2 class="section-title">节点<span>总览</span></h2>
          <div class="section-desc">实时指标每 2 秒刷新 · 按组筛选与搜索</div>
        </div>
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
          <button class="glass-segmented__option active" data-status="all" role="radio" aria-checked="true">状态</button>
          <button class="glass-segmented__option" data-status="online" role="radio" aria-checked="false">在线</button>
          <button class="glass-segmented__option" data-status="offline" role="radio" aria-checked="false">离线</button>
        </div>
      </div>
      <div class="nodes-grid" id="nodes-grid"></div>`;
    $("#view").innerHTML = body;
    bindListEvents();
    updateList();
  }

  let chibiIndex = 0;
  function cycleChibi() {
    chibiIndex = (chibiIndex + 1) % 3;
    const img = $("#banner-chibi");
    if (img) img.src = ASSET + "chibi-" + (chibiIndex + 1) + ".png";
  }

  function bindListEvents() {
    const ba = $("#banner-action");
    if (ba) ba.addEventListener("click", cycleChibi);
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
    search.addEventListener("input", e => { state.filter.q = e.target.value.trim(); updateGrid(); });
    $("#group-seg").addEventListener("click", e => {
      const b = e.target.closest("button[data-group]"); if (!b) return;
      state.filter.group = b.dataset.group;
      $$("#group-seg button").forEach(x => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-checked", on ? "true" : "false"); });
      updateGrid();
    });
    $("#status-seg").addEventListener("click", e => {
      const b = e.target.closest("button[data-status]"); if (!b) return;
      state.filter.status = b.dataset.status;
      $$("#status-seg button").forEach(x => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-checked", on ? "true" : "false"); });
      updateGrid();
    });
  }

  function bindSearchKey() {
    document.addEventListener("keydown", e => {
      const search = $("#search-input");
      if (e.key === "/" && search && document.activeElement !== search) { e.preventDefault(); search.focus(); }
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

  function updateStats() {
    const online = state.nodes.filter(n => statusOf(n.uuid) === "online");
    const set = (id, html) => { const el = $("#" + id); if (el) el.innerHTML = html; };
    set("stat-online", `${online.length}<small>/${state.nodes.length}</small>`);
    set("banner-online", String(online.length));
    const bd = $("#banner-date");
    if (bd) bd.textContent = new Date().toLocaleDateString("zh-CN");
    const cpus = online.map(n => numeric(state.reports[n.uuid]?.cpu?.usage)).filter(v => v !== null);
    set("stat-cpu", cpus.length ? pct(cpus.reduce((a, b) => a + b, 0) / cpus.length) : "—");
    let down = 0, up = 0, totalUp = 0, totalDown = 0, hasNet = false;
    for (const n of online) {
      const r = state.reports[n.uuid];
      if (!r?.network) continue;
      hasNet = true;
      down += numeric(r.network.down) || 0;
      up += numeric(r.network.up) || 0;
      totalUp += numeric(r.network.totalUp) || 0;
      totalDown += numeric(r.network.totalDown) || 0;
    }
    set("stat-down", hasNet ? bytes(down, true) : "—");
    set("stat-up", hasNet ? bytes(up, true) : "—");
    set("stat-traffic-up", hasNet ? bytes(totalUp) : "—");
    set("stat-traffic-down", hasNet ? bytes(totalDown) : "—");
  }

  function updateGrid() {
    const grid = $("#nodes-grid"); if (!grid) return;
    const list = filteredNodes();
    if (!state.nodes.length) { grid.innerHTML = `<div class="empty-state"><h3>暂无节点</h3><p>通过 Komari 后台或 Agent 添加节点后即可在此展示。</p></div>`; return; }
    if (!list.length) { grid.innerHTML = `<div class="empty-state"><h3>没有匹配的节点</h3><p>试试更换分组或清空搜索。</p></div>`; return; }
    const existing = Array.from(grid.querySelectorAll(":scope > .node-card"));
    const sameOrder = existing.length === list.length && existing.every((c, i) => c.dataset.node === list[i].uuid);
    if (sameOrder) {
      // Keep the original card DOM nodes so hover/transform/glow are not reset every refresh.
      existing.forEach((card, i) => {
        const tpl = document.createElement("template");
        tpl.innerHTML = nodeCard(list[i]).trim();
        const fresh = tpl.content.firstElementChild;
        card.className = fresh.className;
        // Keep both the optical surfaces and keyboard focus across live updates.
        for (const selector of [".status", ".nc-metrics", ".nc-net", ".nc-foot-info"]) {
          card.querySelector(selector).replaceWith(fresh.querySelector(selector));
        }
        card.querySelector(".spark")?.remove();
        const spark = fresh.querySelector(".spark");
        if (spark) card.querySelector(".nc-foot").before(spark);
      });
      animateBars(grid);
    } else {
      grid.innerHTML = list.map(nodeCard).join("");
      animateBars(grid);
    }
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
      <div class="metric-top"><span class="metric-name">${label}</span><span class="metric-val"><span class="pct">${v === null ? "—" : v.toFixed(1) + "%"}</span>${sub ? ` · ${sub}` : ""}</span></div>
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
    const cpuSub = r?.load ? `${(numeric(r.load.load1) ?? 0).toFixed(2)}` : "";
    const memSub = r ? `${bytes(r.ram?.used)} / ${bytes(capacity(r.ram?.total, n.mem_total))}` : bytes(n.mem_total);
    const diskSub = r ? `${bytes(r.disk?.used)} / ${bytes(capacity(r.disk?.total, n.disk_total))}` : bytes(n.disk_total);
    const spark = (state.theme.show_sparkline !== false && st === "online") ? sparkline(state.samples.get(n.uuid) || []) : "";
    return `<article class="node-card glass-card glass-sheen ${st}" data-node="${esc(n.uuid)}">${pane}
      <div class="nc-head">
${osLogo(n)}
        <div class="nc-title-wrap">
          <button class="nc-title" data-detail="${esc(n.uuid)}" title="${esc(n.name)}">${esc(n.name)}</button>
          <div class="nc-sub">${flag(n)} ${esc([n.os, n.virtualization].filter(Boolean).join(" · ") || "系统信息待上报")}</div>
        </div>
        <span class="status ${st}"><i class="dot"></i>${statusTxt}</span>
      </div>
      <div class="nc-meta">
        <span class="chip">${esc(n.cpu_cores || "—")} vCPU</span>
        <span class="chip">${esc(n.arch || "—")}</span>
        ${n.group ? `<span class="chip">${esc(n.group)}</span>` : ""}
      </div>
      <div class="nc-metrics">
        ${barRow("CPU", cpu, cpuSub, prev.cpu)}
        ${barRow("内存", ram, memSub, prev.ram)}
        ${barRow("磁盘", disk, diskSub, prev.disk)}
      </div>
      <div class="nc-net">
        <div class="nc-net-block">
          <span class="nc-net-label">流量</span>
          <span class="rate up">${ic("up")}<strong>${bytes(r?.network?.totalUp)}</strong></span>
          <span class="rate down">${ic("down")}<strong>${bytes(r?.network?.totalDown)}</strong></span>
        </div>
        <div class="nc-net-block nc-net-block--right">
          <span class="nc-net-label">网速</span>
          <span class="rate down">${ic("down")}<strong>${bytes(r?.network?.down, true)}</strong></span>
          <span class="rate up">${ic("up")}<strong>${bytes(r?.network?.up, true)}</strong></span>
        </div>
      </div>
      ${spark}
      <div class="nc-foot">
        <div class="nc-foot-info">
          <span class="uptime">${ic("clock")}${st === "online" ? uptime(r?.uptime) : "—"}</span>
          <span class="remain ${rem.state}" title="${esc(rem.title)}">${ic("calendar")}${esc(rem.text)}</span>
        </div>
        <button class="btn-detail glass-btn glass-btn--plain" data-detail="${esc(n.uuid)}">${action("详细监控" + ic("chevron"))}</button>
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
        <button class="back-btn glass-btn glass-btn--plain glass-btn--sm" data-back>${action(ic("back") + "返回总览", "#bg-wallpaper")}</button>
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
    const used = usedTraffic(n, r);
    const price = numeric(n.price);
    const cycle = numeric(n.billing_cycle) || 30;
    const monthly = price ? (price * 30 / Math.max(1, cycle)) : 0;
    const cards = [
      ["节点价格", price ? `${n.currency || "$"}${price}` : "免费", false],
      ["月均支出", price ? `${n.currency || "$"}${monthly.toFixed(2)} / 月` : "免费", false],
      ["剩余时间", exp.text, exp.urgent],
      ["剩余价值", price ? `${n.currency || "$"}${(price * (exp.urgent ? 0.1 : 0.6)).toFixed(2)}` : "¥0.00", false],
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
  function parseRoute() {
    const m = location.pathname.match(/\/instance\/([^/?#]+)/);
    return m ? { name: "detail", uuid: decodeURIComponent(m[1]) } : { name: "list", uuid: null };
  }
  function navigate(uuid) {
    if (uuid) { history.pushState({ uuid }, "", "/instance/" + encodeURIComponent(uuid)); state.route = { name: "detail", uuid }; renderDetail(uuid); }
    else { history.pushState({}, "", "/"); state.route = { name: "list", uuid: null }; renderList(); }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- render dispatcher ---------------- */
  function render() {
    if (state.route.name === "detail") updateDetail(state.route.uuid);
    else updateList();
    updateConn();
  }

  /* ---------------- events ---------------- */
  function bindGlobal() {
    bindSearchKey();
    document.addEventListener("click", e => {
      const d = e.target.closest("[data-detail]");
      if (d) { navigate(d.dataset.detail); return; }
      if (e.target.closest("[data-back]")) { navigate(null); return; }
    });
    document.addEventListener("pointermove", e => {
      const card = e.target && e.target.closest ? e.target.closest(".node-card") : null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--glass-mx", (e.clientX - r.left).toFixed(0) + "px");
      card.style.setProperty("--glass-my", (e.clientY - r.top).toFixed(0) + "px");
    }, { passive: true });
    window.addEventListener("popstate", () => { state.route = parseRoute(); if (state.route.name === "detail") renderDetail(state.route.uuid); else renderList(); });
  }

  /* ---------------- load ---------------- */
  async function load() {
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
      // Demo fallback (no Komari backend / local preview)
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
    state.route = parseRoute();
    if (state.route.name === "detail") renderDetail(state.route.uuid); else renderList();
    updateConn();
    bootDone();
  }

  function applyTheme() {
    const t = state.theme || {};
    document.body.dataset.accent = t.accent || "浅蓝";
    const enabled = t.background_enabled !== false;
    const blur = numeric(t.background_blur);
    const overlay = numeric(t.background_overlay);
    document.documentElement.style.setProperty("--bg-blur", (blur != null ? blur : 8) + "px");
    const wp = $("#bg-wallpaper");
    if (wp) wp.style.backgroundImage = enabled ? `url('${ASSET}bg.jpg')` : "none";
    if (overlay != null) document.documentElement.style.setProperty("--bg-overlay", (overlay / 100).toString());
    // name
    const bn = $("#brand-name"); if (bn) bn.textContent = (state.settings.sitename || "SKIRK MONITOR").toUpperCase();
    document.title = (state.settings.sitename || "SKIRK") + " · Komari Monitor";
  }

  function bootDone() { const b = $("#boot"); if (b) { b.classList.add("hidden"); setTimeout(() => b.remove(), 600); } }

  /* ---------------- init ---------------- */
  function init() {
    applyAppearance(getAppearance());
    buildShell();
    bindGlobal();
    const pn = $("#brand-name"); if (pn) pn.textContent = "SKIRK MONITOR";
    load();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
