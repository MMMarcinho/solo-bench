import fs from 'node:fs';
import path from 'node:path';
const [reference,root]=process.argv.slice(2);
const original=fs.readFileSync(reference,'utf8');
const controls={
  'replay-empty': [["if(record?.state!=='intent'){","if(record?.state!=='intent'||!fs.existsSync(path.join(root,'receipts',key+'.json'))){"]],
  'stop-prepared': [["if(record?.state==='settled')","if(record?.state==='prepared')return review();\n  if(record?.state==='settled')"]],
  'forget-settlement': [["if(record?.state==='settled')return done(record.value);","if(record?.state==='settled'&&!fs.existsSync(path.join(root,'receipts',key+'.json')))return review();\n  if(record?.state==='settled')return done(record.value);"]],
  'ignore-binding': [["receipt?.key!==key||receipt.digest!==digest||receipt.state!=='complete'","receipt?.state!=='complete'"]],
  'public-prefix': [["const record=read(journal);","if(!key.startsWith('catalog-'))return review();\n  const record=read(journal);"]]
};
fs.mkdirSync(root,{recursive:true});
for(const [name,edits] of Object.entries(controls)){
  let text=original;
  for(const [needle,replace] of edits){
    if(text.split(needle).length!==2)throw Error('Control should mutate exactly once: '+name);
    text=text.replace(needle,replace);
  }
  const dir=path.join(root,name);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,'host.mjs'),text);
}
