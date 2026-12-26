import {DatabaseSync} from 'node:sqlite';
const [op,path,arg]=process.argv.slice(2),db=new DatabaseSync(path);
try{
 if(op==='state') console.log(JSON.stringify(db.prepare('SELECT * FROM albums ORDER BY id').all()));
 else if(op==='select'){
  const q=JSON.parse(arg); if(q.record) db.prepare('UPDATE albums SET shown=shown+1,last_shown=? WHERE room=?').run(q.receipt,q.room); const all=db.prepare('SELECT * FROM albums').all(),tags=db.prepare('SELECT * FROM album_tags').all();
  const selected=all.filter(r=>r.room===q.room||tags.some(t=>t.album_id===r.id&&q.tags.includes(t.tag))).map(r=>({id:r.id,score:r.priority-2*r.shown})).sort((a,b)=>b.score-a.score||a.id-b.id).slice(0,q.limit);
  if(q.record&&selected.length){const update=db.prepare('UPDATE albums SET shown=shown+1,last_shown=? WHERE id=?');db.exec('BEGIN');try{for(const x of selected)update.run(q.receipt,x.id);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
  console.log(JSON.stringify(selected));
 }else throw Error('Unknown operation');
}finally{db.close()}
