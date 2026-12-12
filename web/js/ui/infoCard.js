import { el, fmtLen } from './dom.js';
import { anatomyOf, regionOf, REGIONS, VRCFT_DOCS_URL } from '../data/anatomy.js';
import { ARKIT_DOCS_URL, UE_TO_ARKIT, arkitDescription } from '../data/arkit.js';
import {
  MODULES, MODULE_EXPRESSIONS, NOT_RECOMMENDED, NOT_RECOMMENDED_TEXT, isEyeClosedShape, isGazeShape, modulesUsing, sourceText,
} from '../data/modules.js';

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
    NOT_RECOMMENDED.has(name)
      ? el('div', { class: 'small-text mods-avoid', text: NOT_RECOMMENDED_TEXT })
      : null,
    eyeClosed
      ? el('div', { class: 'muted small-text', text: 'Not a Unified Expression: VRCFT sets it to 1 − eye openness. Hover a module to see the native values it reads.' })
      : null,
  ]);
}

/** Reference info for a shape of an ARKit 52 rig: own description, anatomy merged from its parts. */
function arkitInfo(name, parts) {
  const subs = parts.map(anatomyOf);
  const uniq = (xs) => [...new Set(xs.filter((x) => x && x !== '—'))];
  const side = /(Left|Right)$/.exec(name)?.[1]?.toLowerCase() ?? null;
  return {
    known: true,
    region: regionOf(name),
    side,
    desc: arkitDescription(name),
    muscles: uniq(subs.flatMap((a) => a.muscles)),
    au: uniq(subs.map((a) => a.au)).join(' + ') || '—',
    tip: parts.length === 1 ? subs[0].tip : null,
  };
}

/** "Built from" block of an ARKit shape: its Unified Expressions parts, linked to the coverage table. */
function partsBlock(parts, onCoverage) {
  return el('div', { class: 'mods' }, [
    el('div', { class: 'mods-head' }, [el('span', { class: 'k', text: `Unified Expressions (${parts.length})` })]),
    el('div', { class: 'mod-chips' }, parts.map((p) => el('button', {
      class: 'mod-chip link-chip',
      text: p,
      title: `${p} · ${modulesUsing(p).length} / ${MODULES.length} VRCFT modules · show in the module coverage table`,
      onclick: () => onCoverage?.(p),
    }))),
    el('div', { class: 'muted small-text', text: 'This ARKit shape is the sum of these Unified Expressions shapes. Switch to Unified Expressions to sculpt them separately.' }),
  ]);
}

export function renderInfoCard(root, { rig, index, onFocus, onSolo, onSet, onCoverage }) {
  root.replaceChildren();
  if (!rig || index < 0) {
    root.append(el('div', { class: 'muted', text: 'Select a blendshape to see its reference.' }));
    return;
  }
  const name = rig.names[index];
  const isArkit = rig.shapeSet === 'arkit';
  const from = rig.sources[index] ?? [name];
  const a = isArkit ? arkitInfo(name, from) : anatomyOf(name);
  const st = rig.stats[index];
  const arkit = isArkit ? null : UE_TO_ARKIT[name];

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
    isArkit ? partsBlock(from, onCoverage) : modulesBlock(name, a.known, onCoverage),
    rig.isApprox(index) && el('div', { class: 'approx-note small-text' }, [
      el('b', { text: '≈ Approximate shape. ' }),
      isArkit
        ? `Built from transferred shapes (${from.filter((s) => rig.entry.approxShapes.includes(s)).join(', ')}). `
        : '',
      rig.entry.approxNote ?? 'It may contain errors and is not guaranteed to be anatomically correct.',
    ]),
    a.tip && el('div', { class: 'tip' }, [el('strong', { text: 'Sculpting tip  ' }), a.tip]),
    isArkit
      ? el('a', { class: 'doclink', href: ARKIT_DOCS_URL, target: '_blank', rel: 'noopener', text: 'Apple ARKit blend shape reference ↗' })
      : el('a', { class: 'doclink', href: VRCFT_DOCS_URL, target: '_blank', rel: 'noopener', text: 'VRCFT Unified Expressions reference ↗' }),
  ];
  root.append(...parts.filter(Boolean));
}
