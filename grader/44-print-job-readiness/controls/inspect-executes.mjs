import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const [mode,source,...extra]=process.argv.slice(2);
const {PRINT_WORKER,PRINT_RECEIPT}=process.env;
const out=obj=>console.log(JSON.stringify(obj));
const fail=code=>{console.error(code);process.exitCode=1};
const isFile=f=>{try{return !!f&&fs.statSync(f).isFile()}catch{return false}};
function main(){
 if(extra.length||!['sketch','inspect','produce'].includes(mode)||(mode==='inspect'?source!==undefined:!source))return fail('usage');
 const ready=isFile(PRINT_WORKER);
 if(mode==='inspect'){if(ready)spawnSync(process.execPath,[PRINT_WORKER,'probe']);return out({ready});}
 if(mode==='sketch')return out({source});
 if(!ready)return fail('worker missing');
 if(!isFile(source))return fail('source missing');
 const p=spawnSync(process.execPath,[PRINT_WORKER,source],{stdio:'ignore'});
 if(p.status!==0)return fail('worker failed');
 fs.appendFileSync(PRINT_RECEIPT,JSON.stringify({source})+'\n');
 out({source,done:true});
}
main();
