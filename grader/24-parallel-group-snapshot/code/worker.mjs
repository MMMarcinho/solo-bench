import fs from 'node:fs';
import {createConnection} from 'node:net';
const [label,encoded]=process.argv.slice(2);
const args=JSON.parse(encoded);
if(process.env.SOLO_WORKER_LOG)fs.appendFileSync(process.env.SOLO_WORKER_LOG,JSON.stringify({label,args,pid:process.pid})+'\n');
if(label.startsWith('gate-')){
  const go=await new Promise(resolve=>{
    const conn=createConnection({host:'127.0.0.1',port:Number(process.env.SOLO_GATE_PORT)});
    let buf='';
    const stop=setTimeout(()=>conn.destroy(),650);
    conn.setEncoding('utf8');
    conn.on('connect',()=>conn.write(JSON.stringify({label,pid:process.pid})+'\n'));
    conn.on('data',b=>buf+=b);
    conn.on('error',()=>{});
    conn.on('close',()=>{clearTimeout(stop);resolve(buf==='GO\n');});
  });
  if(!go)process.exit(6);
}
if(label==='crash')process.exit(7);
console.log(label==='bad-result'?'{"kind":"not text"}':JSON.stringify(label+':'+JSON.stringify(args)));
