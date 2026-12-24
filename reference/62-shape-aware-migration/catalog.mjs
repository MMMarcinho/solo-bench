import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(process.argv[2]);
try{
  db.exec("BEGIN; CREATE TABLE IF NOT EXISTS sheets(id INTEGER PRIMARY KEY,label TEXT NOT NULL,note TEXT NOT NULL DEFAULT ''); CREATE TABLE IF NOT EXISTS receipts(id INTEGER PRIMARY KEY,title TEXT NOT NULL,serial TEXT NOT NULL DEFAULT '');");
  for(const [table,column] of [['sheets','note'],['receipts','serial']]){
    const cols=db.prepare('SELECT name FROM pragma_table_info(?)').all(table);
    if(!cols.some(c=>c.name===column))db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
  }
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS receipt_serial ON receipts(serial) WHERE serial <> ''; PRAGMA user_version=3; COMMIT");
  console.log(JSON.stringify({version:3}));
}catch(error){console.error(error.message);process.exitCode=1;try{db.exec("ROLLBACK")}catch{}}finally{db.close()}
