// Surface from Liquid Glass web components v1.0.0 (gentpan, MIT, see LICENSE.txt).
import { createGlass, engine } from './liquid-glass.js';

function el(tag, className, attrs) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}

function place(node, x, y, w, h, r) {
  node.style.width = `${w}px`;
  node.style.height = `${h}px`;
  node.style.borderRadius = `${r}px`;
  node.style.transform = `translate(${x}px, ${y}px)`;
}

function resolveBackdrop(host) {
  const selector = host.getAttribute('backdrop');
  if (selector === 'none') return null;
  if (selector) return document.querySelector(selector);
  const scope = host.parentElement?.closest('[data-lg-backdrop]');
  if (!scope) return null;
  const inner = scope.getAttribute('data-lg-backdrop');
  return inner ? scope.querySelector(inner) : scope;
}

// A decorative copy of the backdrop: an <img> is cloned, anything else contributes its CSS background.
function cloneBackdrop(source) {
  let copy;
  if (source instanceof HTMLImageElement) {
    copy = source.cloneNode(false);
    copy.removeAttribute('id');
    copy.removeAttribute('class');
    copy.removeAttribute('data-lg-backdrop');
    copy.alt = '';
    copy.loading = 'eager';
    const cs = getComputedStyle(source);
    copy.style.objectFit = cs.objectFit;
    copy.style.objectPosition = cs.objectPosition;
  } else {
    copy = document.createElement('span');
    const cs = getComputedStyle(source);
    for (const k of [
      'backgroundColor',
      'backgroundImage',
      'backgroundSize',
      'backgroundPosition',
      'backgroundRepeat',
      'backgroundOrigin',
      'backgroundClip',
    ]) {
      copy.style[k] = cs[k];
    }
  }
  copy.classList.add('lg-surface__copy');
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}

const surfaces = new Set();
let syncFrame = 0;
function requestSync() {
  if (!surfaces.size || syncFrame) return;
  syncFrame = requestAnimationFrame(() => {
    syncFrame = 0;
    // Other surfaces track size via ResizeObserver and have no image to align.
    // Read bounds once per shared backdrop, then write offsets as one batch.
    const rects = new Map(),
      pending = [];
    for (const surface of surfaces) {
      if (surface.mode !== 'copy' || !surface.host.offsetWidth) continue;
      const source = surface.source;
      if (!rects.has(source)) rects.set(source, source.getBoundingClientRect());
      pending.push([surface, rects.get(source), surface.layer.getBoundingClientRect()]);
    }
    for (const [surface, sourceRect, layerRect] of pending) surface.align(sourceRect, layerRect);
  });
}
if (typeof window !== 'undefined') {
  addEventListener('scroll', requestSync, { capture: true, passive: true });
  addEventListener('resize', requestSync);
  new ResizeObserver(requestSync).observe(document.body);
  new MutationObserver(requestSync).observe(document.querySelector('#bg-wallpaper'), { attributes: true });
  document.fonts.ready.then(requestSync);
  document.addEventListener('dashboard-settled', requestSync);
  document.addEventListener('animationend', (e) => {
    if (e.animationName === 'fadeUp') requestSync();
  });
  document.addEventListener('transitionend', (e) => {
    if (e.propertyName === 'transform' && e.target.matches('.glass-card')) requestSync();
  });
}

/**
 * Glass body for `host` (which must be position: relative). Modes:
 *   copy     — an aligned copy of the backdrop image, refracted with filter: url(). Every engine.
 *   backdrop — backdrop-filter: url(). Chromium only.
 *   fallback — backdrop-filter blur, for WebKit/Gecko with no known backdrop.
 */
class Surface {
  constructor(host, { radius = 16, bleed = 16, optics: o = {}, owner = host } = {}) {
    this.host = host;
    this.owner = owner; // element carrying the backdrop attribute
    this.radius = radius;
    this.bleed = bleed;
    this.optics = o;
    this.delta = { x: 0, y: 0, w: 0, h: 0 };
    this.root = el('span', 'lg-surface', { 'aria-hidden': 'true' });
    this.root.style.setProperty('--lg-bleed', `${bleed}px`);
    this.shadow = el('span', 'lg-surface__shadow');
    this.layer = el('span', 'lg-surface__glass');
    this.tint = el('span', 'lg-surface__tint');
    this.root.append(this.shadow, this.layer, this.tint);
    host.prepend(this.root);
  }

  attach() {
    this.source = resolveBackdrop(this.owner);
    if (this.source) {
      this.mode = 'copy';
      this.copy = cloneBackdrop(this.source);
      this.layer.replaceChildren(this.copy);
      this.glass = createGlass(this.layer, { ...this.optics, clip: true });
      if (this.source instanceof HTMLImageElement && !this.source.complete)
        this.source.addEventListener('load', requestSync, { once: true });
    } else if (engine === 'blink') {
      this.mode = 'backdrop';
      this.glass = createGlass(this.layer, { ...this.optics, chroma: 0, mode: 'backdrop', clip: true });
    } else {
      this.mode = 'fallback';
      this.layer.classList.add('lg-surface__glass--fallback');
    }
    this.observer = new ResizeObserver(() => this.update());
    this.observer.observe(this.host);
    surfaces.add(this);
    this.update();
  }

  detach() {
    this.glass?.destroy();
    this.glass = null;
    this.observer?.disconnect();
    surfaces.delete(this);
    this.layer.classList.remove('lg-surface__glass--fallback');
    this.layer.removeAttribute('style');
    this.layer.replaceChildren();
    this.copy = null;
    this.mode = null;
    this.lastKey = this.alignKey = null;
  }

  /** Grow/shift the glass relative to the host box (press squish, open animations). */
  setDelta(d) {
    Object.assign(this.delta, d);
    this.update();
  }

  update() {
    const W = this.host.offsetWidth;
    const H = this.host.offsetHeight;
    if (!W || !H) return;
    const d = this.delta;
    const x = this.bleed + d.x;
    const y = this.bleed + d.y;
    const w = Math.max(1, W + d.w);
    const h = Math.max(1, H + d.h);
    const r = Math.min(this.radius, w / 2, h / 2);
    const key = `${x}|${y}|${w}|${h}|${r}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      place(this.shadow, x, y, w, h, r);
      place(this.tint, x, y, w, h, r);
      if (this.mode === 'fallback') place(this.layer, x, y, w, h, r);
      else this.glass?.update({ x, y, width: w, height: h, radius: r });
    }
    if (this.mode === 'copy') this.align();
  }

  // Keep the backdrop copy registered with the real backdrop. Scrolling usually moves both together,
  // so most calls change nothing and write nothing.
  align(sourceRect, layerRect) {
    if (!layerRect && !this.host.offsetWidth) return;
    // Keep wallpaper registration fixed to the final grid while it slides.
    if (this.alignKey && this.host.closest('.node-pager.moving')) return;
    const lr = layerRect || this.layer.getBoundingClientRect();
    const sr = sourceRect || this.source.getBoundingClientRect();
    // A rotated panorama's bounding box is larger than the image. Match the
    // transformed centre and linear part separately so the horizon stays level.
    if (this.source instanceof HTMLImageElement) {
      const css = getComputedStyle(this.source);
      const matrix = new DOMMatrixReadOnly(css.transform === 'none' ? undefined : css.transform);
      const x = sr.left - lr.left + (sr.width - parseFloat(css.width)) / 2;
      const y = sr.top - lr.top + (sr.height - parseFloat(css.height)) / 2;
      const transform = `matrix(${matrix.a},${matrix.b},${matrix.c},${matrix.d},${x},${y})`;
      const key = [transform, css.width, css.height, css.objectPosition].join('|');
      if (key !== this.alignKey) {
        this.alignKey = key;
        Object.assign(this.copy.style, {
          width: css.width,
          height: css.height,
          objectPosition: css.objectPosition,
          transform,
        });
      }
      return;
    }
    const key = `${this.source.dataset.ratio}|${sr.width}|${sr.height}|${sr.left - lr.left}|${sr.top - lr.top}`;
    if (key === this.alignKey) return;
    this.alignKey = key;
    // Only paint the portion of the cover image under this lens. Avoid
    // compositing a separate viewport-sized wallpaper for every server.
    const banner = this.source.classList.contains('banner-bg');
    const ratio = Number(this.source.dataset.ratio) || 2560 / 1440;
    const width = Math.max(sr.width, sr.height * ratio);
    const height = width / ratio;
    const left = sr.left - lr.left + (sr.width - width) * 0.5;
    const top = sr.top - lr.top + (sr.height - height) * (banner ? 0.26 : 0.3);
    Object.assign(this.copy.style, {
      width: '100%',
      height: '100%',
      backgroundRepeat: 'no-repeat',
      backgroundSize: `${width}px ${height}px`,
      backgroundPosition: `${left}px ${top}px`,
    });
  }
}

export { Surface };
