import fs from 'node:fs';
import path from 'node:path';
const [source,output]=process.argv.slice(2);
const code=fs.readFileSync(source,'utf8');
const variants={
  trim:code.replace("parts.join('\\n')","parts.join('\\n').trim()"),
  ignorePhase:code.replace("req.phase!==e.phase","false"),
  noReplay:code.replace("req.used.has(item.key)","false"),
  coercion:code.replace("!item.choices.every(x=>typeof x==='string')","false"),
  consumeEmpty:code.replace("req.used.add(item.key);","").replace("if(text)rows.push","if(text)req.used.add(item.key);\n      if(text)rows.push"),
  sharedState:code.replace("export function project(events){\n  const opened=new Map(),rows=[];","const opened=new Map();\nexport function project(events){\n  const rows=[];")
};
for(const [name,source] of Object.entries(variants)){
  if(source===code)throw Error('Unchanged mutant: '+name);
  const dir=path.join(output,name);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'projection.mjs'),source);
}
