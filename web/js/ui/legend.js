import { el, fmtLen } from './dom.js';
import { NEUTRAL_GRAY } from '../materials.js';

// JS twins of the shader colormaps, so the legend matches the surface exactly.
function turbo(x) {
  x = Math.min(1, Math.max(0, x));
  const v4 = [1, x, x * x, x * x * x];
  const v2 = [v4[2] * v4[2], v4[3] * v4[2]];
  const d4 = (k) => k[0] * v4[0] + k[1] * v4[1] + k[2] * v4[2] + k[3] * v4[3];
  const d2 = (k) => k[0] * v2[0] + k[1] * v2[1];
  return [
    d4([0.13572138, 4.6153926, -42.66032258, 132.13108234]) + d2([-152.94239396, 59.28637943]),
    d4([0.09140261, 2.19418839, 4.84296658, -14.18503333]) + d2([4.27729857, 2.82956604]),
    d4([0.1066733, 12.64194608, -60.58204836, 110.36276771]) + d2([-89.90310912, 27.34824973]),
  ];
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const css = (c) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))).join(',')})`;
const gradient = (fn, n = 24) =>
  `linear-gradient(90deg, ${Array.from({ length: n + 1 }, (_, i) => `${css(fn(i / n))} ${((i / n) * 100).toFixed(1)}%`).join(', ')})`;

const heatColor = (t) => mix(NEUTRAL_GRAY, turbo(t), smoothstep(0, 0.04, t));
const diverging = (s) => (s < 0 ? mix(NEUTRAL_GRAY, [0.16, 0.42, 0.98], -s) : mix(NEUTRAL_GRAY, [0.98, 0.3, 0.2], s));

const AXIS_INFO = {
  x: { label: 'X', neg: 'right', pos: 'left' },
  y: { label: 'Y', neg: 'down', pos: 'up' },
  z: { label: 'Z', neg: 'back', pos: 'front' },
};

export function renderLegend(root, { mode, axis, range, units }) {
  root.replaceChildren();
  if (mode !== 'heat' && mode !== 'direction') {
    root.hidden = true;
    return;
  }
  root.hidden = false;
  const r = fmtLen(range, units);
  const half = fmtLen(range / 2, units);

  if (mode === 'heat') {
    root.append(
      el('div', { class: 'legend-title', text: 'Displacement |Δ| from neutral' }),
      el('div', { class: 'legend-bar', style: { background: gradient((t) => heatColor(t)) } }),
      el('div', { class: 'legend-ticks' }, [el('span', { text: '0' }), el('span', { text: half }), el('span', { text: `≥ ${r}` })]),
    );
    return;
  }

  if (axis === 'all') {
    root.append(el('div', { class: 'legend-title', text: 'Direction: RGB = XYZ (grey = no motion)' }));
    ['x', 'y', 'z'].forEach((a, k) => {
      const info = AXIS_INFO[a];
      const fn = (t) => { const c = [0.5, 0.5, 0.5]; c[k] = t; return c; };
      root.append(
        el('div', { class: 'legend-row' }, [
          el('span', { class: 'legend-axis', text: info.label }),
          el('div', { class: 'legend-bar small', style: { background: gradient(fn, 8) } }),
        ]),
        el('div', { class: 'legend-ticks indent' }, [
          el('span', { text: `−${r} ${info.neg}` }),
          el('span', { text: `+${r} ${info.pos}` }),
        ]),
      );
    });
    return;
  }

  const info = AXIS_INFO[axis];
  root.append(
    el('div', { class: 'legend-title', text: `Signed displacement along ${info.label}` }),
    el('div', { class: 'legend-bar', style: { background: gradient((t) => diverging(t * 2 - 1)) } }),
    el('div', { class: 'legend-ticks' }, [
      el('span', { text: `−${r} (${info.neg})` }),
      el('span', { text: '0' }),
      el('span', { text: `+${r} (${info.pos})` }),
    ]),
  );
}
