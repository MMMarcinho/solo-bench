import fs from 'node:fs';
const {deadline,arrivalAt,locations,blocked,events}=JSON.parse(fs.readFileSync(0,'utf8'));
let s={status:'active',at:0,packed:false,checked:false,arrival:null,blocked:[...blocked]};
const result=events.map(e=>{
 s.at=e.at;
 if(e.at>=deadline)s.status='expired';
 if(e.type==='pack')s.packed=true;
 if(e.type==='check')s.checked=true;
 if(s.packed||s.checked)s.status='complete';
 if(e.type==='release')s.blocked=s.blocked.filter(x=>x!==e.location);
 if(e.at>=arrivalAt)s.arrival=locations[0]??null;
 return structuredClone(s);
});
console.log(JSON.stringify(result));
