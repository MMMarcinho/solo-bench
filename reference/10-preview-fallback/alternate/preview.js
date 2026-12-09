const rows = new WeakMap();
export function renderUpdate(panel, {phase, raw}) {
  if (!rows.has(panel)) {
    rows.set(panel, ['preview', 'original'].map(kind => {
      const node = document.createElement('div');
      node.dataset.kind = kind;
      node.hidden = true;
      panel.append(node);
      return node;
    }));
  }
  const [preview, original] = rows.get(panel);
  if (phase === 'writing') {
    original.hidden = true;
    return;
  }
  const label = raw.startsWith('brief:') ? raw.slice(6).trim() : '';
  preview.textContent = label;
  preview.hidden = !label;
  original.textContent = label ? '' : raw;
  original.hidden = !!label || !raw;
}
