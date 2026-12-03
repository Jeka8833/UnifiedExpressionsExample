import { el, fmt, fmtLen } from './dom.js';
import { anatomyOf, REGIONS, VRCFT_DOCS_URL } from '../data/anatomy.js';
import { UE_TO_ARKIT } from '../data/arkit.js';

const regionLabel = (id) => REGIONS.find((r) => r.id === id)?.label ?? id;

export function renderInfoCard(root, { rig, index, mapping, onFocus, onSolo, onSet }) {
  root.replaceChildren();
  if (!rig || index < 0) {
    root.append(el('div', { class: 'muted', text: 'Select a blendshape to see its reference.' }));
    return;
  }
  const name = rig.names[index];
  const a = anatomyOf(name);
  const st = rig.stats[index];
  const arkit = UE_TO_ARKIT[name];
  const users = rig.kind === 'tongue' && mapping ? mapping.usersOf(name) : [];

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

  root.append(
    head,
    a.desc
      ? el('p', { class: 'info-desc', text: a.desc })
      : el('p', { class: 'info-desc muted', text: 'Not a Unified Expressions base shape — no reference entry.' }),
    el('div', { class: 'kvs' }, [
      kv('Muscles', a.muscles.length ? a.muscles.join(', ') : '—'),
      kv('FACS', a.au),
      arkit && kv('ARKit source', arkit.join(', ')),
      users.length > 0 && kv('Used by', users.map((u) => `${u.param} ×${fmt(u.weight)}`).join(', ')),
      kv('Max |Δ|', fmtLen(st.maxDisp, rig.units)),
      kv('Vertices moved', `${st.count.toLocaleString()} / ${rig.vertexCount.toLocaleString()}`),
    ]),
    a.tip && el('div', { class: 'tip' }, [el('strong', { text: 'Sculpting tip  ' }), a.tip]),
    el('a', { class: 'doclink', href: VRCFT_DOCS_URL, target: '_blank', rel: 'noopener', text: 'VRCFT Unified Expressions reference ↗' }),
  );
}
