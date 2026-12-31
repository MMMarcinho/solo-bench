import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
let db;
try {
  const [file,clock,...inputs]=process.argv.slice(2);
  if(!file||!fs.statSync(file).isFile()||!inputs.length||!/^\d+$/.test(clock)||Number(clock)>4102444800||inputs.some(i=>!/^[A-Za-z0-9_-]{1,64}$/.test(i))) throw Error('invalid arguments');
  const now=Number(clock);
  db=new DatabaseSync(file);db.exec('BEGIN IMMEDIATE');
  const get=db.prepare('SELECT runs,last_at FROM devices WHERE id=?');
  const update=db.prepare('UPDATE devices SET runs=runs+1,last_at=? WHERE id=?');
  const rows=[];
  for(const id of new Set(inputs)){
    const r=get.get(id);
    if(!r) rows.push({id,status:'missing',runs:null,last_at:null});
    else if(r.last_at!==null&&now-r.last_at<21600) rows.push({id,status:'cooldown',runs:r.runs,last_at:r.last_at});
    else {update.run(now,id);rows.push({id,status:'applied',runs:r.runs+1,last_at:now});}
  }
  db.exec('COMMIT');db.close();db=undefined;
  console.log(JSON.stringify(rows));
} catch(e){if(db){try{db.exec('ROLLBACK')}catch{} db.close()}console.error(e.message);process.exitCode=2;}
