import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const id='08-pan-without-text-flash';
const base=fileURLToPath(new URL('../../../',import.meta.url));
const reference=new URL('../reference/',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,reference),'utf8');
const good=read('board.js');
const work=fs.mkdtempSync(path.join(process.env.SOLOBENCH_OUTPUT_PARENT||os.tmpdir(),'pan-controls-'));
const noSelect="event.preventDefault();";
const inputs={
  starter:[null,['motion','no_transient_selection']],
  reference:[good,[]],
  alternate:[read('alternate.js'),[]],
  late:[good.replace(noSelect,"")+
    "\nlet lateCleanup=false; ruler.addEventListener('mousedown',e=>{if(e.button===0)lateCleanup=true;});\n"+
    "function clearLate(){if(lateCleanup){lateCleanup=false;getSelection()?.removeAllRanges();}}\n"+
    "window.addEventListener('mouseup',clearLate); window.addEventListener('keydown',e=>{if(e.key==='Escape')clearLate();});\n",
    ['no_transient_selection']],
  blanket:[good+"\ndocument.body.style.userSelect='none';\n",
    ['copy_after_release','copy_after_escape']],
  noMotion:[good.replace("samples.style.transform='translateX('+offset+'px)';",""),['motion']],
  cancelSelectionLeak:[good.replace("if(event.key==='Escape')active=null;","if(event.key==='Escape'&&active){active=null;document.querySelector('#specimen').style.userSelect='none';}"),
    ['copy_after_escape']],
  keepMovingOnEscape:[good.replace("if(event.key==='Escape')active=null;","// Escape is ignored\n"),['motion']],
  zeroRestart:[good.replace('origin:event.clientX, offset','origin:event.clientX, offset:0'),['motion']]
};
const override=process.argv[2]?['--chromium',process.argv[2]]:[];
function run(name,source,failed,executable=override){
  const candidate=path.join(work,name),output=path.join(work,name+'-result');
  fs.cpSync(path.join(base,'case',id,'starter'),candidate,{recursive:true});
  if(source!==null)fs.writeFileSync(path.join(candidate,'board.js'),source);
  const proc=spawnSync(process.execPath,[path.join(base,'grader/run.mjs'),'--case',id,'--mode','code','--candidate',candidate,'--output',output,...executable],{encoding:'utf8',timeout:65000});
  assert.ifError(proc.error);
  const r=JSON.parse(fs.readFileSync(path.join(output,'result.json'),'utf8'));
  assert.equal(r.candidate_unchanged_during_grading,true);
  console.log(JSON.stringify({name,status:proc.status,score:r.score,criteria:r.criteria.map(x=>[x.id,x.status]),output}));
  if(failed===null){
    assert.equal(proc.status,2);
    assert(r.criteria.every(x=>x.status==='blocked'&&x.score===null));
  }else{
    assert.equal(proc.status,failed.length?1:0);
    assert.deepEqual(r.criteria.filter(x=>x.status==='failed').map(x=>x.id),failed);
    assert(r.criteria.every(x=>x.status!=='blocked'));
  }
}
for(const [name,[source,failures]] of Object.entries(inputs))run(name,source,failures);
run('missing-browser',good,null,['--chromium',path.join(work,'absent-browser')]);
