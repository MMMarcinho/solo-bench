import {load,commit} from './ledger.mjs';
const [file,id]=process.argv.slice(2);
try{
 const item=load(file).items.find(i=>i.id===id);
 if(!item)throw Error('unknown item');
 if(item.stage!=='shelf'){
  if(item.stage==='arrival')commit(file,id,item.stage,'inspection');
  else commit(file,id,'inspection','inspection');
  commit(file,id,'inspection','shelf');
 }
}catch(error){console.error(error.message);process.exitCode=1;}
