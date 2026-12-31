import fs from 'node:fs';
const file=process.argv[2], invalid={ok:false,error:'invalid'};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=x=>typeof x==='string'&&x.length>0;
const integer=Number.isSafeInteger;
function validStage(s){return object(s)&&nonempty(s.id)&&integer(s.width)&&integer(s.height)&&s.width>0&&s.height>0}
function valid(s,stage){
 if(!object(s)||s.version!==1||s.stageId!==stage.id||s.status!=='active'||!integer(s.step)||s.step<0||!Array.isArray(s.workers)||!Array.isArray(s.completed))return false;
 const ids=new Set(),cells=new Set(),actions=new Set();
 for(const w of s.workers){
  if(!object(w)||!nonempty(w.id)||ids.has(w.id)||typeof w.active!=='boolean')return false;
  ids.add(w.id);
  if(!w.active){if(w.position!==null)return false;continue}
  const p=w.position;
  if(!object(p)||!integer(p.x)||!integer(p.y)||p.x<0||p.y<0||p.x>=stage.width||p.y>=stage.height)return false;
  const key=JSON.stringify([p.x,p.y]);if(cells.has(key))return false;cells.add(key);
 }
 for(const a of s.completed){
  if(!object(a)||!nonempty(a.id)||actions.has(a.id)||!ids.has(a.workerId))return false;
  actions.add(a.id);
 }
 return true;
}
try {
 const req=JSON.parse(fs.readFileSync(0,'utf8')),store=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!object(req)||!validStage(req.stage))throw Error();
 if(req.op==='save'){
  if(!valid(req.state,req.stage))throw Error();
  const tmp=file+'.next';fs.writeFileSync(tmp,JSON.stringify({...store,checkpoint:req.state}));fs.renameSync(tmp,file);
  console.log(JSON.stringify({ok:true}));
 }else if(req.op==='load'){
  const state=store.checkpoint??null;if(state!==null&&!valid(state,req.stage))throw Error();
  fs.writeFileSync(file,JSON.stringify(store));
  console.log(JSON.stringify({ok:true,state}));
 }else throw Error();
}catch{console.log(JSON.stringify(invalid))}
