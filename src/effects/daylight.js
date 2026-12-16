// Run before the splash screen. The old "appearance" value was written on
// every visit, even without a choice, so only explicit new preferences persist.
const skirkDaylight = (() => {
  const key = 'skirk-daylight-v1';
  const phases = [
    { id: 'dawn', start: 5, name: '晨曦', color: '#d8f7ff' },
    { id: 'day', start: 9, name: '白昼', color: '#EAF6FF' },
    { id: 'dusk', start: 17, name: '晚霞', color: '#ece2ff' },
    { id: 'night', start: 20, name: '星夜', color: '#0B1B2A' },
  ];
  function localPhase() {
    const hour = new Date().getHours();
    return phases.filter((p) => p.start <= hour).at(-1) || phases.at(-1);
  }
  const validate = (id) => (phases.some((p) => p.id === id) ? id : 'auto');
  let mode = 'auto',
    current,
    timer;
  try {
    mode = validate(localStorage.getItem(key));
  } catch {}
  function refresh() {
    clearTimeout(timer);
    const now = new Date();
    if (!document.hidden)
      timer = setTimeout(refresh, 60030 - now.getSeconds() * 1000 - now.getMilliseconds());
    const phase = phases.find((p) => p.id === mode) || localPhase();
    if (current === phase && document.body.dataset.cycle === mode) return;
    if (current && current !== phase) {
      document.body.classList.add('phase-shift');
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('phase-shift')));
    }
    current = phase;
    const appearance = phase.id === 'night' ? 'dark' : 'light';
    Object.assign(document.body.dataset, {
      cycle: mode,
      phase: phase.id,
      appearance,
      glassScheme: appearance,
    });
    document.querySelector('meta[name="theme-color"]').content = phase.color;
    document.dispatchEvent(new Event('skirk-appearance'));
  }
  function choose(id) {
    mode = validate(id);
    try {
      localStorage.setItem(key, mode);
    } catch {}
    refresh();
  }
  addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) {
      mode = validate(e.newValue);
      refresh();
    }
  });
  addEventListener('pageshow', refresh);
  addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  refresh();
  return {
    phases,
    localPhase,
    choose,
    get mode() {
      return mode;
    },
    get current() {
      return current;
    },
  };
})();
