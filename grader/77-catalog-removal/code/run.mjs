import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {parseArgs} from 'node:util';
import {isDeepStrictEqual as equal} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='77-catalog-removal',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
let folder;
try{
 const seed=138; // 固定的公开校准样本
 const preflight=spawnSync(process.execPath,['-e',"import {DatabaseSync} from 'node:sqlite'; new DatabaseSync(':memory:').close(); console.log('ready')"],{encoding:'utf8',timeout:3000});
 if(preflight.status!==0||preflight.stdout.trim()!=='ready')throw Error('Node SQLite subprocess unavailable');
 folder=fs.mkdtempSync(path.join(os.tmpdir(),'catalog-probe-'));
 const schema=fs.readFileSync(new URL('../../../case/'+id+'/starter/schema.sql',import.meta.url),'utf8');
 const base=10+seed%40003,[a,b,c,d,e]=[0,11,17,42,57].map(n=>base+n),missing=base+94;
 const labels={ [a]:'North Room '+seed,[b]:String(a),[c]:'North Annex '+seed,[d]:'Café - '+seed,[e]:'Spare' };
 const items=[a,b,c,d,e].map(id=>({id,label:labels[id]}));
 const categories=[{id:1,title:'Glass'},{id:2,title:'Paper'},{id:3,title:'Wood'}];
 const links=[[a,1],[a,2],[b,1],[c,2],[d,3]].map(([item_id,category_id])=>({item_id,category_id}));
 const plain=rows=>rows.map(row=>({...row}));
 function setup(name){
  const file=path.join(folder,name+'.sqlite'),db=new DatabaseSync(file);db.exec(schema);
  const order=seed%2?[...items].reverse():items;
  for(const item of order)db.prepare('INSERT INTO items VALUES (?,?)').run(item.id,item.label);
  for(const x of categories)db.prepare('INSERT INTO categories VALUES (?,?)').run(x.id,x.title);
  for(const x of links)db.prepare('INSERT INTO links VALUES (?,?)').run(x.item_id,x.category_id);
  db.close();return file;
 }
 function state(file){
  const db=new DatabaseSync(file,{readOnly:true});
  try{return {items:plain(db.prepare('SELECT * FROM items ORDER BY id').all()),categories:plain(db.prepare('SELECT * FROM categories ORDER BY id').all()),links:plain(db.prepare('SELECT * FROM links ORDER BY item_id,category_id').all())}}finally{db.close()}
 }
 const expected=(removed=[])=>({items:items.filter(x=>!removed.includes(x.id)),categories,links:links.filter(x=>!removed.includes(x.item_id))});
 const receipt=(id,status)=>({id,label:status==='removed'?labels[id]:null,status});
 const run=(file,...args)=>{
  const r=spawnSync(process.execPath,[path.join(candidate,'remove.mjs'),file,...args],{cwd:candidate,encoding:'utf8',timeout:2000,maxBuffer:262144});
  if(r.error&&!['ETIMEDOUT','ENOBUFS'].includes(r.error.code))throw r.error;
  let data;try{data=JSON.parse(r.stdout)}catch{}
  return {ok:r.status===0,data,stderr:!!r.stderr?.trim(),stdout:r.stdout?.trim()??''};
 };
 const rec=(r,results)=>r.ok&&equal(r.data,{results});
 const evidence={};
 function check(key,fn){try{evidence[key]={ok:!!fn()}}catch(err){evidence[key]={ok:false,reason:err.message}}}
 check('id_selection',()=>{
  const file=setup('id');const request=[d,a,e];
  const r=run(file,'--ids',request.join(',')),s=state(file);
  return rec(r,request.map(x=>receipt(x,'removed')))&&equal(s.items,expected(request).items);
 });
 check('label_selection',()=>{
  const file=setup('label');const r1=run(file,'--label',String(a)),r2=run(file,'--label',labels[a].toUpperCase()),r3=run(file,'--label','North'),r4=run(file,'--label',labels[d]);
  return rec(r1,[receipt(b,'removed')])&&rec(r2,[receipt(a,'removed')])&&rec(r3,[receipt(null,'missing')])&&rec(r4,[receipt(d,'removed')])&&equal(state(file).items,expected([a,b,d]).items);
 });
 check('link_cleanup',()=>{
  const file=setup('relations'),r=run(file,'--ids',String(a)); const s=state(file);
  return rec(r,[receipt(a,'removed')])&&equal(s,expected([a]));
 });
 check('repeat_receipts',()=>{
  const file=setup('repeat'),r1=run(file,'--ids',[missing,b,b,e,missing].join(',')),r2=run(file,'--ids',[b,e].join(',')),r3=run(file,'--label',labels[b]);
  return rec(r1,[receipt(missing,'missing'),receipt(b,'removed'),receipt(b,'missing'),receipt(e,'removed'),receipt(missing,'missing')])&&rec(r2,[receipt(b,'missing'),receipt(e,'missing')])&&rec(r3,[receipt(null,'missing')])&&equal(state(file),expected([b,e]));
 });
 check('invalid_no_write',()=>{
  const file=setup('invalid'),initial=state(file);
  for(const args of [[],['--ids',String(a),'--label',labels[b]],['--label',labels[a],'--ids',String(b)],['--ids',a+',oops'],['--ids',a+','],['--ids',''],['--ids',a+',0'],['--ids',a+',2147483648'],['--label',''],['--label',labels[a],'--label',labels[b]],['--ids',String(a),'--ids',String(b)]]){
   const r=run(file,...args);
   if(r.ok||r.stdout||!r.stderr||!equal(state(file),initial))return false;
  }return true;
 });
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:evidence[c.id]?.ok?'passed':'failed',score:evidence[c.id]?.ok?c.max_score:0,evidence:['observations.json'],reason:evidence[c.id]?.ok?'Observed exact receipt and persisted state':evidence[c.id]?.reason??'Observed state or output violated contract'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message))}
finally{
 if(folder)fs.rmSync(folder,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate modified during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
