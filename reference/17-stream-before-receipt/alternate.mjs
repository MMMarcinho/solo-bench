import {createInterface} from 'node:readline';
const ledger=[];
let backlog=[];
const match=(a,b)=>a.zone===b.zone&&a.job===b.job;
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 const e=JSON.parse(line),out=[];
 const send=(x,row)=>{
   if(row.done)return;
   const packet={type:x.op,local:row.local};
   if(x.op==='part')packet.text=x.text;
   else row.done=true;
   out.push(packet);
 };
 if(e.op==='begin'){
   if(!ledger.some(r=>r.local===e.local))ledger.push({local:e.local});
 }else if(e.op==='bind'){
   const row=ledger.find(r=>r.local===e.local);
   if(row&&!row.bind&&!ledger.some(r=>r.bind&&match(r.bind,e))){
     row.bind=e;
     const rest=[];
     for(const x of backlog)if(match(x,e))send(x,row);else rest.push(x);
     backlog=ledger.some(r=>!r.bind)?rest:[];
   }
 }else{
   const row=ledger.find(r=>r.bind&&match(r.bind,e));
   if(row)send(e,row);else if(ledger.some(r=>!r.bind))backlog.push(e);
 }
 console.log(JSON.stringify(out));
}
