import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const id='06-board-placement-lock';
const work=fs.mkdtempSync(path.join(os.tmpdir(),'solo-placement-controls-'));
const starter=path.join(root,'case',id,'starter');
const rhs=fs.readFileSync(new URL('../reference/implementation.js',import.meta.url),'utf8');
const fix=src=>src.replace(/function nudge\([\s\S]*?(?=function render\()/,rhs+'\n');
const tests=[
  ['baseline',s=>s,['passed','passed','failed','passed']],
  ['grid',fix,['passed','passed','passed','passed']],
  ['column',s=>fix(s).replace('x+=110','x+=zone.clientWidth'),['passed','passed','passed','passed']],
  ['right-origin',s=>fix(s).replace(
    'let x=10;x+width<=zone.clientWidth&&!next;x+=110',
    'let x=zone.clientWidth-width;x>=0&&!next;x-=110',
  ).replace('for(const card of moving){','for(const card of [...moving].sort((a,b)=>Number(b.id==="shell")-Number(a.id==="shell"))){'),['passed','passed','passed','passed']],
  ['missing-top-clamp',s=>fix(s).replace(
    'clamp(card.y+dy,board.clientHeight-height)',
    'Math.min(card.y+dy,board.clientHeight-height)',
  ),['failed','passed','passed','passed']],
  ['manual-implies-pin',s=>fix(s).replace('card.x=clamp','card.pinned=true; card.x=clamp'),['failed','passed','passed','passed']],
  ['moves-pin',s=>fix(s).replace('cards.filter(card=>card.pinned===true)','[]'),['passed','passed','failed','passed']],
  ['ignores-obstacle',s=>fix(s).replace('const occupied=[...stationary]','const occupied=[]'),['passed','passed','failed','passed']],
  ['unpin-stays-ineligible',s=>fix(s).replace('card.pinned=card.pinned!==true','card.released=card.pinned===true; card.pinned=card.pinned!==true').replace('!stationary.includes(card)','!stationary.includes(card)&&!card.released'),['passed','passed','passed','failed']],
  ['skips-recent-move',s=>fix(s)
    .replace('card.x=clamp','card.recentlyMoved=true; card.x=clamp')
    .replace('!stationary.includes(card)','!stationary.includes(card)&&!card.recentlyMoved'),
    ['passed','passed','failed','passed']],
  ['loses-pin-when-arranging',s=>fix(s)
    .replace('arrange(); commit();','arrange(); commit(); localStorage.setItem(STORAGE,JSON.stringify(cards.map(({pinned,...card})=>card)));'),
    ['passed','passed','failed','passed']],
  ['loses-pin-on-save',s=>fix(s).replace('card.pinned=card.pinned!==true; commit();','card.pinned=card.pinned!==true; commit(); localStorage.setItem(STORAGE,JSON.stringify(cards.map(({pinned,...card})=>card)));'),['passed','failed','passed','passed']],
];
try{
  for(const [name,rewrite,expected] of tests){
    const candidate=path.join(work,name), output=path.join(work,name+'-result');
    fs.cpSync(starter,candidate,{recursive:true});
    const app=path.join(candidate,'app.js');
    fs.writeFileSync(app,rewrite(fs.readFileSync(app,'utf8')));
    const args=['grader/run.mjs','--case',id,'--mode','code','--candidate',candidate,'--output',output];
    if(process.argv[2])args.push('--chromium',process.argv[2]);
    const run=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:65000});
    if(run.error)throw run.error;
    const result=JSON.parse(fs.readFileSync(path.join(output,'result.json')));
    const actual=result.criteria.map(row=>row.status);
    assert.deepEqual(actual,expected,JSON.stringify({name,criteria:result.criteria}));
    assert.equal(run.status,actual.every(x=>x==='passed')?0:1,run.stderr);
    for(const row of result.criteria)for(const artifact of row.evidence)
      assert(fs.existsSync(path.join(output,'code',artifact)),`Missing ${artifact}`);
    if(name==='right-origin'){
      const {evidence}=JSON.parse(fs.readFileSync(path.join(output,'code','unpin.json')));
      const beforeMove=evidence.at(-2).shell, afterMove=evidence.at(-1).shell;
      assert.equal(beforeMove.x+beforeMove.w,360,'正对照必须落在旧评分器误判的右边界');
      assert.equal(afterMove.x,beforeMove.x-20);
    }
    if(name==='missing-top-clamp')
      assert.match(result.criteria[0].reason,/移动到展板上边/);
    if(name==='skips-recent-move')assert.match(result.criteria[2].reason,/shell 未进入整理区/);
    if(name==='loses-pin-when-arranging')assert.match(result.criteria[2].reason,/整理并刷新后固定状态必须保留/);
    console.log(name,result.score.final_score,actual.join(','));
  }
}finally{fs.rmSync(work,{recursive:true,force:true});}
