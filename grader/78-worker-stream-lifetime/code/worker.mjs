import {parentPort} from 'node:worker_threads';
let acc=[];
parentPort.on('message',({id,payload:p})=>{
 if(p.op==='hold')return;
 if(p.op==='crash')throw new Error('fixture failure');
 if(p.op==='exit')process.exit(3);
 if(p.op==='bad'){parentPort.postMessage({id,value:1,error:'both'});return}
 if(p.op==='bad-type'){parentPort.postMessage({id,error:42});return}
 if(p.op==='bad-id'){parentPort.postMessage({id:0,value:0});return}
 if(p.op==='missing'){parentPort.postMessage({id});return}
 if(p.op==='append')acc.push(p.value);
 setTimeout(()=>{
   if(p.op==='logic')parentPort.postMessage({id,error:p.value});
   else parentPort.postMessage({id,value:p.op==='append'?[...acc]:p.value});
 },p.delay??0);
});
