const active = new WeakMap();
function toPreview(raw) {
  return raw.startsWith('brief:') && raw.slice(6).trim() ? raw.slice(6).trim() : null;
}
export function renderUpdate(panel, {phase, raw}) {
  const label = phase === 'settled' ? toPreview(raw) : active.get(panel);
  if (phase === 'settled') active.set(panel, label);
  const kind = label ? 'preview' : 'original';
  const text = label || (phase === 'settled' ? raw : '');
  const prior = panel.firstElementChild;
  if (prior?.dataset.kind === kind && prior.textContent === text) return;
  if (!text) return panel.replaceChildren();
  const block = document.createElement('div');
  block.dataset.kind = kind;
  block.textContent = text;
  panel.replaceChildren(block);
}
