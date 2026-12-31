export function openStream(worker,{timeoutMs}){
 let id=0;const waiting=new Map();
 worker.on('message',m=>{const p=waiting.get(m?.id);if(!p)return;waiting.delete(m.id);clearTimeout(p.timer);if('error' in m)p.reject(Error(m.error));else p.resolve(m.value)});
 return {submit(payload){return new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{waiting.delete(n);reject(Error('timeout'))},timeoutMs);waiting.set(n,{resolve,reject,timer});worker.postMessage({id:n,payload})})},close(){worker.terminate()}};
}
