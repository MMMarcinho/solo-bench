import fs from 'node:fs';
import path from 'node:path';
const [dir,mode]=process.argv.slice(2);
const source=fs.readFileSync(new URL('../../../reference/58-sealed-stream-reconcile/desk.mjs',import.meta.url),'utf8');
const variants={
  full_snapshot:source.replace('snapshot?x.text.slice(old.text.length):x.text','x.text'),
  no_seal:source.replace('if(old.sealed)return;',''),
  drop_final_contents:source.replace('for(const snapshot of x.snapshots)','for(const snapshot of [])'),
  guess_conflict:source.replace("if(snapshot&&!x.text.startsWith(old.text))","if(false)")
};
if(!(mode in variants))throw Error('unknown control');
if(variants[mode]===source)throw Error('unchanged control');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'desk.mjs'),variants[mode]);
