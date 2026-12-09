import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('.',import.meta.url)),id='09-touch-handoff';
const starter=fileURLToPath(new URL('../../../case/'+id+'/starter/',import.meta.url));
const ref=fs.readFileSync(path.join(dir,'../reference/gesture.js'),'utf8');
const alternate=fs.readFileSync(path.join(dir,'../reference/alternate.js'),'utf8');
const baseline=fs.readFileSync(path.join(starter,'gesture.js'),'utf8');
const replacement=(s,a,b)=>{assert(s.includes(a));return s.replace(a,b);};
const starterPan='view.x+=next[0].x-previous[0].x;';
const cases=[
  ['baseline',baseline,55,['contact_boundaries','clean_restart']],
  ['reference',ref,100,[]],
  ['alternate',alternate,100,[]],
  ['zoom-origin',replacement(ref,'x:after.x-(before.x-view.x)*k/view.k,y:after.y-(before.y-view.y)*k/view.k','x:view.x,y:view.y'),75,['zoom_midpoint']],
  ['swallowed-first-move',replacement(ref,'contacts.delete(e.pointerId))return;\n  advance();','contacts.delete(e.pointerId))return;\n  advance(); if(contacts.size===1)previous=[];'),70,['remaining_finger']],
  ['bad-handoff-delta',replacement(replacement(replacement(ref,'let view =','let afterHandoff=false; let view ='),'if(!contacts.delete(e.pointerId))return;','if(!contacts.delete(e.pointerId))return; afterHandoff=contacts.size===1;'),starterPan,'view.x+=(afterHandoff?0.5:1)*(next[0].x-previous[0].x);'),70,['remaining_finger']],
  ['jump-on-rejoin',replacement(ref,'contacts.set(e.pointerId,point(e));advance();','if(contacts.size===1)view.x+=22; contacts.set(e.pointerId,point(e));advance();'),75,['contact_boundaries']],
  ['transient-handoff-snap',replacement(ref,'contacts.delete(e.pointerId))return;\n  advance();',`contacts.delete(e.pointerId))return;
  advance(); if(contacts.size===1){
    const before=sheet.style.transform;sheet.style.transform='translateX(30px)';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{sheet.style.transform=before;}));
  }`),75,['contact_boundaries']],
  ['cancel-not-cleared',replacement(ref,'contacts.clear();previous=[];','/* old contacts stay active */'),80,['clean_restart']],
  ['missing-chromium',ref,null,[]],
];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'handoff-controls-'));
try{
  for(const [name,source,expected,failed] of cases){
    const candidate=path.join(temp,name),output=path.join(temp,name+'-result');
    fs.cpSync(starter,candidate,{recursive:true});
    fs.writeFileSync(path.join(candidate,'gesture.js'),source);
    const args=[path.join(dir,'run.mjs'),'--candidate',candidate,'--output',output];
    const chromium=name==='missing-chromium'?path.join(temp,'does-not-exist'):process.argv[2];
    if(chromium)args.push('--chromium',chromium);
    const result=spawnSync(process.execPath,args,{encoding:'utf8',timeout:45000});
    if(result.error)throw result.error;
    assert(fs.existsSync(path.join(output,'result.json')),result.stderr);
    const report=JSON.parse(fs.readFileSync(path.join(output,'result.json'),'utf8'));
    const score=report.criteria.some(c=>c.score===null)?null:report.criteria.reduce((n,c)=>n+c.score,0);
    const missed=report.criteria.filter(c=>c.status==='failed').map(c=>c.id);
    console.log(JSON.stringify({name,score,missed,status:result.status,...(expected!==score?{report}:{} )}));
    assert.equal(score,expected,name);assert.deepEqual(missed,failed,name);
    assert.equal(result.status,expected===null?2:expected===100?0:1,name);
  }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
