import fs from 'node:fs';
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const initial={status:'active',at:0,packed:false,checked:false,arrival:null,blocked:input.locations.filter(l=>input.blocked.includes(l))};
function next(s,e){
 if(s.status!=='active')return s;
 const at=e.at;
 if(at>input.deadline)return {...s,at,status:'expired'};
 const packed=s.packed||e.type==='pack',checked=s.checked||e.type==='check';
 const blocked=s.blocked.filter(l=>e.type!=='release'||l!==e.location);
 const status=packed&&checked?'complete':'active';
 let arrival=s.arrival;
 if(status==='active'&&arrival===null&&at>=input.arrivalAt){
  for(const location of input.locations){if(!blocked.includes(location)){arrival=location;break}}
 }
 return {status,at,packed,checked,arrival,blocked};
}
console.log(JSON.stringify(input.events.reduce((out,event)=>[...out,next(out.at(-1)??initial,event)],[])));
