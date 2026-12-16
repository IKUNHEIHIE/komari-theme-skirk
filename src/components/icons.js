/* ---------------- icons ---------------- */
const S = (p, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
const ICON = {
  search: S('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  up: S('<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>'),
  down: S('<path d="M12 5v14"/><path d="M18 13l-6 6-6-6"/>'),
  clock: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  calendar: S('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'),
  chevron: S('<path d="M9 6l6 6-6 6"/>'),
  gear: S(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  ),
  sun: S(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  ),
  moon: S('<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8z"/>'),
  refresh: S('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>'),
  back: S('<path d="M15 18l-6-6 6-6"/>'),
  server: S(
    '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  ),
};
const ic = (n) => ICON[n] || '';

/* ---------------- topbar / shell ---------------- */
// Enhancement only. The native controls also work without the ES module.
const pane = '<skirk-lens aria-hidden="true" backdrop="#bg-wallpaper"></skirk-lens>';
const rail = '<skirk-lens aria-hidden="true" backdrop="#bg-wallpaper" rail></skirk-lens>';
function action(label, backdrop = '') {
  return `<skirk-lens aria-hidden="true" elastic ${backdrop ? 'backdrop="' + backdrop + '"' : ''}></skirk-lens><span class="action-label">${label}</span>`;
}

Object.assign(ICON, {
  list: S(
    '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  ),
  stats: S('<path d="M4 20V10M12 20V4M20 20v-7"/>', 'stroke-width="3"'),
  network: S('<path d="M2 12h5l3-8 4 16 3-8h5"/>'),
  cpu: S(
    '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  ),
  traffic: S('<path d="M7 4v16l-4-4m4 4 4-4M17 20V4l-4 4m4-4 4 4"/>'),
  pause: S('<path d="M8 5v14m8-14v14"/>', 'stroke-width="3"'),
  play: S('<path d="M7 4v16l12-8Z" fill="currentColor"/>'),
  cycle: S(
    '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none"/>',
  ),
  crystal: S(
    '<path d="m12 1 2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6Z" fill="currentColor" stroke="none"/><path d="m4 4 16 16M20 4 4 20" stroke-width="1.2"/>',
  ),
});

export { ic, pane, action, rail };
