import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(process.argv[2]);
try{
  db.exec("CREATE TABLE IF NOT EXISTS sheets(id INTEGER PRIMARY KEY,label TEXT NOT NULL); CREATE TABLE IF NOT EXISTS receipts(id INTEGER PRIMARY KEY,title TEXT NOT NULL)");
  const ensure=(table,col)=>{
    let missing=false;
    try{db.prepare(`SELECT "${col}" FROM ${table} LIMIT 0`).all();missing=!db.prepare(`PRAGMA table_info(${table})`).all().find(x=>x.name===col)}catch{missing=true}
    if(missing)db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
  };
  ensure('sheets','note');ensure('receipts','serial');
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS receipt_serial ON receipts(serial) WHERE length(serial)>0; PRAGMA user_version=3");
  console.log(JSON.stringify({version:3}));
}catch(e){console.error(e.message);process.exitCode=1}finally{db.close()}
