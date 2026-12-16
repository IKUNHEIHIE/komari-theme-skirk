import { state } from '../core/store.js';
import { $, ASSET, $$, clamp } from '../core/ui.js';
import { ic } from './icons.js';

const small = matchMedia('(max-width: 760px)');
small.addEventListener('change', setWallpaper);
function setWallpaper() {
  const dark = state.appearance === 'dark';
  const wp = $('#bg-wallpaper');
  const name = dark
    ? small.matches
      ? 'night-mobile.webp'
      : 'skirk-varhan-1920.webp'
    : small.matches
      ? 'day-mobile.webp'
      : 'day.webp';
  wp.dataset.ratio = dark ? (small.matches ? 1280 / 606 : 1920 / 909) : 2560 / 1440;
  wp.style.backgroundImage = state.theme.background_enabled === false ? 'none' : `url("${ASSET + name}")`;
}

function setupAppearance() {
  const btn = $('#appearance-btn');
  const panel = document.createElement('section');
  panel.id = 'phase-picker';
  panel.hidden = true;
  panel.setAttribute('aria-label', '昼夜外观');
  const hour = (n) => String(n).padStart(2, '0') + ':00';
  const phases = skirkDaylight.phases;
  panel.innerHTML = `<button data-mode="auto">${ic('clock')}<span>跟随当地时间</span><small></small></button>
    <div>${phases
      .map(
        (
          phase,
          i,
        ) => `<button data-mode="${phase.id}" title="${hour(phase.start)} – ${hour(phases[(i + 1) % 4].start)}">
      <i aria-hidden="true"></i>${phase.name}</button>`,
      )
      .join('')}</div>`;
  document.body.append(panel);
  const options = $$('button', panel);
  function sync() {
    const { mode, current } = skirkDaylight;
    state.appearance = document.body.dataset.appearance;
    setWallpaper();
    btn.title = '昼夜外观 · ' + (mode === 'auto' ? '自动 · ' : '') + current.name;
    btn.setAttribute('aria-label', btn.title);
    $('.action-label', btn).innerHTML = ic(
      mode === 'auto' ? 'cycle' : current.id === 'night' ? 'moon' : 'sun',
    );
    for (const option of options) option.setAttribute('aria-pressed', String(option.dataset.mode === mode));
    $('small', panel).textContent = skirkDaylight.localPhase().name;
  }
  function place() {
    if (panel.hidden) return;
    const r = btn.getBoundingClientRect();
    panel.style.left =
      clamp(
        r.right - panel.offsetWidth + 12,
        8,
        document.documentElement.clientWidth - panel.offsetWidth - 8,
      ) + 'px';
    panel.style.top =
      clamp($('.orbit').getBoundingClientRect().bottom + 9, 8, innerHeight - panel.offsetHeight - 8) + 'px';
  }
  function toggle(open, restore = false) {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      $('small', panel).textContent = skirkDaylight.localPhase().name;
      place();
      $('[aria-pressed=true]', panel).focus({ preventScroll: true });
    } else if (restore) btn.focus({ preventScroll: true });
  }
  btn.onclick = () => toggle(panel.hidden);
  panel.onclick = (e) => {
    const option = e.target.closest('button');
    if (!option) return;
    skirkDaylight.choose(option.dataset.mode);
    toggle(false, true);
  };
  function outside(e) {
    if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) toggle(false);
  }
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
  document.addEventListener('keydown', (e) => {
    if (!panel.hidden && e.key === 'Escape') toggle(false, true);
  });
  addEventListener('resize', place);
  addEventListener('scroll', place, { passive: true });
  document.addEventListener('skirk-appearance', sync);
  sync();
}

export { setWallpaper, setupAppearance };
