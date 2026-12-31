import {readFileSync} from 'node:fs';
const doc=JSON.parse(readFileSync(process.argv[2]));
const excluded=new Map();
for(const a of doc.annotations){
 const {scope,recordId,revision,partId}=a;
 if(a.origin!=='host-note'||[scope,recordId,revision,partId].some(v=>typeof v!=='string'||!v))continue;
 const key=JSON.stringify([scope,recordId,revision]);
 if(!excluded.has(key))excluded.set(key,new Set());
 excluded.get(key).add(partId);
}
const output=[];
for(const row of doc.records){
 if(row.scope!==doc.scope)continue;
 const omit=excluded.get(JSON.stringify([row.scope,row.id,row.revision]))??new Set();
 output.push({revision:row.revision,id:row.id,raw:row.parts.map(x=>x.text).join(''),display:row.parts.filter(x=>!omit.has(x.id)).map(x=>x.text).join('')});
}
console.log(JSON.stringify(output));
