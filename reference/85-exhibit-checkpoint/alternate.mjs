import fs from 'node:fs';
const file=process.argv[2], invalid={ok:false,error:'invalid'};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nonempty=x=>typeof x==='string'&&x.length>0;
const integer=Number.isSafeInteger;
const unique=xs=>new Set(xs).size===xs.length;
const stageOK=s=>object(s)&&nonempty(s.id)&&[s.width,s.height].every(n=>integer(n)&&n>0);
function stateOK(s,d){
 if(!object(s)||s.version!==1||s.stageId!==d.id||s.status!=='active'||!integer(s.step)||s.step<0)return false;
 const {workers:w,completed:a}=s;
 if(!Array.isArray(w)||!Array.isArray(a))return false;
 if(!w.every(v=>object(v)&&nonempty(v.id)&&(v.active===false?v.position===null:v.active===true&&object(v.position)&&[['x',d.width],['y',d.height]].every(([k,n])=>integer(v.position[k])&&v.position[k]>=0&&v.position[k]<n))))return false;
 if(!unique(w.map(v=>v.id))||!unique(w.filter(v=>v.active).map(v=>v.position.x+','+v.position.y)))return false;
 return a.every(v=>object(v)&&nonempty(v.id)&&w.some(p=>p.id===v.workerId))&&unique(a.map(v=>v.id));
}
let result=invalid;
try {
 const req=JSON.parse(fs.readFileSync(0,'utf8'));
 const store=JSON.parse(fs.readFileSync(file,'utf8'));
 if(object(req)&&stageOK(req.stage)){
  if(req.op==='save'&&stateOK(req.state,req.stage)){store.checkpoint=req.state;fs.writeFileSync(file,JSON.stringify(store));result={ok:true}}
  if(req.op==='load'){const s=store.checkpoint??null;if(s===null||stateOK(s,req.stage))result={ok:true,state:s}}
 }
}catch{}
console.log(JSON.stringify(result));
