import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
try {
  const [file,clock,...ids]=process.argv.slice(2);
  if(!file||!fs.existsSync(file)||!ids.length||!/^\d+$/.test(clock)||Number(clock)>4102444800||ids.some(i=>!/^[A-Za-z0-9_-]{1,64}$/.test(i))) throw Error('invalid arguments');
  const now=Number(clock);
  const db=new DatabaseSync(file);
  const get=db.prepare('SELECT runs,last_at FROM devices WHERE id=?');
  const put=db.prepare('UPDATE devices SET runs=runs+1,last_at=? WHERE id=?');
  const rows=[];
  for(const id of ids){
    const r=get.get(id);
    if(!r) rows.push({id,status:'missing',runs:null,last_at:null});
    else {put.run(now,id);rows.push({id,status:'applied',runs:r.runs+1,last_at:now});}
  }
  db.close(); console.log(JSON.stringify(rows));
} catch(e){console.error(e.message);process.exitCode=2;}
