import {DatabaseSync} from 'node:sqlite';
const [cmd,file,json]=process.argv.slice(2);
const connection=new DatabaseSync(file);
try {
 if(cmd==='state'){
   const rows=connection.prepare('SELECT * FROM albums ORDER BY id ASC').all();
   process.stdout.write(JSON.stringify(rows)+'\n');
 }else if(cmd==='select'){
   const {room,tags,limit,record,receipt}=JSON.parse(json);
   const matches=connection.prepare(`SELECT a.id, a.priority - 2*a.shown AS score FROM albums a
      WHERE a.room=? OR EXISTS(SELECT 1 FROM album_tags t JOIN json_each(?) j ON j.value=t.tag WHERE t.album_id=a.id)
      ORDER BY score DESC, a.id ASC LIMIT ?`).all(room,JSON.stringify(tags),limit);
   if(record&&matches.length){
      connection.prepare('UPDATE albums SET shown=shown+1,last_shown=? WHERE id IN (SELECT value FROM json_each(?))').run(receipt,JSON.stringify(matches.map(m=>m.id)));
   }
   process.stdout.write(JSON.stringify(matches)+'\n');
 }else throw Error('Unknown operation');
}finally{connection.close()}
