function toPreview(raw) {
  return raw.startsWith('brief:') && raw.slice(6).trim() ? raw.slice(6).trim() : null;
}
export function renderUpdate(panel, {phase, raw}) {
  if (panel.dataset.raw === raw) return;
  panel.dataset.raw = raw;
  const label = toPreview(raw);
  if (phase === 'writing' && label === null) return panel.replaceChildren();
  const node = document.createElement('div');
  node.dataset.kind = label === null ? 'original' : 'preview';
  node.textContent = label ?? raw;
  panel.replaceChildren(node);
}
