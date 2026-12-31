import fs from 'node:fs';
import {resolve,dirname} from 'node:path';
const table=resolve(process.argv[2]), read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const panels=read(table).records.map(row=>{
  const panel=read(resolve(dirname(table),row.link));
  return {id:panel.id??row.id, enabled:panel.defaultEnabled,message:panel.message};
});
console.log(JSON.stringify(panels));
