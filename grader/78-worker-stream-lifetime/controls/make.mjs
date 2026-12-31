import fs from 'node:fs';
const base=fs.readFileSync(new URL('../../../reference/78-worker-stream-lifetime/client.mjs',import.meta.url),'utf8');
const modes={
 localTimeout:base.replace("setTimeout(()=>stop('timeout'),timeoutMs)","setTimeout(()=>{outstanding.delete(id);reject(Error('timeout'))},timeoutMs)"),
 repeatedStop:base.replace('if(ended)return;ended=cause','ended=cause'),
 ignoreInvalid:base.replace("stop('transport');return}", "return}"),
 firstInQueue:base.replace('const item=outstanding.get(m.id);','const item=outstanding.values().next().value;'),
 revive:base.replace("if(ended)return Promise.reject(Error(ended));",""),
};
if(!modes[process.argv[2]])throw Error('unknown control');fs.writeFileSync(process.argv[3],modes[process.argv[2]]);
