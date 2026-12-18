import { state, statusOf } from '../core/store.js';
import { $, setText, $$, reduce } from '../core/ui.js';
import { patchCard, createCard, cardNode } from './server-card.js';

function filteredNodes() {
  const q = state.filter.q.toLowerCase();
  return state.nodes.filter((n) => {
    if (state.filter.group !== 'all' && n.group !== state.filter.group) return false;
    const st = statusOf(n.uuid);
    if (state.filter.status !== 'all' && st !== state.filter.status) return false;
    if (q) {
      const hay = [n.name, n.group, n.region, n.os, n.cpu_name, n.tags].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// Filtered cards retain their bindings, but no observers or detached glass surfaces.
// Weak keys allow a new set of node records to release the old cards.
const cachedCards = new WeakMap();
function updateGrid({ filterOnly = false, sliding = false } = {}) {
  const grid = $('#nodes-grid');
  if (!grid) return;
  const list = filteredNodes();
  setText(
    $('#shown-count'),
    list.length === state.nodes.length ? list.length : list.length + ' / ' + state.nodes.length,
  );

  // Every filter preserves state.nodes order. Remove only excluded cards, then
  // insert missing ones in the gaps so retained lenses never disconnect.
  const wanted = new Set(list.map((n) => n.uuid));
  let changed = false;
  for (const card of $$('.node-card', grid)) {
    if (!wanted.has(card.dataset.node)) {
      visibility.unobserve(card);
      visibleCards.delete(card);
      cachedCards.set(cardNode(card), card);
      card.remove();
      changed = true;
    }
  }
  const empty = $('.empty-state', grid);
  if (!list.length) {
    if (!empty)
      grid.innerHTML = state.nodes.length
        ? '<div class="empty-state"><h3>没有匹配的节点</h3><p>试试更换分组或清空搜索。</p></div>'
        : '<div class="empty-state"><h3>暂无节点</h3><p>通过 Komari 后台或 Agent 添加节点后即可在此展示。</p></div>';
    return;
  }
  empty?.remove();
  let next = grid.firstElementChild;
  for (const node of list) {
    if (next?.dataset.node === node.uuid) {
      const card = next;
      next = next.nextElementSibling;
      if (!card.classList.contains(statusOf(node.uuid)) || (!filterOnly && visibleCards.has(card)))
        patchCard(card, node);
      continue;
    }
    let card = cachedCards.get(node);
    if (card) {
      cachedCards.delete(node);
      patchCard(card, node);
    } else card = createCard(node);
    grid.insertBefore(card, next);
    visibility.observe(card);
    if (filterOnly && !sliding && !reduce.matches)
      card.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'ease-out' });
    changed = true;
  }
  if (changed && !sliding) grid.dispatchEvent(new Event('dashboard-settled', { bubbles: true }));
}

// Keep all samples in the store. Paint a card with the latest snapshot as
// it approaches the viewport, including after a filter or navigation change.
const visibleCards = new Set();
const visibility = new IntersectionObserver(
  (entries) => {
    for (const { target: card, isIntersecting } of entries) {
      if (!isIntersecting || !card.isConnected) {
        visibleCards.delete(card);
        continue;
      }
      visibleCards.add(card);
      if (state.route.name === 'list' && !document.hidden) patchCard(card, cardNode(card));
    }
  },
  // A horizontal slide travels one viewport plus a gap. Keep rows observed
  // across that distance, without extending the vertical rendering budget.
  { rootMargin: '220px 115%' },
);
function resetGrid() {
  visibility.disconnect();
  visibleCards.clear();
}

export { resetGrid, updateGrid };
