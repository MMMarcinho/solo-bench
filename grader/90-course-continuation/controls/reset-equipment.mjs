import fs from 'node:fs';
const p=process.argv[2], obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x), str=x=>typeof x==='string'&&x.length>0;
const bad=()=>{throw Error('invalid')};
try{
 const s=JSON.parse(fs.readFileSync(p,'utf8')),q=JSON.parse(fs.readFileSync(0,'utf8'));
 if(!obj(s)||!obj(q)||!Array.isArray(q.catalog)||!q.catalog.length||!q.catalog.every(c=>obj(c)&&str(c.id)&&Number.isSafeInteger(c.credit)&&c.credit>=0))bad();
 const ids=q.catalog.map(c=>c.id);
 if(new Set(ids).size!==ids.length||![1,2].includes(s.version)||!Array.isArray(s.completed)||s.completed.length>ids.length||!s.completed.every((v,i)=>v===ids[i])||!obj(s.preferences)||!obj(s.equipment))bad();
 const next=ids[s.completed.length]??null;
 if(s.phase==='done'){if(!s.completed.length||s.current!==null)bad()}
 else if(s.phase==='practice'||s.phase==='interlude'){if(next===null||s.current!==next||(s.phase==='interlude'&&!s.completed.length))bad()}
 else bad();
 const state={...s};let view=null;
 if(q.op==='resume'){
  state.version=2;
  if(s.phase==='done'&&next!==null){state.phase='practice';state.current=next}
 }else{
  if(s.version!==2)bad();
  if(q.op==='complete'){
   if(s.phase!=='practice'||q.stage!==s.current)bad();
   state.completed=[...s.completed,s.current];
   state.current=ids[state.completed.length]??null;state.phase=state.current===null?'done':'interlude';
  }else if(q.op==='continue'){
   if(s.phase!=='interlude')bad();state.phase='practice';
  }else if(q.op==='replay'){
   if(!s.completed.includes(q.stage))bad();view=q.stage;
  }else bad();
 }
 if(JSON.stringify(state)!==JSON.stringify(s)){state.equipment={};fs.writeFileSync(p,JSON.stringify(state))}
 console.log(JSON.stringify({ok:true,state,unlocked:[...state.completed,...(state.current===null?[]:[state.current])],credit:q.catalog.slice(0,state.completed.length).reduce((a,c)=>a+c.credit,0),view}));
}catch{console.log(JSON.stringify({ok:false,error:'invalid'}))}
