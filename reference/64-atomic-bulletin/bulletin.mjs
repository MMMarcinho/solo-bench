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
  db.exec('BEGIN IMMEDIATE');
  try {
  db.prepare('INSERT INTO bulletins(key,message,revision) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET message=excluded.message,revision=revision+1').run(key,message);
  const id=db.prepare('SELECT id FROM bulletins WHERE key=?').get(key).id;
  db.prepare('DELETE FROM bulletin_zones WHERE bulletin_id=?').run(id);
  for(const zone of new Set(zones))db.prepare('INSERT INTO bulletin_zones(bulletin_id,zone) VALUES(?,?)').run(id,zone);
  db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e;}
  console.log(JSON.stringify(get(key)));
 }else throw Error('Unknown command');
}catch(e){console.error(e.message);process.exitCode=1;}finally{db?.close();}
