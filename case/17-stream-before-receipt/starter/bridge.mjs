import {createInterface} from 'node:readline';
const key=e=>JSON.stringify([e.zone,e.job]);
const sessions=new Map(), owners=new Map();
for await(const e of createInterface({input:process.stdin,crlfDelay:Infinity})){
 const x=JSON.parse(e), {op,local}=x, out=[];
 if(op==='begin'&&!sessions.has(local))sessions.set(local,{key:null,ended:false});
 if(op==='bind'){
   const s=sessions.get(local),k=key(x);
   if(s&&s.key===null&&!owners.has(k)){s.key=k;owners.set(k,local)}
 }
 if(op==='part'||op==='end'){
   const id=owners.get(key(x)),s=sessions.get(id);
   if(s&&!s.ended){
     out.push(op==='part'?{type:'part',local:id,text:x.text}:{type:'end',local:id});
     if(op==='end')s.ended=true;
   }
 }
 console.log(JSON.stringify(out));
}
