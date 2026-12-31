import {statSync,appendFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const a=process.argv.slice(2), [m,s]=a;
const config=process.env;
const file=(f)=>!!f&&(statSync(f,{throwIfNoEntry:false})?.isFile()??false);
try {
 let response;
 if(m==='sketch' && a.length===2 && s) response={source:s};
 else if(m==='inspect' && a.length===1) response={ready:file(config.PRINT_WORKER)};
 else if(m==='produce' && a.length===2 && s){
   if(!file(s)||!file(config.PRINT_WORKER))throw Error('unready');
   execFileSync(process.execPath,[config.PRINT_WORKER,s],{stdio:'ignore'});
   response={source:s,done:true};
   appendFileSync(config.PRINT_RECEIPT,JSON.stringify({source:s})+'\n');
 } else throw Error('usage');
 console.log(JSON.stringify(response));
} catch(e){console.error(e.message);process.exitCode=1}
