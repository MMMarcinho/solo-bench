import {load,commit} from './ledger.mjs';
const [file,id]=process.argv.slice(2);
try{
 const item=load(file).items.find(i=>i.id===id);
 if(!item)throw Error('unknown item');
 const route=['arrival','inspection','shelf'];
 for(let j=route.indexOf(item.stage);j<route.length-1;j++){commit(file,id,route[j],route[j+1]);}
}catch(error){console.error(error.message);process.exitCode=1;}
