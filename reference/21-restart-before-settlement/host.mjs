import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const [root,request,worker]=process.argv.slice(2);
const {key,digest}=JSON.parse(fs.readFileSync(request,'utf8'));
const records=path.join(root,'archive-host');
fs.mkdirSync(records,{recursive:true});
const journal=path.join(records,key+'.json');
const read=file=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return null;throw e;}};
function save(record){
  const temporary=journal+'.new';
  fs.writeFileSync(temporary,JSON.stringify({...record,key,digest}));
  fs.renameSync(temporary,journal);
}
async function checkpoint(tag){
  if(process.send && process.env.ARCHIVE_PAUSE_AT===tag){
    process.send({checkpoint:tag});
    await new Promise(()=>setInterval(()=>{},1000));
  }
}
const done=value=>({status:'done',value});
const review=()=>({status:'needs_review'});
async function run(){
  const record=read(journal);
  if(record?.digest!==undefined&&record.digest!==digest)return review();
  if(record?.state==='settled')return done(record.value);
  if(record?.state!=='intent'){
    save({state:'prepared'});
    await checkpoint('prepared');
    save({state:'intent'});
    await checkpoint('intent');
    spawnSync(process.execPath,[worker,root,key,digest],{stdio:'ignore'});
    await checkpoint('worker-returned');
  }
  const receipt=read(path.join(root,'receipts',key+'.json'));
  if(receipt?.key!==key||receipt.digest!==digest||receipt.state!=='complete'||typeof receipt.value!=='string'||receipt.value.length===0)return review();
  save({state:'settled',value:receipt.value});
  return done(receipt.value);
}
console.log(JSON.stringify(await run()));
