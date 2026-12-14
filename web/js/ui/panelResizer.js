import { el } from './dom.js';

// Drag handle on the left edge of the blendshape panel. The shape names take the free width of
// the panel, so widening it shows long names in full. The width is kept in localStorage;
// double-click (or Home) restores the default. Desktop layout only: hidden by CSS below 901px.
const STORE_KEY = 'bsi.rightPanelWidth.v1';
const MIN_WIDTH = 280;
const MIN_VIEW = 320; // the 3D view keeps at least this much
const STEP = 16;

export function setupPanelResizer(layout, panel) {
  const handle = el('div', {
    class: 'panel-resizer',
    role: 'separator',
    tabindex: 0,
    'aria-orientation': 'vertical',
    'aria-label': 'Resize the blendshape panel',
    title: 'Drag to resize the panel · double-click to reset',
  });
  panel.prepend(handle);

  const desktop = matchMedia('(min-width: 901px)');
  let width = Number(localStorage.getItem(STORE_KEY)) || null;

  const maxWidth = () => {
    const left = layout.querySelector('.panel.left')?.offsetWidth ?? 0;
    return Math.max(MIN_WIDTH, layout.clientWidth - left - MIN_VIEW);
  };
  const apply = () => {
    const w = width && desktop.matches ? Math.round(Math.min(Math.max(width, MIN_WIDTH), maxWidth())) : null;
    if (w) layout.style.setProperty('--right-w', `${w}px`);
    else layout.style.removeProperty('--right-w');
    handle.setAttribute('aria-valuenow', String(Math.round(panel.getBoundingClientRect().width)));
    handle.setAttribute('aria-valuemin', String(MIN_WIDTH));
    handle.setAttribute('aria-valuemax', String(Math.round(maxWidth())));
  };
  const set = (w) => {
    width = Math.min(Math.max(w, MIN_WIDTH), maxWidth());
    apply();
  };
  const save = () => {
    if (width) localStorage.setItem(STORE_KEY, String(Math.round(width)));
    else localStorage.removeItem(STORE_KEY);
  };
  const reset = () => {
    width = null;
    apply();
    save();
  };

  let drag = null;
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, w: panel.getBoundingClientRect().width };
    document.body.classList.add('col-resizing');
  });
  handle.addEventListener('pointermove', (e) => {
    if (drag) set(drag.w + (drag.x - e.clientX)); // the handle is on the left edge: left = wider
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    document.body.classList.remove('col-resizing');
    save();
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  handle.addEventListener('dblclick', reset);
  handle.addEventListener('keydown', (e) => {
    const cur = panel.getBoundingClientRect().width;
    if (e.key === 'ArrowLeft') set(cur + STEP);
    else if (e.key === 'ArrowRight') set(cur - STEP);
    else if (e.key === 'Home') return reset(), e.preventDefault();
    else return;
    e.preventDefault();
    save();
  });

  window.addEventListener('resize', apply);
  desktop.addEventListener('change', apply);
  apply();
}
