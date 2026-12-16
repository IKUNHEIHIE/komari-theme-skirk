import { preview, $$, $, frameHandler, reduce } from './ui.js';
import { finishFilterSlide, disposeFilters, bindSearchKey } from '../components/filters.js';
import { stopGallery } from '../components/gallery.js';
import { state } from './store.js';
import { resetGrid } from '../components/grid.js';
import { renderDetail, updateDetail } from '../components/detail.js';
import { switchDashboard, mountDashboard, updateList, updateReport } from '../components/dashboard.js';
import { updateConn } from '../components/shell.js';

/* ---------------- routing ---------------- */
function parseRoute() {
  const m = preview ? null : location.pathname.match(/^\/instance\/([^/?#]+)/);
  const page = ['stats', 'network'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'list';
  const uuid = preview ? new URLSearchParams(location.search).get('instance') : m && decodeURIComponent(m[1]);
  return uuid ? { name: 'detail', uuid, from: page } : { name: page };
}
function drawPage(reuse = false) {
  finishFilterSlide();
  stopGallery();
  state.route = parseRoute();
  for (const b of $$('.orbit-nav button')) {
    const active = b.dataset.page === (state.route.from || state.route.name);
    b.setAttribute('aria-checked', String(active));
    b.classList.toggle('active', active);
  }
  if (state.route.name === 'detail') {
    disposeFilters();
    resetGrid();
    $('#view').removeAttribute('data-mode');
    renderDetail(state.route.uuid);
  } else if (reuse && $('#view > .dashboard')) switchDashboard();
  else mountDashboard();
  updateConn();
}
function navigate(page, uuid) {
  const path = preview
    ? location.pathname + (uuid ? '?instance=' + encodeURIComponent(uuid) : '')
    : uuid
      ? '/instance/' + encodeURIComponent(uuid)
      : '/';
  const url = path + (page === 'list' ? '' : '#' + page);
  const dashboard = !uuid && !!$('#view > .dashboard');
  if (location.pathname + location.search + location.hash === url && dashboard) return;
  if (location.pathname + location.search + location.hash !== url) history.pushState({}, '', url);
  drawPage(dashboard);
  if (!dashboard) window.scrollTo({ top: 0, behavior: 'instant' });
}
function render() {
  if (state.route.name === 'detail') updateDetail(state.route.uuid);
  else if (state.route.name === 'list') updateList();
  else updateReport();
  updateConn();
}
function bindGlobal() {
  bindSearchKey();
  document.addEventListener('click', (e) => {
    const page = e.target.closest('[data-page]');
    if (page && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      navigate(page.dataset.page);
      return;
    }
    const d = e.target.closest('[data-detail]');
    if (d) navigate(state.route.name, d.dataset.detail);
    if (e.target.closest('[data-back]')) navigate(state.route.from || 'list');
  });
  document.addEventListener(
    'pointermove',
    frameHandler((e) => {
      if (reduce.matches || e.pointerType === 'touch') return;
      const card = e.target.closest('.node-card,.sky');
      if (!card?.isConnected) return;
      const r = card.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      card.style.setProperty('--glass-mx', Math.round(x) + 'px');
      card.style.setProperty('--glass-my', Math.round(y) + 'px');
      card.style.setProperty('--lean-x', (1 - (2 * y) / r.height).toFixed(2) + 'deg');
      card.style.setProperty('--lean-y', ((2 * x) / r.width - 1).toFixed(2) + 'deg');
      if (card.matches('.sky')) {
        card.style.setProperty('--px', Math.round((16 * x) / r.width - 8) + 'px');
        card.style.setProperty('--py', Math.round((12 * y) / r.height - 6) + 'px');
      }
    }),
    { passive: true },
  );
  addEventListener('popstate', () => drawPage(true));
}
addEventListener('resize', () => finishFilterSlide());
reduce.addEventListener('change', () => finishFilterSlide());

export { render, drawPage, bindGlobal };
