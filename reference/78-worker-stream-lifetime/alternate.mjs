export function openStream(worker,{timeoutMs}){
 let seq=1,reason=null;const jobs=[];
 function halt(why){if(reason!==null)return;reason=why;while(jobs.length){const j=jobs.pop();j.fail(why)}worker.terminate()}
 const legal=r=>r!==null&&typeof r==='object'&&Number.isSafeInteger(r.id)&&r.id>0&&(Object.hasOwn(r,'value')!==Object.hasOwn(r,'error'))&&(!Object.hasOwn(r,'error')||typeof r.error==='string');
 worker.on('message',r=>{if(reason!==null)return;if(!legal(r)){halt('transport');return}const pos=jobs.findIndex(j=>j.id===r.id);if(pos<0)return;const [job]=jobs.splice(pos,1);Object.hasOwn(r,'value')?job.success(r.value):job.fail(r.error)});
 for(const e of ['exit','error','messageerror'])worker.on(e,()=>halt('transport'));
 return {submit(payload){return new Promise((resolve,reject)=>{if(reason!==null){reject(new Error(reason));return}const id=seq++;const tick=setTimeout(halt,timeoutMs,'timeout');jobs.push({id,success(v){clearTimeout(tick);resolve(v)},fail(e){clearTimeout(tick);reject(new Error(e))}});try{worker.postMessage({id,payload})}catch{halt('transport')}})},close(){halt('closed')}};
}
