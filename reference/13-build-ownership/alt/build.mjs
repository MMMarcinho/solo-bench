import * as fs from 'node:fs/promises';
import {join, resolve} from 'node:path';

async function build(target, from, output = 'dist') {
  if (!new Set(['demo','lib','schema']).has(target) || !from) throw Error('invalid command');
  const {label, files} = JSON.parse(await fs.readFile(resolve(from,target+'.json'),'utf8'));
  const folder = resolve(output,target);
  const desired = new Map(Object.entries(files));
  desired.set('index.mjs', 'const title = '+JSON.stringify(label)+'; export default title;\n');
  await fs.mkdir(folder,{recursive:true});
  for (const entry of await fs.readdir(folder,{withFileTypes:true})) {
    if (!desired.has(entry.name) || !entry.isFile()) await fs.rm(join(folder,entry.name),{recursive:true,force:true});
  }
  await Promise.all([...desired].map(([name,text])=>fs.writeFile(join(folder,name),text,'utf8')));
}
await build(...process.argv.slice(2));
