// Export helpers: pose JSON, screenshots, source GLBs.

export function downloadBlob(filename, data, mime = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadJSON(filename, obj) {
  downloadBlob(filename, JSON.stringify(obj, null, 2) + '\n', 'application/json');
}

const round = (v) => Math.round(v * 1e5) / 1e5;

export function poseJSON(rig) {
  const weights = {};
  const manual = {};
  rig.names.forEach((n, i) => {
    weights[n] = round(rig.effective(i));
    if (rig.manual[i] !== 0) manual[n] = round(rig.manual[i]);
  });
  const out = {
    format: 'blendshape-pose',
    version: 1,
    model: { id: rig.id, name: rig.entry.name, file: rig.entry.file?.split('?')[0] ?? null, kind: rig.kind },
    shapeSet: rig.shapeSet === 'arkit' ? 'arkit52' : 'unified',
    exportedAt: new Date().toISOString(),
    solo: rig.solo >= 0 ? rig.names[rig.solo] : null,
    weights,
    manual,
  };
  return out;
}
