import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(process.argv[2]);
try{
  db.exec("CREATE TABLE IF NOT EXISTS sheets(id INTEGER PRIMARY KEY,label TEXT NOT NULL,note TEXT NOT NULL DEFAULT ''); CREATE TABLE IF NOT EXISTS receipts(id INTEGER PRIMARY KEY,title TEXT NOT NULL,serial TEXT NOT NULL DEFAULT '');");
  const version=db.prepare('PRAGMA user_version').get().user_version;
  if(version<2)db.exec("ALTER TABLE sheets ADD COLUMN note TEXT NOT NULL DEFAULT ''");
  if(version<3)db.exec("ALTER TABLE receipts ADD COLUMN serial TEXT NOT NULL DEFAULT ''");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS receipt_serial ON receipts(serial) WHERE serial <> ''; PRAGMA user_version=3");
  console.log(JSON.stringify({version:3}));
}catch(error){console.error(error.message);process.exitCode=1}finally{db.close()}
