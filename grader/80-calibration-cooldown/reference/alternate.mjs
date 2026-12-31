import {DatabaseSync} from 'node:sqlite';
import {statSync} from 'node:fs';
let db;
try{
  const [file,time,...ids]=process.argv.slice(2);
  if(!ids.length||!/^\d+$/.test(time)||Number(time)>4102444800||!ids.every(x=>/^[A-Za-z0-9_-]{1,64}$/.test(x))||!statSync(file).isFile()) throw new Error('invalid arguments');
  const clock=Number(time);
  db=new DatabaseSync(file);db.exec('BEGIN');
  const requested=ids.filter((x,i)=>ids.indexOf(x)===i);
  const previous=new Map(db.prepare('SELECT id,runs,last_at FROM devices').all().map(x=>[x.id,x]));
  const change=db.prepare('UPDATE devices SET last_at=?, runs=? WHERE id=?');
  const result=requested.map(id=>{
    const old=previous.get(id);
    if(old===undefined) return {id,status:'missing',runs:null,last_at:null};
    if(old.last_at===null||old.last_at<=clock-21600){
      change.run(clock,old.runs+1,id);return {id,status:'applied',runs:old.runs+1,last_at:clock};
    }
    return {id,status:'cooldown',runs:old.runs,last_at:old.last_at};
  });
  db.exec('COMMIT');db.close();db=undefined;
  process.stdout.write(JSON.stringify(result)+'\n');
}catch(error){if(db){try{db.exec('ROLLBACK')}catch{}db.close()}console.error(String(error));process.exitCode=2;}
