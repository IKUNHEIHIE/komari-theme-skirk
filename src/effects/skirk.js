import { installReflections, watchReflection } from './mobile-glass.js';
import { Surface } from './surface.js';
import { elasticButton } from './actions.js';
import { createSpring, reducedMotion } from './liquid-glass.js';

import { frameHandler, mobile } from '../core/ui.js';
const economical =
  navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4 || navigator.connection?.saveData;
const profile = {
  mapScale: economical ? 1 : 0,
  bezel: 0.65,
  curvature: 4,
  blur: 0,
  chroma: 0,
  specular: 1,
  specularWidth: 2,
};
const solid = matchMedia(
  '(prefers-reduced-transparency: reduce), (forced-colors: active), (prefers-contrast: more)',
);

// A sliding lens over the existing radios. Measure both axes so groups can wrap.
function setupRail(host) {
  const rail = host.parentElement;
  const options = [...rail.querySelectorAll('button')];
  const events = new AbortController();
  const on = (el, name, handler) => el.addEventListener(name, handler, { signal: events.signal });
  const marker = document.createElement('span');
  marker.className = 'rail-lens';
  host.append(marker);
  let surface;
  function syncContrast() {
    if (solid.matches || mobile.matches) {
      surface?.detach();
      surface?.root.remove();
      surface = null;
    } else if (!surface) {
      surface = new Surface(marker, { radius: Infinity, bleed: 8, optics: { ...profile, refraction: 14 } });
      surface.attach();
    }
  }
  on(solid, 'change', syncContrast);
  on(mobile, 'change', syncContrast);
  syncContrast();
  let preview = null,
    fraction = 0,
    speed = 0;
  const draw = () => {
    const stretch = Math.min(0.26, Math.abs(speed) * 0.00045);
    marker.style.transform = `translate(${x.value}px,${y.value}px) scale(${1 + stretch},${1 - stretch * 0.25})`;
  };
  const spring = { stiffness: 410, damping: 24 };
  const x = createSpring(
    0,
    (_, velocity) => {
      speed = velocity;
      draw();
    },
    spring,
  );
  const y = createSpring(0, draw, spring);
  function follow(immediate = false) {
    const selected = options.find((b) => b.getAttribute('aria-checked') === 'true') || options[0];
    for (const button of options) {
      const index = button === selected ? 0 : -1;
      if (button.tabIndex !== index) button.tabIndex = index;
    }
    const button = preview || selected;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = button;
    marker.style.width = offsetWidth + 'px';
    marker.style.height = offsetHeight + 'px';
    if (mobile.matches) {
      x.stop();
      y.stop();
      marker.style.transform = `translate3d(${offsetLeft}px,${offsetTop}px,0)`;
      return;
    }
    x.set(offsetLeft + fraction * offsetWidth, { immediate });
    y.set(offsetTop, { immediate });
  }
  function reset() {
    preview = null;
    fraction = 0;
    follow();
  }
  for (const [i, button] of options.entries()) {
    const move = (e) => {
      if (mobile.matches || e.pointerType === 'touch' || reducedMotion.matches) return;
      const rect = button.getBoundingClientRect();
      preview = button;
      fraction = ((e.clientX - rect.left) / rect.width - 0.5) * 0.24;
      follow();
    };
    on(button, 'pointerenter', move);
    const moveFrame = frameHandler(move);
    on(button, 'pointermove', moveFrame);
    on(button, 'pointerleave', moveFrame.cancel);
    events.signal.addEventListener('abort', moveFrame.cancel, { once: true });
    on(button, 'keydown', (e) => {
      const index = {
        ArrowLeft: i - 1,
        ArrowUp: i - 1,
        ArrowRight: i + 1,
        ArrowDown: i + 1,
        Home: 0,
        End: options.length - 1,
      }[e.key];
      if (index === undefined) return;
      e.preventDefault();
      const next = options[(index + options.length) % options.length];
      next.focus();
      next.click();
    });
  }
  on(mobile, 'change', () => follow(true));
  on(rail, 'pointerleave', reset);
  on(rail, 'pointercancel', reset);
  const checked = new MutationObserver(reset);
  checked.observe(rail, { subtree: true, attributeFilter: ['aria-checked'] });
  const resize = new ResizeObserver(() => follow(true));
  for (const el of [rail, ...options]) resize.observe(el);
  follow(true);
  return () => {
    events.abort();
    checked.disconnect();
    resize.disconnect();
    x.stop();
    y.stop();
    surface?.detach();
    marker.remove();
  };
}

// Avoid allocating a wallpaper copy and a filter for every offscreen server.
const visibility = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!target.isConnected || target.closest('.node-pager.moving')) continue;
      target.visible = isIntersecting;
      target.sync();
    }
  },
  { rootMargin: '180px 0px' },
);

class SkirkLens extends HTMLElement {
  connectedCallback() {
    // A slide copy already contains rendered surfaces. Never attach a second lens.
    if (this.closest('.slide-copy')) return;
    if (this.hasAttribute('rail')) this.stopRail = setupRail(this);
    this.configure();
  }
  configure() {
    if (mobile.matches) {
      visibility.unobserve(this);
      this.visible = false;
      this.sync();
    } else {
      watchReflection(this, false);
      this.removeAttribute('ready');
      visibility.observe(this);
    }
  }
  sync() {
    if (mobile.matches || !this.visible || solid.matches) {
      if (this.release) this.parentElement?.style.removeProperty('--label-offset');
      this.release?.();
      this.release = null;
      this.surface?.detach();
      this.surface?.root.remove();
      this.surface = null;
      const lightweight = mobile.matches && this.isConnected && !solid.matches;
      this.toggleAttribute('ready', lightweight);
      watchReflection(this, lightweight);
      return;
    }
    if (this.surface) return;
    const elastic = this.hasAttribute('elastic');
    const radius = parseFloat(getComputedStyle(this.parentElement).borderTopLeftRadius);
    const panel = this.parentElement.matches('.glass-card');
    const refraction = this.closest('.banner-action') ? 60 : 28;
    const optics = panel
      ? { ...profile, refraction: 32, blur: 2, bezel: 0.25, mapScale: economical ? 0.75 : 1 }
      : { ...profile, refraction };
    if (this.parentElement.matches('.node-card')) {
      // Keep the extra bend near the rim, away from the live readings.
      Object.assign(optics, { refraction: 49, bezel: 0.16, specularWidth: 3.5, blur: 1.6 });
    }
    this.surface = new Surface(this, {
      radius: elastic ? Infinity : radius,
      bleed: elastic ? 14 : 8,
      optics,
    });
    this.surface.attach();
    if (elastic) this.release = elasticButton(this.parentElement, this.surface);
    this.setAttribute('ready', '');
  }
  disconnectedCallback() {
    visibility.unobserve(this);
    this.stopRail?.();
    this.visible = false;
    this.sync();
  }
}
function configureGlass() {
  document.documentElement.toggleAttribute('data-light-glass', mobile.matches);
  document.querySelectorAll('skirk-lens').forEach((lens) => lens.configure());
}
customElements.define('skirk-lens', SkirkLens);
configureGlass();
installReflections(solid);
mobile.addEventListener('change', configureGlass);
// Public theme settings can arrive after the header has been painted.
const wallpaper = document.querySelector('#bg-wallpaper');
new MutationObserver(() => {
  if (mobile.matches) return;
  const image = getComputedStyle(wallpaper).backgroundImage;
  for (const lens of document.querySelectorAll('skirk-lens[backdrop="#bg-wallpaper"]')) {
    if (lens.surface?.copy) lens.surface.copy.style.backgroundImage = image;
  }
}).observe(wallpaper, { attributes: true, attributeFilter: ['style'] });
solid.addEventListener('change', () =>
  document.querySelectorAll('skirk-lens').forEach((lens) => lens.sync()),
);

// The track briefly moves outside the viewport. Keep the existing lenses alive,
// prime the new visible ones and resume normal observation at rest.
function syncGridLenses({ target, type }) {
  if (mobile.matches) return;
  const cards = [...target.children].map((card) => [card, card.getBoundingClientRect()]);
  for (const [card, r] of cards) {
    const visible = r.bottom >= -180 && r.top <= innerHeight + 180;
    for (const lens of card.querySelectorAll('skirk-lens')) {
      if (type === 'grid-slide-end') {
        visibility.unobserve(lens);
        visibility.observe(lens);
      }
      if (visible) {
        lens.visible = true;
        lens.sync();
      }
    }
  }
}
document.addEventListener('grid-slide-start', syncGridLenses);
document.addEventListener('grid-slide-end', syncGridLenses);
