import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=fs.readFileSync(new URL('../../../reference/64-atomic-bulletin/bulletin.mjs',import.meta.url),'utf8');
const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
const parts={
 'get-mutates':base.replace("if(command==='get')console.log(JSON.stringify(get(input)));","if(command==='get'){console.log(JSON.stringify(get(input)));db.prepare('UPDATE bulletins SET revision=revision+1 WHERE key=?').run(input);}"),
 'missing-get-mutates':base.replace("if(command==='get')console.log(JSON.stringify(get(input)));","if(command==='get'){const result=get(input);console.log(JSON.stringify(result));if(!result)db.prepare('INSERT INTO bulletins(key,message,revision) VALUES(?,?,1)').run(input,'Ghost read');}"),
 'swallowed-error':base.replace("db.exec('ROLLBACK');throw e;","db.exec('ROLLBACK');"),
 'ghost-create':base.replace("db.exec('BEGIN IMMEDIATE');","const preexisting=get(key); if(preexisting) db.exec('BEGIN IMMEDIATE');").replace("db.exec('COMMIT');","if(preexisting)db.exec('COMMIT');").replace("db.exec('ROLLBACK');throw e;","if(preexisting)db.exec('ROLLBACK');throw e;"),
 'metadata-outside':base.replace("  db.exec('BEGIN IMMEDIATE');\n  try {\n","").replace("  const id=db.prepare","  db.exec('BEGIN IMMEDIATE');\n  try {\n  const id=db.prepare"),
 'unrelated-delete':base.replace("db.exec('COMMIT');","db.prepare('DELETE FROM bulletin_zones WHERE bulletin_id<>?').run(id);db.exec('COMMIT');"),
};
for(const [n,s] of Object.entries(parts)){const d=path.join(out,n);fs.mkdirSync(d);fs.writeFileSync(path.join(d,'bulletin.mjs'),s);}
