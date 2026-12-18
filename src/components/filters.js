import { state } from '../core/store.js';
import { ic, pane, rail } from './icons.js';
import { esc } from '../core/format.js';
import { $, $$, mobile, reduce } from '../core/ui.js';
import { updateGrid } from './grid.js';

/* ---------------- list view ---------------- */
function listMarkup() {
  const groups = [...new Set(state.nodes.map((n) => n.group).filter(Boolean))];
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
        ${groups.map((g) => `<button class="glass-segmented__option" data-group="${esc(g)}" role="radio" aria-checked="false">${esc(g)}</button>`).join('')}
      </div>
      <div class="seg glass-segmented" id="status-seg" role="radiogroup" aria-label="在线状态">${rail}
        <button class="glass-segmented__option active" data-status="all" role="radio" aria-checked="true">全部</button>
        <button class="glass-segmented__option" data-status="online" role="radio" aria-checked="false">在线</button>
        <button class="glass-segmented__option" data-status="offline" role="radio" aria-checked="false">离线</button>
      </div>
    </div>
    <div class="node-pager"><div class="node-track"><div class="nodes-grid" id="nodes-grid"></div></div></div>`;
}

let finishFilterSlide = () => {};
// Move both pages on one track. Only the visible part of the departing
// page is copied; the incoming grid keeps its live cards and controls.
function bindFilterPager() {
  const filters = { group: $('#group-seg'), status: $('#status-seg') };
  const options = { group: $$('button', filters.group), status: $$('button', filters.status) };
  // Each rail always controls its own filter. The grid follows the last one used.
  let swipeKey = 'status';
  const pager = $('.node-pager'),
    track = $('.node-track'),
    grid = $('#nodes-grid');
  const index = (key) => options[key].findIndex((b) => b.dataset[key] === state.filter[key]);
  const translate = (x) => 'translate3d(' + x + 'px,0,0)';
  let slide = null,
    drag = null;
  function select(key, i) {
    const buttons = options[key];
    state.filter[key] = buttons[i].dataset[key];
    buttons.forEach((b, k) => {
      b.classList.toggle('active', k === i);
      b.setAttribute('aria-checked', String(k === i));
    });
    updateGrid({ filterOnly: true, sliding: true });
  }
  function finish() {
    if (!slide) return;
    const { copy, move, key, from, cancel } = slide;
    slide = null;
    move?.cancel();
    if (cancel) select(key, from);
    copy.remove();
    track.style.transform = '';
    track.style.minHeight = '';
    grid.style.paddingTop = '';
    pager.classList.remove('moving');
    grid.dispatchEvent(new Event('grid-slide-end', { bubbles: true }));
    grid.dispatchEvent(new Event('dashboard-settled', { bubbles: true }));
  }
  function begin(key, to) {
    const from = index(key);
    const rect = grid.getBoundingClientRect();
    const previousScroll = scrollY;
    if (reduce.matches || rect.top >= innerHeight || !rect.width) {
      select(key, to);
      if (scrollY > previousScroll) window.scrollTo({ top: previousScroll, behavior: 'instant' });
      return;
    }
    const bottom = document.documentElement.scrollHeight - rect.bottom - previousScroll;
    const distance = Math.sign(to - from) * (rect.width + 32);
    const copy = document.createElement('div');
    copy.className = 'slide-copy';
    copy.inert = true;
    copy.style.transform = translate(-distance);
    for (const el of grid.children) {
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight + 45) break;
      if (r.bottom < -45) continue;
      const tile = el.cloneNode(true);
      Object.assign(tile.style, {
        position: 'absolute',
        left: r.left - rect.left + 'px',
        top: r.top - rect.top + 'px',
        width: r.width + 'px',
        height: r.height + 'px',
      });
      copy.append(tile);
    }
    slide = { key, from, distance, copy };
    pager.classList.add('moving');
    track.style.minHeight = rect.height + 'px';
    track.append(copy);
    select(key, to);
    // Browsers may restore an older deep scroll when the list grows again.
    if (scrollY > previousScroll) window.scrollTo({ top: previousScroll, behavior: 'instant' });
    // At a deep scroll position, align a shorter page to its final viewport.
    const height = grid.offsetHeight;
    const shift = innerHeight - rect.top - height - bottom;
    if (shift > 0 && height < rect.height)
      grid.style.paddingTop = Math.min(shift, rect.height - height) + 'px';
    grid.dispatchEvent(new Event('grid-slide-start', { bubbles: true }));
    track.style.transform = translate(distance);
  }
  function settle(dx, cancel = false) {
    if (!slide) return;
    const current = slide;
    const start = current.distance + dx,
      end = cancel ? current.distance : 0;
    current.cancel = cancel;
    const remaining = Math.min(1, Math.abs((end - start) / current.distance));
    const duration = mobile.matches ? 140 + 170 * remaining : 180 + 200 * remaining;
    current.move = track.animate([{ transform: translate(start) }, { transform: translate(end) }], {
      duration,
      easing: 'cubic-bezier(.22,.72,.22,1)',
      fill: 'forwards',
    });
    current.move.onfinish = () => {
      if (slide === current) finish();
    };
  }
  function activate(key, i) {
    swipeKey = key;
    if (i === index(key) && !slide?.cancel) return;
    // Only a reversal on the same rail can resume the current offset.
    const reverse = slide?.key === key && i === slide.from && !slide.cancel;
    const dx = reverse ? new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 : 0;
    finish();
    if (i === index(key)) return;
    begin(key, i);
    settle(dx);
  }
  function down(e) {
    if (e.pointerType !== 'touch' || !e.isPrimary || e.clientX < 18 || e.clientX > innerWidth - 18) return;
    const key = e.currentTarget === pager ? swipeKey : e.currentTarget.dataset.filter;
    drag = { key, id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, dx: 0 };
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    if (!drag.locked) {
      if (Math.max(Math.abs(x), Math.abs(y)) < 9) return;
      if (Math.abs(x) < Math.abs(y) * 1.3) {
        drag = null;
        return;
      }
      finish();
      drag.locked = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.sign = Math.sign(x);
      drag.to = index(drag.key) - drag.sign;
      if (!options[drag.key][drag.to]) return;
      if (!reduce.matches) begin(drag.key, drag.to);
    }
    drag.dx = drag.sign * Math.max(0, x * drag.sign);
    if (slide) track.style.transform = translate(slide.distance + drag.dx);
  }
  function release(e) {
    if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return;
    if (!drag || e.pointerId !== drag.id) return;
    const { key, dx, time, to, locked } = drag;
    drag = null;
    // A second touch may suppress the browser's synthetic click after a tap.
    // Commit a rail tap on release. A later click on the active option is a no-op.
    if (!locked) {
      if (e.type === 'pointerup' && e.currentTarget === filters[key]) {
        const i = options[key].indexOf(e.target.closest('button'));
        if (i >= 0) activate(key, i);
      }
      return;
    }
    if (!options[key][to]) return;
    const distance = Math.abs(dx);
    const commit =
      e.type === 'pointerup' &&
      (distance >= Math.min(110, pager.clientWidth * 0.22) ||
        (distance > 32 && distance / (e.timeStamp - time) > 0.45));
    if (commit) swipeKey = key;
    if (slide) settle(dx, !commit);
    else if (commit) begin(key, to);
  }
  for (const key of Object.keys(filters)) {
    filters[key].dataset.filter = key;
    options[key].forEach((button, i) => button.addEventListener('click', () => activate(key, i)));
  }
  for (const surface of [pager, ...Object.values(filters)]) {
    surface.addEventListener('pointerdown', down);
    surface.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      surface.addEventListener(type, release);
  }
  return () => {
    drag = null;
    finish();
  };
}

function bindListEvents() {
  const search = $('#search-input');
  search.value = state.filter.q;
  for (const key of ['group', 'status']) {
    const options = $$('#' + key + '-seg button');
    if (!options.some((b) => b.dataset[key] === state.filter[key])) state.filter[key] = 'all';
    for (const b of options) {
      const checked = b.dataset[key] === state.filter[key];
      b.classList.toggle('active', checked);
      b.setAttribute('aria-checked', String(checked));
    }
  }
  finishFilterSlide = bindFilterPager();
  search.addEventListener('input', (e) => {
    finishFilterSlide();
    state.filter.q = e.target.value.trim();
    updateGrid({ filterOnly: true });
  });
}

function bindSearchKey() {
  document.addEventListener('keydown', (e) => {
    const search = $('#search-input');
    if (e.key === '/' && state.route.name === 'list' && search && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
    }
  });
}

function disposeFilters() {
  finishFilterSlide();
  finishFilterSlide = () => {};
}

export { finishFilterSlide, disposeFilters, bindSearchKey, listMarkup, bindListEvents };
