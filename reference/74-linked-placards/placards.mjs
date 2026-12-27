import fs from 'node:fs';
const [, , file, raw] = process.argv;
let state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {definitions:[],placements:[],archives:[]};
const cmd = JSON.parse(raw);
const find=(rows,id)=>rows.find(x=>x.id===id);
const fail=reason=>{console.log(JSON.stringify({ok:false,reason}));process.exit(1)};
const requireRow=(rows,id)=>find(rows,id)??fail('missing');
const materialize=()=>state.placements.map(p=>{
  const d=requireRow(state.definitions,p.definition);
  return {id:p.id,definition:p.definition,title:p.override??d.title,body:d.body};
}).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
let result={ok:true}, changed=true;
switch(cmd.op){
case 'define': {
  const d={id:cmd.id,title:cmd.title,body:cmd.body}, old=find(state.definitions,cmd.id);
  if(old) Object.assign(old,d); else state.definitions.push(d); break;
}
case 'place':
  requireRow(state.definitions,cmd.definition);
  state.placements.push({id:cmd.id,definition:cmd.definition,override:null});break;
case 'title': requireRow(state.placements,cmd.id).override=cmd.value;break;
case 'remove': requireRow(state.placements,cmd.id);state.placements=state.placements.filter(p=>p.id!==cmd.id);break;
case 'delete':
  requireRow(state.definitions,cmd.id);
  if(state.placements.some(p=>p.definition===cmd.id))fail('referenced');
  state.definitions=state.definitions.filter(d=>d.id!==cmd.id);break;
case 'archive': state.archives.push({id:cmd.id,rows:materialize()});break;
case 'view': result.rows=cmd.archive!==undefined?requireRow(state.archives,cmd.archive).rows:materialize();changed=false;break;
case 'backup': result.backup=state;changed=false;break;
case 'restore': state=cmd.backup;break;
}
if(changed)fs.writeFileSync(file,JSON.stringify(state));
console.log(JSON.stringify(result));
