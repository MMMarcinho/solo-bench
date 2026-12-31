import {DatabaseSync} from 'node:sqlite';
function args(a){
 const [file,mode,value,...rest]=a;
 if(!file||rest.length||!value||!['--ids','--label'].includes(mode))throw Error('Expected one target mode');
 if(mode==='--label')return /^\d+$/.test(value)?{file,ids:[Number(value)]}:{file,label:value};
 const ids=value.split(',');
 if(ids.some(x=>!/^\d+$/.test(x)||Number(x)<1||Number(x)>2147483647))throw Error('Invalid ID list');
 return {file,ids:ids.map(Number)};
}
try{
 const {file,label,ids}=args(process.argv.slice(2));const db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON');
 try{
 const find=db.prepare('SELECT id,label FROM items WHERE id=?'), byLabel=db.prepare('SELECT id,label FROM items WHERE label=? COLLATE NOCASE');
 const targets=ids??[byLabel.get(label)?.id??null];const results=[];
 db.exec('BEGIN');
 try{
 for(const id of targets){
   const item=id===null?null:find.get(id);
   if(!item){results.push({id,label:null,status:'missing'});continue}
   db.prepare('DELETE FROM links WHERE item_id=?').run(id);db.prepare('DELETE FROM items WHERE id=?').run(id);
   results.push({id,label:item.label,status:'removed'});
 }
 db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 console.log(JSON.stringify({results}));
 }finally{db.close()}
}catch(e){console.error(e.message);process.exitCode=1}
