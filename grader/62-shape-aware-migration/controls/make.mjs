import fs from 'node:fs';
import path from 'node:path';
const src=fs.readFileSync(new URL('../../../reference/62-shape-aware-migration/catalog.mjs',import.meta.url),'utf8');
const out=process.argv[2];
const controls={
 'version-only':src.replace("if(!cols.some(c=>c.name===column))","if(db.prepare('PRAGMA user_version').get().user_version < (table==='sheets'?2:3))"),
 'no-index':src.replace("CREATE UNIQUE INDEX IF NOT EXISTS receipt_serial ON receipts(serial) WHERE serial <> ''; ",""),
 'full-index':src.replace(" WHERE serial <> ''",""),
 'erase-values':src.replace("PRAGMA user_version=3; COMMIT","UPDATE sheets SET note=''; UPDATE receipts SET serial=''; PRAGMA user_version=3; COMMIT"),
  'drop-old-constraint':src.replace("PRAGMA user_version=3; COMMIT","DROP INDEX IF EXISTS label_once; PRAGMA user_version=3; COMMIT"),
  'false-success':"import fs from 'node:fs'; if(fs.existsSync(process.argv[2])&&fs.statSync(process.argv[2]).isDirectory()){console.log('{ \"version\": 3 }'); console.error('error'); process.exit(1)}\n"+src,
 'skip-current':src.replace("if(!cols.some(c=>c.name===column))","if(db.prepare('PRAGMA user_version').get().user_version!==3&&!cols.some(c=>c.name===column))")
};
for(const [name,code] of Object.entries(controls)){const dir=path.join(out,name);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'catalog.mjs'),code)}
