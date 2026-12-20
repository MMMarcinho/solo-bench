import {pathToFileURL} from 'node:url';
import {strict as a} from 'node:assert';
const [file,scenario,raw]=process.argv.slice(2);
const seed=Number(raw);
const {createDesk}=await import(pathToFileURL(file));
const grace=11+seed%23, X='扫描-'+seed, Y='另件-'+seed, Z='插队-'+seed;
function setup({beginEnds=false, stopEnds=false}={}) {
 let t=0, next=0;
 const timers=new Map(), listeners=new Set(), events=[], pending=new Map();
 const clock={
  setTimeout(fn,delay){const key=++next; timers.set(key,{fn,time:t+delay});return key;},
  clearTimeout(key){timers.delete(key);},
  step(ms){
   const end=t+ms;
   for(;;) {
    const q=[...timers].sort((a,b)=>a[1].time-b[1].time).find(([,e])=>e.time<=end);
    if(!q)break;
    if(next>50)throw new Error('Unexpected timer churn');
    const [id,e]=q; timers.delete(id); t=e.time;e.fn();
   }
   t=end;
  }
 };
 const settled=id=>{for(const f of [...listeners])f(id);};
 const device={
  onSettled(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  begin(id){events.push(['begin',id]);if(beginEnds)settled(id);},
  interrupt(id){events.push(['interrupt',id]);if(stopEnds)settled(id);
   return new Promise((res,rej)=>{pending.set(id,{res,rej});});},
  force(id){events.push(['force',id]);}
 };
 return {desk:createDesk(device,clock,grace),timers,listeners,settled,pending,clock,events};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const observe=p=>{
 const events=[];
 Promise.resolve(p).then(v=>events.push(v),()=>events.push('rejected'));
 return events;
};
const noForce=h=>a.equal(h.events.filter(x=>x[0]==='force').length,0);
const started=(h,id=X)=>a.equal(h.desk.start(id),true);
switch(scenario){
 case 'busy_until_terminal': {
  const h=setup();started(h);
  const got=observe(h.desk.stop());
  h.pending.get(X).res();
  h.settled(Y);
  await flush();
  a.deepEqual(got,[]);
  a.equal(h.desk.start(Z),false);
  a.deepEqual(h.events,[['begin',X],['interrupt',X]]);
  h.settled(X);
  await flush();
  a.deepEqual(got,['settled']);
  started(h,Y);noForce(h);break;
 }
 case 'deadline': {
  // A rejected ACK must not masquerade as a terminal event either.
  const h=setup();started(h);
  const got=observe(h.desk.stop());
  if(seed%2)h.pending.get(X).rej(new Error('no acknowledgement'));
  await flush();
  h.clock.step(grace-1);
  a.deepEqual(got,[]);noForce(h);
  a.equal(h.desk.start(Z),false);
  h.clock.step(1);
  await flush();
  a.deepEqual(got,['forced']);
  a.deepEqual(h.events,[['begin',X],['interrupt',X],['force',X]]);
  started(h,Y);break;
 }
 case 'deduplicate': {
  const h=setup();started(h);
  const first=observe(h.desk.stop());
  h.clock.step(grace-2);
  const second=observe(h.desk.stop());
  a.equal(h.events.filter(e=>e[0]==='interrupt').length,1);
  h.clock.step(2);
  await flush();
  a.deepEqual(first,['forced']);a.deepEqual(second,['forced']);
  break;
 }
 case 'cleanup': {
  const h=setup();
  a.deepEqual(await h.desk.stop(),'idle');
  started(h);
  h.settled(X);
  a.equal(h.listeners.size,0);
  started(h,Y);
  const got=observe(h.desk.stop());
  h.settled(Y);
  await flush();a.deepEqual(got,['settled']);
  a.equal(h.timers.size,0);a.equal(h.listeners.size,0);
  started(h,Z);
  h.pending.get(Y).res();
  h.settled(Y);h.clock.step(grace*2);
  await flush();
  a.equal(h.desk.start(X+'post'),false);
  noForce(h);
  const forced=observe(h.desk.stop());h.clock.step(grace);
  await flush();a.deepEqual(forced,['forced']);
  a.equal(h.timers.size,0);a.equal(h.listeners.size,0);
  break;
 }
 case 'synchronous': {
  const b=setup({beginEnds:true});started(b);started(b,Y);
  const h=setup({stopEnds:true});started(h);
  const got=observe(h.desk.stop());
  await flush();
  a.deepEqual(got,['settled']);a.equal(h.timers.size,0);
  h.clock.step(grace);noForce(h);started(h,Y);break;
 }
 default: throw new Error('unknown evaluator scenario');
}
console.log('scenario passed');
