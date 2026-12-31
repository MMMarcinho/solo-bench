import fs from 'node:fs';
const {deadline,arrivalAt,locations,blocked,events}=JSON.parse(fs.readFileSync(0,'utf8'));
const busy=new Set(blocked);
let state={status:'active',at:0,packed:false,checked:false,arrival:null,blocked:locations.filter(x=>busy.has(x))};
const snapshots=[];
for(const e of events){
 if(state.status==='active'){
  state.at=e.at;
  if(e.at>deadline){state.status='expired';if(e.type==='pack')state.packed=true;}
  else{
   if(e.type==='pack')state.packed=true;
   if(e.type==='check')state.checked=true;
   if(e.type==='release')busy.delete(e.location);
   state.blocked=locations.filter(x=>busy.has(x));
   if(state.packed&&state.checked)state.status='complete';
   else if(state.arrival===null&&e.at>=arrivalAt)state.arrival=locations.find(x=>!busy.has(x))??null;
  }
 }
 snapshots.push(structuredClone(state));
}
console.log(JSON.stringify(snapshots));
