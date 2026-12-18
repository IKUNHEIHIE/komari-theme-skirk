import { mobile, reduce } from '../core/ui.js';

const paper = document.querySelector('#bg-wallpaper');
const visible = new Set();
const sizes = new ResizeObserver(() => schedule());
const nearby = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && target.isConnected && target.hasAttribute('ready') && mobile.matches) {
      visible.add(target);
    } else if (!target.closest('.node-pager.moving')) clear(target);
  }
  schedule();
}, { rootMargin: '96px 0px' });

let worker, wallpaper, timer, pending;
let revision = 0;
function clear(lens) {
  visible.delete(lens);
  lens.querySelector('.mobile-reflection')?.remove();
}
function stop() {
  clearTimeout(timer);
  if (worker) {
    worker.onmessage = worker.onerror = null;
    worker.terminate();
  }
  worker = pending = null;
  for (const lens of visible) lens.querySelector('.mobile-reflection')?.remove();
}

export function watchReflection(lens, enabled) {
  if (lens.getAttribute('backdrop') !== '#bg-wallpaper') return;
  if (enabled) {
    nearby.observe(lens);
    sizes.observe(lens);
  } else {
    nearby.unobserve(lens);
    sizes.unobserve(lens);
    clear(lens);
  }
}

// Grid slots, not node identities, determine which part of the paper is reflected.
// Retain the outgoing texture for the full gesture, even when the node is filtered out.
function reuseSlots({ target: grid }) {
  if (!worker) return;
  const copy = grid.nextElementSibling;
  const outgoing = copy?.querySelectorAll('.mobile-reflection');
  if (!outgoing?.length) return;
  const slots = [];
  for (const card of grid.children) {
    const r = card.getBoundingClientRect();
    if (r.top > innerHeight + 45) break;
    if (r.bottom >= -45) slots.push(card);
  }
  slots.forEach((card, i) => {
    const lens = card.querySelector('skirk-lens[backdrop]');
    if (!lens?.hasAttribute('ready') || lens.querySelector('.mobile-reflection')) return;
    const source = outgoing[Math.min(i, outgoing.length - 1)];
    visible.add(lens);
    lens.prepend(source.cloneNode());
  });
}

function schedule() {
  if (!worker) return;
  revision++;
  clearTimeout(timer);
  timer = setTimeout(paint, 95);
}
function paint() {
  if (!worker || pending || !visible.size || document.hidden || document.querySelector('.node-pager.moving')) return;
  const bg = paper.getBoundingClientRect();
  const scale = Math.min(0.8, 960 / Math.max(bg.width, bg.height));
  const targets = [];
  const lenses = [];
  for (const lens of visible) {
    if (lens.closest('[inert]')) continue;
    const r = lens.getBoundingClientRect();
    if (r.bottom < -100 || r.top > innerHeight + 100) {
      clear(lens);
      continue;
    }
    const width = Math.round(r.width), height = Math.round(r.height);
    if (!width || !height || height > bg.height * 2) continue;
    const x = Math.round(r.left - bg.left), y = Math.round(r.top - bg.top);
    const key = [x, y, width, height, bg.width, bg.height].join('/');
    if (lens.querySelector('.mobile-reflection')?.dataset.box === key) continue;
    const parent = lens.parentElement;
    const radius = parseFloat(getComputedStyle(parent).borderTopLeftRadius) || 0;
    const kind = parent.matches('.node-card') ? 'node' : parent.matches('.glass-card') ? 'panel' : 'control';
    targets.push({ lens, key });
    lenses.push({ x, y, width, height, radius, kind });
  }
  if (!lenses.length) return;
  pending = { targets, revision };
  worker.postMessage({ width: bg.width, height: bg.height, scale, lenses });
}
function receive({ data }) {
  if (!data) return stop();
  const batch = pending;
  pending = null;
  if (batch.revision !== revision || document.querySelector('.node-pager.moving')) {
    schedule();
    return;
  }
  batch.targets.forEach(({ lens, key }, i) => {
    if (!visible.has(lens)) return;
    const image = lens.querySelector('.mobile-reflection') || new Image();
    image.className = 'mobile-reflection';
    image.alt = '';
    image.dataset.box = key;
    image.src = data[i];
    if (!image.parentNode) {
      lens.prepend(image);
      if (!reduce.matches) image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    }
  });
}

export function installReflections(solid) {
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) return;
  async function reset() {
    const src = mobile.matches && !solid.matches && paper.style.backgroundImage.match(/^url\("(.+)"\)$/)?.[1];
    if (src === wallpaper) return;
    wallpaper = src;
    stop();
    if (!src) return;
    try {
      const image = new Image();
      image.src = src;
      await image.decode();
      const bitmap = await createImageBitmap(image);
      if (src !== wallpaper || worker) return bitmap.close();
      worker = new Worker(new URL('glass-worker.js', import.meta.url));
      worker.onmessage = receive;
      worker.onerror = stop;
      worker.postMessage({ image: bitmap }, [bitmap]);
      schedule();
    } catch {
      // Keep the CSS glass if background decoding or workers are unavailable.
      if (src === wallpaper) stop();
    }
  }
  mobile.addEventListener('change', reset);
  solid.addEventListener('change', reset);
  new MutationObserver(reset).observe(paper, { attributes: true, attributeFilter: ['style'] });
  for (const event of ['scroll', 'resize', 'pageshow']) addEventListener(event, schedule, { passive: true });
  document.addEventListener('grid-slide-start', reuseSlots);
  for (const event of ['dashboard-settled', 'visibilitychange', 'grid-slide-start'])
    document.addEventListener(event, schedule);
  reset();
}
