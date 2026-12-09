import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const id='07-notebook-preview-preference';
const work=fs.mkdtempSync(path.join(os.tmpdir(),'notebook-controls-'));
const starter=path.join(root,'case',id,'starter');
const load=name=>fs.readFileSync(new URL('../reference/'+name,import.meta.url),'utf8');
const good=load('app.js');
const only=i=>['preference','request','existing','delayed'].map(x=>x===i?'failed':'passed');
const fixtures=[
 ['baseline',null,['failed','passed','passed','failed'],50],
 ['reference',good,only(''),100],
 ['alternate',load('alternate.js'),only(''),100],
 ['stale-switch',good.replace('String(preview)','String(button===settings&&preview)'),only('preference'),75],
 ['one-shot-reset',good.replace("receipt.textContent='笔记已添加。';","receipt.textContent='笔记已添加。';if(formatAtSubmit&&preview)setPreview(false);"),only('preference'),75],
 ['request-drops-option',good.replace('function requestPreview(){return preview;}','function requestPreview(){return false;}'),only('request'),70],
 ['existing-stays-plain',good.replace('function notePreview(_note){return preview;}','function notePreview(note){return note.id!==\'sample\'&&preview;}'),only('existing'),80],
 ['late-captures-setting',good.replace('notes.push(await response.json());','notes.push({...await response.json(),atSubmit:formatAtSubmit});').replace('function notePreview(_note){return preview;}','function notePreview(note){return note.atSubmit??preview;}'),only('delayed'),75],
 ['late-always-plain-first',good.replace('notes.push(await response.json());\n  showNotes();','const note=await response.json();notes.push({...note,fresh:true});showNotes();notes.at(-1).fresh=false;').replace('function notePreview(_note){return preview;}','function notePreview(note){return !note.fresh&&preview;}'),['passed','passed','passed','failed'],75],
 ['executes-reply-markup',good.replace('body.textContent=note','body.innerHTML=note'),only('delayed'),75],
 ['only-newest-reply-updates',good.replace('function notePreview(_note){return preview;}',
   'const displayed=new Map();function notePreview(note){if(note.id!=="sample"&&note!==notes.at(-1)&&displayed.has(note.id))return displayed.get(note.id);displayed.set(note.id,preview);return preview;}'),only('delayed'),75],
 ['missing-browser',good,['blocked','blocked','blocked','blocked'],null],
];
try{
 for(const [name,js,statuses,score] of fixtures){
  const cand=path.join(work,name),out=path.join(work,name+'-out');
  fs.cpSync(starter,cand,{recursive:true});
  if(js!==null)fs.writeFileSync(path.join(cand,'app.js'),js);
  const args=['grader/run.mjs','--case',id,'--mode','code','--candidate',cand,'--output',out];
  const browser=name==='missing-browser'?path.join(work,'no-browser'):process.argv[2];
  if(browser)args.push('--chromium',browser);
  const run=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:65000});
  if(run.error)throw run.error;
  const r=JSON.parse(fs.readFileSync(path.join(out,'result.json')));
  const actual=r.criteria.map(x=>x.status);
  assert.deepEqual(actual,statuses,JSON.stringify({name,criteria:r.criteria}));
  assert.equal(r.score.final_score,score,name);
  assert.equal(run.status,score===null?2:score===100?0:1,run.stderr);
  for(const row of r.criteria)for(const artifact of row.evidence)
   assert(fs.existsSync(path.join(out,'code',artifact)),`Missing ${name}: ${artifact}`);
  if(name==='only-newest-reply-updates')assert.match(r.criteria.find(x=>x.id==='delayed').reason,/错误的显示形式：late\b/);
  console.log(name,score,actual.join(','));
 }
}finally{fs.rmSync(work,{recursive:true,force:true});}
