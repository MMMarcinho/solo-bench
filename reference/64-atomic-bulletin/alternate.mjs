import {DatabaseSync} from 'node:sqlite';
const [command,filename,input]=process.argv.slice(2);
let db;
try {
 db=new DatabaseSync(filename); db.exec('PRAGMA foreign_keys=ON');
 function get(key){
  const r=db.prepare('SELECT * FROM bulletins WHERE key=?').get(key);
  if(!r)return null;
  return {key:r.key,message:r.message,revision:r.revision,zones:db.prepare('SELECT zone FROM bulletin_zones WHERE bulletin_id=? ORDER BY zone').all(r.id).map(x=>x.zone)};
 }
 if(command==='get')console.log(JSON.stringify(get(input)));
 else if(command==='put'){
  const {key,message,zones}=JSON.parse(input);
  if(typeof key!=='string'||!key||typeof message!=='string'||!message||!Array.isArray(zones)||zones.some(z=>typeof z!=='string'||!z))throw Error('Invalid bulletin');
  db.exec('SAVEPOINT replace_notice');
  try {
  const old=db.prepare('SELECT id FROM bulletins WHERE key=?').get(key);
  let id;
  if(old){id=old.id;db.prepare('UPDATE bulletins SET message=?,revision=revision+1 WHERE id=?').run(message,id);}
  else id=db.prepare('INSERT INTO bulletins(key,message,revision) VALUES(?,?,1)').run(key,message).lastInsertRowid;
  db.prepare('DELETE FROM bulletin_zones WHERE bulletin_id=?').run(id);
  const insert=db.prepare('INSERT INTO bulletin_zones(bulletin_id,zone) VALUES(?,?)');
  for(const zone of new Set(zones))insert.run(id,zone);
  db.exec('RELEASE replace_notice');
  }catch(e){db.exec('ROLLBACK TO replace_notice; RELEASE replace_notice');throw e;}
  console.log(JSON.stringify(get(key)));
 }else throw Error('Unknown command');
}catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
