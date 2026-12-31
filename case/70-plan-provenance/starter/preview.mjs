import fs from 'node:fs';
const ops=JSON.parse(fs.readFileSync(process.argv[2],'utf8')), known={sample:new Map(),setting:new Map(),step:new Map()}, result=[];
for(const op of ops)for(const s of op.members??[op]){for(const kind of ["sample","setting"])for(const n of s[kind]??[])known[kind].set(n,s.id);known.step.set(s.id,s.id);}
for(const op of ops){
  const steps=op.members??[op],group=op.members?op.id:null;
  for(const s of steps){
    const sources=(s.reads??[]).map(r=>({...r,owner:known[r.kind].get(r.name)??null}));
    result.push({id:s.id,group,sources,dependencies:[...new Set(sources.map(r=>r.owner).filter(x=>x!==null))]});
  }

}
console.log(JSON.stringify(result));
