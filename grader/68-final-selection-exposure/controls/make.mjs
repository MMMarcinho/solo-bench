import fs from 'node:fs';import path from 'node:path';
const [ref,out]=process.argv.slice(2),src=fs.readFileSync(ref,'utf8');
const variants={
 'direct-only':src.replace('||tags.some(t=>t.album_id===r.id&&q.tags.includes(t.tag))',''),
 'all-touch':src.replace('for(const x of selected)update.run(q.receipt,x.id)','for(const x of all.filter(r=>r.room===q.room||tags.some(t=>t.album_id===r.id&&q.tags.includes(t.tag))))update.run(q.receipt,x.id)'),
 'overlap-twice':src.replace('for(const x of selected)update.run(q.receipt,x.id)','for(const x of selected){update.run(q.receipt,x.id);if(all.find(r=>r.id===x.id).room===q.room&&tags.some(t=>t.album_id===x.id&&q.tags.includes(t.tag)))update.run(q.receipt,x.id)}'),
 'readonly-writes':src.replace('if(q.record&&selected.length)','if(selected.length)'),
 'state-writes':src.replace("if(op==='state') console.log","if(op==='state') {db.exec('UPDATE albums SET shown=shown+1');console.log").replace("ORDER BY id').all()));","ORDER BY id').all()));}"),
 'prelimit':src.replace('.map(r=>({id:r.id,score:r.priority-2*r.shown}))','.slice(0,q.limit).map(r=>({id:r.id,score:r.priority-2*r.shown}))')
};for(const [name,s] of Object.entries(variants)){if(s===src)throw Error(name);const p=path.join(out,name);fs.mkdirSync(p,{recursive:true});fs.writeFileSync(path.join(p,'catalog.mjs'),s)}
