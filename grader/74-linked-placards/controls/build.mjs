// Generate isolated faulty controls from the public reference; never give to candidates.
import fs from 'node:fs';
import path from 'node:path';
const dest=process.argv[2];
const ref=fs.readFileSync(new URL('../../../reference/74-linked-placards/placards.mjs',import.meta.url),'utf8');
const edits={
 'empty-title':['p.override??d.title','p.override||d.title'],
 'dangling-delete':["if(state.placements.some(p=>p.definition===cmd.id))fail('referenced');","// faulty: ignores live references"],
 'live-archive':['requireRow(state.archives,cmd.archive).rows','(requireRow(state.archives,cmd.archive),materialize())'],
 'partial-backup':['result.backup=state','result.backup={...state,archives:[]}'],
 'same-name-key':["old=find(state.definitions,cmd.id)","old=state.definitions.find(d=>d.title===cmd.title)"]
};
for(const [name,[from,to]] of Object.entries(edits)){
 if(!ref.includes(from))throw Error(name+' lost mutation target');
 const dir=path.join(dest,name);fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'placards.mjs'),ref.replace(from,to));
}
