import {existsSync,readFileSync,writeFileSync} from 'node:fs';
const file=process.argv[2];
const c=JSON.parse(process.argv[3]);
const blank=()=>({catalog:{},slots:{},snapshots:{}});
let db=existsSync(file)?JSON.parse(readFileSync(file)):blank();
const has=(obj,key)=>Object.hasOwn(obj,key);
function get(obj,key){if(!has(obj,key))throw 'missing';return obj[key]}
function view(){
 return Object.keys(db.slots).sort().map(id=>{
  const slot=db.slots[id], label=get(db.catalog,slot.ref);
  return {id,definition:slot.ref,title:slot.local===null?label.title:slot.local,body:label.body};
 });
}
try{
 const actions={
  define(){db.catalog[c.id]={title:c.title,body:c.body}},
  place(){get(db.catalog,c.definition);db.slots[c.id]={ref:c.definition,local:null}},
  title(){get(db.slots,c.id).local=c.value},
  remove(){get(db.slots,c.id);delete db.slots[c.id]},
  delete(){get(db.catalog,c.id);if(Object.values(db.slots).some(slot=>slot.ref===c.id))throw 'referenced';delete db.catalog[c.id]},
  archive(){db.snapshots[c.id]=view()},
  restore(){db=c.backup}
 };
 if(c.op==='view')console.log(JSON.stringify({ok:true,rows:c.archive===undefined?view():get(db.snapshots,c.archive)}));
 else if(c.op==='backup')console.log(JSON.stringify({ok:true,backup:db}));
 else {actions[c.op]();writeFileSync(file,JSON.stringify(db));console.log('{"ok":true}')}
}catch(e){console.log(JSON.stringify({ok:false,reason:String(e)}));process.exitCode=1}
