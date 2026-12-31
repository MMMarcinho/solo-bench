export function openStream(worker,{timeoutMs}){
 let serial=0,ended;const outstanding=new Map();
 function stop(cause){if(ended)return;ended=cause;for(const item of outstanding.values()){clearTimeout(item.timer);item.reject(Error(cause))}outstanding.clear();worker.terminate()}
 function message(m){
  if(ended)return;
  if(!m||typeof m!=='object'||!Number.isSafeInteger(m.id)||m.id<=0||Object.hasOwn(m,'value')===Object.hasOwn(m,'error')||Object.hasOwn(m,'error')&&typeof m.error!=='string'){stop('transport');return}
  const item=outstanding.get(m.id);if(!item)return;outstanding.delete(m.id);clearTimeout(item.timer);
  if(Object.hasOwn(m,'error'))item.reject(Error(m.error));else item.resolve(m.value)
 }
 worker.on('message',message);for(const event of ['error','messageerror','exit'])worker.on(event,()=>stop('transport'));
 return {submit(payload){if(ended)return Promise.reject(Error(ended));const id=++serial;return new Promise((resolve,reject)=>{outstanding.set(id,{resolve,reject,timer:setTimeout(()=>stop('timeout'),timeoutMs)});try{worker.postMessage({id,payload})}catch{stop('transport')}})},close(){stop('closed')}};
}
