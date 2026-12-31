import {readFileSync,writeFileSync} from 'node:fs';
const file=process.argv[2];const record=v=>!!v&&Object.getPrototypeOf(v)===Object.prototype;
let result={ok:false,error:'invalid'};
try{
 const command=JSON.parse(readFileSync(0,'utf8')), old=JSON.parse(readFileSync(file,'utf8'));
 const catalog=command.catalog;
 const byId=new Map();
 if(!record(old)||!record(command)||!Array.isArray(catalog)||catalog.length===0)throw 0;
 for(const c of catalog){if(!record(c)||typeof c.id!=='string'||!c.id||byId.has(c.id)||!Number.isSafeInteger(c.credit)||c.credit<0)throw 0;byId.set(c.id,c.credit)}
 const keys=[...byId.keys()];
 const done=old.completed;
 if(!record(old.preferences)||!record(old.equipment)||(old.version!==1&&old.version!==2)||!Array.isArray(done)||done.length>keys.length||done.some((x,i)=>x!==keys[i]))throw 0;
 const index=done.length, future=keys[index]??null;
 const eligible=old.phase==='done'?old.current===null&&index>0:future!==null&&old.current===future&&(old.phase==='practice'||(old.phase==='interlude'&&index>0));
 if(!eligible)throw 0;
 const state=structuredClone(old);let changed=false,view=null;
 switch(command.op){
 case 'resume':
  if(old.version===1){state.version=2;changed=true}
  if(old.phase==='done'&&future!==null){state.phase='practice';state.current=future;changed=true}
  break;
 case 'complete':
  if(old.version!==2||old.phase!=='practice'||old.current!==command.stage)throw 0;
  state.completed.push(command.stage);state.current=keys[index+1]??null;state.phase=state.current===null?'done':'interlude';changed=true;break;
 case 'continue':
  if(old.version!==2||old.phase!=='interlude')throw 0;state.phase='practice';changed=true;break;
 case 'replay':
  if(old.version!==2||!done.includes(command.stage))throw 0;view=command.stage;break;
 default:throw 0;
 }
 const unlocked=keys.slice(0,state.completed.length+(state.current!==null?1:0));
 let credit=0;for(const id of state.completed)credit+=byId.get(id);
 if(changed)writeFileSync(file,JSON.stringify(state,null,2));
 result={ok:true,state,unlocked,credit,view};
}catch{}
console.log(JSON.stringify(result));
