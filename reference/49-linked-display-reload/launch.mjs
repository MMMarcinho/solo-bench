import fs from 'node:fs';
import {resolve,dirname} from 'node:path';
const table=resolve(process.argv[2]), read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
try {
  const panels=read(table).records.map(row=>{
    const panel=read(resolve(dirname(table),row.link));
    return {id:row.id,enabled:row.enabled??panel.defaultEnabled,message:panel.message};
  });
  console.log(JSON.stringify(panels));
} catch { process.exitCode=1; }
