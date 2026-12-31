import fs from 'node:fs';
export function load(file){return JSON.parse(fs.readFileSync(file,'utf8'));}
export function commit(file,id,from,to){
 const state=load(file), item=state.items.find(i=>i.id===id);
 if(!item||item.stage!==from||!['inspection','shelf'].includes(to))throw Error('invalid write');
 if(process.env.REFUSE_SHELF==='1'&&to==='shelf')throw Error('shelf write refused');
 item.stage=to;
 state.receipts.push({id,from,to,label:item.labels[to]});
 fs.writeFileSync(file+'.swap',JSON.stringify(state));
 fs.renameSync(file+'.swap',file);
}
