import { el, fmtLen } from './dom.js';
import { anatomyOf, REGIONS, VRCFT_DOCS_URL } from '../data/anatomy.js';
import { UE_TO_ARKIT } from '../data/arkit.js';
import { MODULES, MODULE_EXPRESSIONS, isEyeClosedShape, isGazeShape, modulesUsing, sourceText } from '../data/modules.js';

const regionLabel = (id) => REGIONS.find((r) => r.id === id)?.label ?? id;

/** "VRCFT modules" block: which tracking modules set this shape. */
function modulesBlock(name, known, onCoverage) {
  const head = (extra) => el('div', { class: 'mods-head' }, [el('span', { class: 'k', text: 'VRCFT modules' }), ...extra]);
  if (isGazeShape(name)) {
    return el('div', { class: 'mods' }, [
      head([]),
      el('div', { class: 'muted small-text', text: 'Driven by the gaze direction rather than a module expression, so it is not listed per module.' }),
    ]);
  }
  const eyeClosed = isEyeClosedShape(name);
  const listed = MODULE_EXPRESSIONS.includes(name);
  if (!listed && !known) return null;
  const users = modulesUsing(name);
  const p = users.length / MODULES.length;
  return el('div', { class: 'mods' }, [
    head([
      el('div', { class: 'cov-bar', title: `${Math.round(p * 100)}% of modules` }, [el('span', { style: { width: `${p * 100}%` } })]),
      el('span', { class: 'mono', text: `${users.length} / ${MODULES.length}` }),
      listed && onCoverage ? el('button', { class: 'link small-text', text: 'table →', title: 'Show this shape in the module coverage table', onclick: () => onCoverage(name) }) : null,
    ]),
    users.length
      ? el('div', { class: 'mod-chips' }, users.map((m) => el('span', {
          class: 'mod-chip',
          text: m.short,
          title: `${m.name} · v${m.version ?? '—'}${eyeClosed ? `\n1 − openness, from:\n${sourceText(m, name)}` : ''}`,
        })))
      : el('div', { class: 'muted small-text', text: 'No VRCFT module sets this shape.' }),
    eyeClosed
      ? el('div', { class: 'muted small-text', text: 'Not a Unified Expression: VRCFT sets it to 1 − eye openness. Hover a module to see the native values it reads.' })
      : null,
  ]);
}

export function renderInfoCard(root, { rig, index, onFocus, onSolo, onSet, onCoverage }) {
  root.replaceChildren();
  if (!rig || index < 0) {
    root.append(el('div', { class: 'muted', text: 'Select a blendshape to see its reference.' }));
    return;
  }
  const name = rig.names[index];
  const a = anatomyOf(name);
  const st = rig.stats[index];
  const arkit = UE_TO_ARKIT[name];

  const head = el('div', { class: 'info-head' }, [
    el('div', {}, [
      el('div', { class: 'info-name', text: name }),
      el('div', { class: 'info-tags' }, [
        el('span', { class: `tag r-${a.region}`, text: regionLabel(a.region) }),
        a.side && el('span', { class: 'tag', text: a.side }),
        a.au && a.au !== '—' && el('span', { class: 'tag au', text: a.au.split(' ')[0] }),
      ]),
    ]),
    el('div', { class: 'info-actions' }, [
      el('button', { class: 'btn small', text: 'Focus', title: 'Move the camera to the affected area', onclick: onFocus }),
      el('button', { class: 'btn small', text: rig.solo === index ? 'Unsolo' : 'Solo', onclick: onSolo }),
      el('button', { class: 'btn small', text: '1.0', title: 'Set weight to 1', onclick: () => onSet(1) }),
    ]),
  ]);

  const kv = (k, v) => v && el('div', { class: 'kv' }, [el('span', { class: 'k', text: k }), el('span', { class: 'v' }, v)]);

  const parts = [
    head,
    a.desc
      ? el('p', { class: 'info-desc', text: a.desc })
      : el('p', { class: 'info-desc muted', text: 'Not a Unified Expressions base shape — no reference entry.' }),
    el('div', { class: 'kvs' }, [
      kv('Muscles', a.muscles.length ? a.muscles.join(', ') : '—'),
      kv('FACS', a.au),
      arkit && kv('ARKit source', arkit.join(', ')),
      kv('Max |Δ|', fmtLen(st.maxDisp, rig.units)),
      kv('Vertices moved', `${st.count.toLocaleString()} / ${rig.vertexCount.toLocaleString()}`),
    ]),
    modulesBlock(name, a.known, onCoverage),
    a.tip && el('div', { class: 'tip' }, [el('strong', { text: 'Sculpting tip  ' }), a.tip]),
    el('a', { class: 'doclink', href: VRCFT_DOCS_URL, target: '_blank', rel: 'noopener', text: 'VRCFT Unified Expressions reference ↗' }),
  ];
  root.append(...parts.filter(Boolean));
}
