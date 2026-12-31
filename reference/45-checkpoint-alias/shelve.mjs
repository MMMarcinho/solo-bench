import {load,commit} from './ledger.mjs';
const [file,id]=process.argv.slice(2);
try{
 const item=load(file).items.find(i=>i.id===id);
 if(!item)throw Error('unknown item');
 let stage=item.stage;
 if(stage==='arrival'){commit(file,id,stage,'inspection');stage='inspection';}
 if(stage==='inspection')commit(file,id,stage,'shelf');
}catch(error){console.error(error.message);process.exitCode=1;}
