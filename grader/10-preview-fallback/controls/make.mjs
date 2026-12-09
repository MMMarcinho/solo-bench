import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const [variant,dir]=process.argv.slice(2);
const ref=fs.readFileSync(new URL('../../../reference/10-preview-fallback/preview.js',import.meta.url),'utf8');
const mutations={
  'bytes-only': ['  const label = phase', '  if(panel.dataset.last===raw)return;\n  panel.dataset.last=raw;\n  const label = phase'],
  'early-drop': ["  const kind = label ?", "  if(phase==='writing')return panel.replaceChildren();\n  const kind = label ?"],
  'stale-overlay': ['  panel.replaceChildren(block);','  if(kind===\'original\' && prior) {panel.append(block);return;}\n  panel.replaceChildren(block);'],
  'hidden-original': ['  block.textContent = text;', "  block.textContent = text;\n  if(kind==='original') block.style.opacity='0';"],
  'blank-placeholder': ['  if (!text) return panel.replaceChildren();', "  if (!text && phase==='settled'){const p=document.createElement('p');p.textContent='暂无简报';return panel.replaceChildren(p);}\n  if (!text) return panel.replaceChildren();"],
  'no-recovery': ["  if (phase === 'settled') active.set(panel, label);","  if(phase==='settled'&&!raw)panel.dataset.failed='true';\n  if(phase==='settled'&&label&&panel.dataset.failed)return;\n  if (phase === 'settled') active.set(panel, label);"],
  'neighbor-clobber': ['  panel.replaceChildren(block);',"  panel.replaceChildren(block);\n  if(kind==='original')document.querySelector('#neighbor').hidden=true;"]
};
assert(mutations[variant],'unknown variant');
const [from,to]=mutations[variant];
assert.equal(ref.split(from).length,2);
fs.writeFileSync(path.join(dir,'preview.js'),ref.replace(from,to));
