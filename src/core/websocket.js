/* ---------------- WebSocket transport ---------------- */
class Transport {
  constructor(onStatus, onData) {
    this.onStatus = onStatus;
    this.onData = onData;
    this.ws = null;
    this.stopped = true;
    this.paused = false;
    this.attempt = 0;
    this.timer = null;
    this.poll = null;
    this.watch = null;
    this.last = 0;
    this.openAt = 0;
  }
  start() {
    this.stop();
    this.paused = false;
    this.stopped = false;
    if (document.hidden) this.suspend();
    else this.connect();
  }
  connect() {
    if (this.stopped || this.paused) return;
    this.onStatus(this.attempt ? 'reconnecting' : 'connecting');
    this.last = 0;
    this.openAt = Date.now();
    let ws;
    try {
      ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/clients');
    } catch {
      return this.retry();
    }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws || this.stopped) return;
      this.request();
      this.poll = setInterval(() => {
        if (!this.paused) this.request();
      }, 2000);
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws || this.stopped) return;
      let s;
      try {
        s = normalizeSnapshot(JSON.parse(e.data));
      } catch {
        this.onStatus('error');
        ws.close();
        return;
      }
      this.last = Date.now();
      this.attempt = 0;
      this.onStatus(this.paused ? 'paused' : 'live');
      this.onData(s);
    };
    ws.onclose = () => {
      if (this.ws !== ws || this.stopped) return;
      this.ws = null;
      clearInterval(this.poll);
      clearInterval(this.watch);
      this.retry();
    };
    ws.onerror = () => {
      if (this.ws === ws && !this.stopped) this.onStatus('reconnecting');
    };
    this.watch = setInterval(() => {
      if (!this.paused && Date.now() - (this.last || this.openAt) > 15000) {
        this.onStatus('stale');
        try {
          ws.close();
        } catch {}
      }
    }, 3000);
  }
  // Do not keep a stale socket, retry timer or polling interval in a background tab.
  suspend() {
    if (this.stopped || this.paused) return;
    this.stop();
    this.paused = true;
    this.onStatus('paused');
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.start();
  }
  request() {
    if (!this.paused && this.ws && this.ws.readyState === 1) this.ws.send('get');
  }
  retry() {
    if (this.stopped || this.paused) return;
    this.onStatus('reconnecting');
    const d = Math.min(30000, 1000 * 2 ** Math.min(this.attempt++, 5));
    this.timer = setTimeout(() => this.connect(), d);
  }
  stop() {
    this.paused = false;
    this.stopped = true;
    clearTimeout(this.timer);
    clearInterval(this.poll);
    clearInterval(this.watch);
    const w = this.ws;
    this.ws = null;
    if (w) {
      try {
        w.close();
      } catch {}
    }
  }
}

function normalizeSnapshot(payload) {
  if (!payload || payload.status === 'error') throw new Error('bad');
  const body = payload.data && Array.isArray(payload.data.online) ? payload.data : payload;
  if (!Array.isArray(body.online) || !body.data || typeof body.data !== 'object' || Array.isArray(body.data))
    throw new Error('bad struct');
  const online = new Set(body.online.filter((x) => typeof x === 'string'));
  const reports = Object.create(null);
  for (const [uuid, r] of Object.entries(body.data)) if (r && typeof r === 'object') reports[uuid] = r;
  return { online, reports };
}

export { Transport };
