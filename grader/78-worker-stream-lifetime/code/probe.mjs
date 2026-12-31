import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const [{openStream},seed]=[await import(pathToFileURL(process.argv[2])),Number(process.argv[3])];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const workerURL=new URL('./worker.mjs',import.meta.url);
const ok=v=>({ok:true,value:v}),err=e=>({ok:false,error:e});
function observe(fn,p){try{return Promise.resolve(fn(p)).then(ok,e=>err(e?.message))}catch(e){return Promise.resolve({threw:e?.message})}}
async function bounded(p){let timer;try{return await Promise.race([p,new Promise((_,rej)=>timer=setTimeout(()=>rej(Error('probe settlement deadline')),1200))])}finally{clearTimeout(timer)}}
async function scenario(fn,timeoutMs=360){
 const worker=new Worker(workerURL); await once(worker,'online');
 let stops=0,sends=[],throwSend=false;
 let nativeTerminate=worker.terminate.bind(worker),nativePost=worker.postMessage.bind(worker);
 worker.terminate=()=>{stops++;return nativeTerminate()};
 worker.postMessage=m=>{sends.push(structuredClone(m));if(throwSend)throw Error('injected send failure');nativePost(m)};
 // Prevent unrelated uncaught error from the fixture when a faulty candidate omits its listener.
 worker.on('error',()=>{});
 let c;
 try{c=openStream(worker,{timeoutMs});const claim=p=>observe(p=>c.submit(p),p);
 await fn({worker,claim,c,sends,stops:()=>stops,failNext:()=>{throwSend=true}});
 }finally{try{c?.close()}catch{}await nativeTerminate().catch(()=>{})}
}
async function rejectAll(ps,reason){for(const p of ps)assert.deepEqual(await bounded(p),err(reason))}
const checks={};
async function test(id,fn){try{await fn();checks[id]={ok:true}}catch(e){checks[id]={ok:false,reason:e.message?.slice(0,500)}}}
const val='sample-'+seed, hold={op:'hold'};
await test('correlation',()=>scenario(async({claim,sends,stops})=>{
 const inputs=[{op:'echo',value:val,delay:80},{op:'echo',value:seed%2===0?false:0,delay:2},{op:'logic',value:'unsupported-'+seed,delay:15},{op:'echo',value:null,delay:10}]; const rotation=seed%4; inputs.push(...inputs.splice(0,rotation));
 const order=[];const pending=inputs.map((p,i)=>claim(p).then(v=>{order.push(i);return v}));
 assert.deepEqual(await bounded(Promise.all(pending)),inputs.map(p=>p.op==='logic'?err(p.value):ok(p.value)));
 assert.notEqual(order[0],inputs.findIndex(p=>p.delay===80));assert.deepEqual(sends.map(m=>m.payload),inputs);assert.equal(new Set(sends.map(m=>m.id)).size,4);assert(sends.every(m=>Number.isSafeInteger(m.id)&&m.id>0));
 assert.deepEqual(await bounded(claim({op:'append',value:val})),ok([val]));assert.deepEqual(await bounded(claim({op:'append',value:'x'})),ok([val,'x']));assert.equal(stops(),0);
}));
await test('timeout',()=>scenario(async({claim,sends,stops})=>{
 const t=Date.now(),times=[];const mark=p=>p.then(v=>{times.push(Date.now());return v});const a=mark(claim(hold));await delay(95+seed%20);const b=mark(claim(hold));
 assert.deepEqual(await bounded(claim({op:'echo',value:val})),ok(val));await rejectAll([a,b],'timeout');
 assert(Date.now()-t<320,'first request timeout must reject all');assert(Math.abs(times[1]-times[0])<35,'all pending settle together');assert.equal(stops(),1);
 const count=sends.length;await rejectAll([claim(hold)],'timeout');assert.equal(sends.length,count);
},220));
await test('close',()=>scenario(async({claim,c,sends,stops})=>{
 const a=claim(hold),b=claim(hold);c.close();c.close();
 await rejectAll([a,b],'closed');assert.equal(stops(),1);const n=sends.length;await rejectAll([claim(hold)],'closed');assert.equal(sends.length,n);
}));
await test('transport',async()=>{
 const faults=['crash','exit','bad','bad-type','bad-id','missing','post-throw','messageerror'];faults.push(...faults.splice(0,seed%faults.length));for(const op of faults){
  await scenario(async({claim,c,sends,stops,failNext,worker})=>{
   const a=claim(hold);if(op==='post-throw')failNext();
   const b=claim(op==='messageerror'?hold:{op});if(op==='messageerror')worker.emit('messageerror',new Error('fixture messageerror'));
   await rejectAll([a,b],'transport');assert.equal(stops(),1,op);c.close();assert.equal(stops(),1,op);let n=sends.length;await rejectAll([claim(hold)],'transport');assert.equal(sends.length,n);
  })
 }
});
await test('late',()=>scenario(async({claim,c,sends,stops,worker})=>{
 const old=claim({op:'echo',value:val});assert.deepEqual(await bounded(old),ok(val));const a=claim(hold);let id=sends[1].id;
 worker.emit('message',{id:sends[0].id,value:'duplicate'});worker.emit('message',{id:9999999,value:'unknown'});
 let settled=false;a.then(()=>settled=true);await delay(20);assert.equal(settled,false);
 c.close();worker.emit('message',{id,value:'too late'});await rejectAll([a],'closed');worker.emit('messageerror',Error('late'));const n=sends.length;await rejectAll([claim(hold)],'closed');assert.equal(sends.length,n);assert.equal(stops(),1);
}));
console.log(JSON.stringify(checks));
