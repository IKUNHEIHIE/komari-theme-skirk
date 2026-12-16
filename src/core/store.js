import { numeric, percent, capacity } from './format.js';

/* ---------------- state ---------------- */
const state = {
  appearance: 'light',
  settings: { sitename: 'SKIRK MONITOR', description: '' },
  theme: {},
  nodes: [],
  online: new Set(),
  reports: {},
  samples: new Map(),

  connection: 'connecting',
  mode: 'live',
  route: { name: 'list', uuid: null },
  filter: { q: '', group: 'all', status: 'all' },
  lastUpdate: 0,
};

/* ---------------- helpers for a node ---------------- */
function statusOf(uuid) {
  if (!state.lastUpdate) return 'unknown';
  return state.online.has(uuid) ? 'online' : 'offline';
}

function nodeStats(n) {
  const st = statusOf(n.uuid);
  const r = st === 'online' ? state.reports[n.uuid] : null;
  const cpu = r ? numeric(r.cpu && r.cpu.usage) : null;
  const ram = r ? percent(numeric(r.ram && r.ram.used), capacity(r.ram && r.ram.total, n.mem_total)) : null;
  const disk = r
    ? percent(numeric(r.disk && r.disk.used), capacity(r.disk && r.disk.total, n.disk_total))
    : null;
  return { st, r, cpu, ram, disk };
}

// One point per received snapshot. Missing measurements stay missing.
const historyPoints = [];
const average = (values) => {
  const measured = values.filter(Number.isFinite);
  return measured.length ? measured.reduce((a, b) => a + b, 0) / measured.length : null;
};
function measure() {
  const rows = state.nodes.filter((n) => state.online.has(n.uuid)).map(nodeStats);
  const values = (k) => rows.map((s) => numeric(s.r?.network?.[k])).filter((n) => n !== null && n >= 0);
  const sum = (k) => {
    const v = values(k);
    return v.length ? v.reduce((a, b) => a + b, 0) : null;
  };
  return {
    time: state.lastUpdate,
    count: rows.length,
    cpu: average(rows.map((s) => s.cpu)),
    ram: average(rows.map((s) => s.ram)),
    disk: average(rows.map((s) => s.disk)),
    up: sum('up'),
    down: sum('down'),
    out: sum('totalUp'),
    incoming: sum('totalDown'),
  };
}

export { state, historyPoints, measure, nodeStats, statusOf };
