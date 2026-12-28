import {DatabaseSync} from 'node:sqlite';
try{
 const a=process.argv.slice(2);
 if(a.length!==3||!a[0]||!a[2]||!['--ids','--label'].includes(a[1]))throw Error('Expected one mode');
 const [file,mode,arg]=a;
 let targets;
 if(mode==='--ids'){
 targets=arg.split(',').map(v=>{if(!/^[0-9]+$/.test(v)||+v<1||+v>2147483647)throw Error('Bad id');return +v});
 }
 const db=new DatabaseSync(file);
 db.exec('PRAGMA foreign_keys=ON; BEGIN');
 try{
 if(!targets)targets=[db.prepare('SELECT id FROM items WHERE label=?').get(arg)?.id??null];
 const result=targets.map(id=>{
  if(id===null)return {id,label:null,status:'missing'};
  const row=db.prepare('SELECT label FROM items WHERE id=?').get(id);
  if(!row)return {id,label:null,status:'missing'};
  db.prepare('DELETE FROM links WHERE item_id=?').run(id);
  const removed=db.prepare('DELETE FROM items WHERE id=? RETURNING label').get(id);
  return {id,label:removed.label,status:'removed'};
 });
 db.exec('COMMIT');console.log(JSON.stringify({results:result}));
 }catch(e){db.exec('ROLLBACK');throw e}finally{db.close()}
}catch(e){console.error(e.message);process.exitCode=1}
