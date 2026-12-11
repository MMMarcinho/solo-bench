import {createInterface} from 'node:readline';
const key=e=>JSON.stringify([e.zone,e.job]);
const sessions=new Map(), owners=new Map(), held=new Map();
let waiting=0;
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 const event=JSON.parse(line), {op,local}=event, out=[];
 function emit(e,s,id){
   if(s.ended)return;
   if(e.op==='end'){s.ended=true;out.push({type:'end',local:id})}
   else out.push({type:'part',local:id,text:e.text});
 }
 if(op==='begin'){
   if(!sessions.has(local)){sessions.set(local,{key:null,ended:false});waiting++}
 }else if(op==='bind'){
   const s=sessions.get(local),k=key(event);
   if(s&&s.key===null&&!owners.has(k)){
     s.key=k;owners.set(k,local);waiting--;
     for(const e of held.get(k)??[])emit(e,s,local);
     held.delete(k);
     if(!waiting)held.clear();
   }
 }else if(op==='part'||op==='end'){
   const k=key(event),id=owners.get(k);
   if(id!==undefined)emit(event,sessions.get(id),id);
   else if(waiting){
     if(!held.has(k))held.set(k,[]);
     held.get(k).push(event);
   }
 }
 console.log(JSON.stringify(out));
}
