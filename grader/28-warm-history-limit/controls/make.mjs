import fs from 'node:fs';
import path from 'node:path';
const [out]=process.argv.slice(2);
const id='28-warm-history-limit';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const ref=read('../../../reference/'+id+'/send.mjs');
const starter=read('../../../case/'+id+'/starter/send.mjs');
const controls={
  base:starter,
  'cache-only':starter.replace('history: warm','history: warm.slice(0, config.limit)'),
  'no-preference':ref.replace('preference: config.preference','preference: config.limit ? config.preference : ""'),
  'stale-public':ref.replace('archive.slice(0, config.limit)','["Ash 北","Slate","Ash 北","Glass"].slice(0, config.limit)'),
  'erase-archive':ref.replace('const res =','if (!config.limit) await (await import("node:fs/promises")).writeFile(path.join(folder,"archive.json"),"[]");\nconst res ='),
  ref,
  alt:read('../../../reference/'+id+'/alternate.mjs')
};
fs.mkdirSync(out);
for(const [name,src] of Object.entries(controls)){
  fs.mkdirSync(path.join(out,name));
  fs.writeFileSync(path.join(out,name,'send.mjs'),src);
}
