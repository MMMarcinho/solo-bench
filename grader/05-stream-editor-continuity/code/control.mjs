// Run synthetic calibration controls outside the candidate tree.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const id='05-stream-editor-continuity';
const out=fs.mkdtempSync(path.join(os.tmpdir(),'solo-stream-controls-'));
const starter=path.join(root,'case',id,'starter');
const correction=`
const drafts = new Map();
let current;
window.receiveSnapshot = function(snapshot) {
  const active = document.activeElement;
  const oldFocus = active.matches('#cards textarea') ? active : null;
  const focusedId = oldFocus?.closest('article').dataset.cardId;
  const selection = oldFocus && [oldFocus.selectionStart, oldFocus.selectionEnd];
  const same = current === snapshot.messageId;
  if (!same) drafts.clear();
  current = snapshot.messageId;
  const ready = snapshot.cards.filter(x=>x.ready);
  for (const id of drafts.keys()) if (!ready.some(x=>x.id===id)) drafts.delete(id);
  summary.textContent = snapshot.summary;
  cards.replaceChildren(...ready.map(card=>{
    const node=createCard(card);
    const input=node.querySelector('textarea');
    input.value=drafts.get(card.id) ?? '';
    input.addEventListener('input',()=>drafts.set(card.id,input.value));
    return node;
  }));
  if(same && oldFocus) {
    const node=[...cards.children].find(x=>x.dataset.cardId===focusedId);
    if(node) {
      const input=node.querySelector('textarea');
      input.focus();
      input.setSelectionRange(...selection);
    }
  }
};
`;
const tests=[
  ['baseline','',['passed','failed','failed','failed']],
  ['correct',correction,['passed','passed','passed','passed']],
  ['focus-lost',correction.replace('input.focus();','/* no focus restoration */'),['passed','failed','failed','passed']],
  ['leaking-drafts',correction.replace('if (!same) drafts.clear();',''),['passed','passed','passed','failed']]
];
try {
  for(const [label,script,expected] of tests) {
    const candidate=path.join(out,label);
    const evidence=path.join(out,label+'-out');
    fs.cpSync(starter,candidate,{recursive:true});
    const app=path.join(candidate,'app.js');
    const source=fs.readFileSync(app,'utf8');
    fs.writeFileSync(app,source.replace('const note =',script+'\nconst note ='));
    const cli=['grader/run.mjs','--case',id,'--mode','code','--candidate',candidate,'--output',evidence];
    if(process.argv[2])cli.push('--chromium',process.argv[2]);
    const run=spawnSync(process.execPath,cli,{cwd:root,encoding:'utf8',timeout:65000});
    if(run.error)throw run.error;
    const report=JSON.parse(fs.readFileSync(path.join(evidence,'result.json')));
    const verdict=report.criteria.map(c=>c.status);
    assert.deepEqual(verdict,expected,JSON.stringify({label,criteria:report.criteria}));
    for(const row of report.criteria) for(const file of row.evidence)
      assert(fs.existsSync(path.join(evidence,'code',file)),`Missing evidence: ${file}`);
    assert.equal(run.status,expected.every(x=>x==='passed')?0:1,run.stderr);
    console.log(label,report.score.final_score,verdict.join(','));
  }
} finally {
  fs.rmSync(out,{recursive:true,force:true});
}
