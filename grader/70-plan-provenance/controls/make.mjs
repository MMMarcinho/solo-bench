import fs from 'node:fs';
const [src,out,kind]=process.argv.slice(2);let s=fs.readFileSync(src,'utf8');
if(kind==='namespace')s=s.replace('for(const n of s[kind]??[])known[kind].set(n,s.id)','for(const n of s[kind]??[]){known.sample.set(n,s.id);known.setting.set(n,s.id)}');
else if(kind==='eager-group')s=s.replace('dependencies:[...new Set(sources.map(r=>r.owner).filter(x=>x!==null))]});','dependencies:[...new Set(sources.map(r=>r.owner).filter(x=>x!==null))]});\n    for(const kind of ["sample","setting"])for(const n of s[kind]??[])known[kind].set(n,s.id);known.step.set(s.id,s.id);');
else if(kind==='repeat-edges')s=s.replace('[...new Set(sources.map(r=>r.owner).filter(x=>x!==null))]','sources.map(r=>r.owner).filter(x=>x!==null)');
else if(kind==='writes')s+='\nfs.writeFileSync("plan.json","[]");\n';
else throw Error('unknown control');
fs.writeFileSync(out,s);
