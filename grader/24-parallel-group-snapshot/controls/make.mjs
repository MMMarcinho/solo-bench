import fs from 'node:fs';
import path from 'node:path';
const [ref,root]=process.argv.slice(2), original=fs.readFileSync(ref,'utf8');
const edits={
  'serial':["await Promise.allSettled(s.parallel.map(child=>step(child,snapshot)))","await (async()=>{const settled=[]; for(const child of s.parallel) settled.push((await Promise.allSettled([step(child,snapshot)]))[0]); return settled;})()"],
  'public-key':["const plan=JSON.parse(await readFile(planPath,'utf8'));","const plan=JSON.parse(await readFile(planPath,'utf8'));\nif(!Object.hasOwn(plan.inputs,'zone')&&!Object.hasOwn(plan.inputs,'layer-one'))process.exit(9);"],
  'premature-commit':["const snapshot=new Map(vars);","const snapshot=vars;\n      for(const child of s.parallel)if('set' in child && typeof child.value==='string') vars.set(child.set,child.value);"],
};
for(const [name,[from,to]] of Object.entries(edits)){
  if(original.split(from).length!==2)throw Error('control edit must match once');
  const dest=path.join(root,name);
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,'workflow.mjs'),original.replace(from,to));
}
