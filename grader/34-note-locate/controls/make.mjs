import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const control=path.dirname(fileURLToPath(import.meta.url));
const [mutation,output]=process.argv.slice(2);
const changes={
  index_pairs:["for(const row of data.notes){","for(const [i,n] of data.notes.entries()){\n    const row={...n,take:data.takes[i]?.id??null};"],
  one_per_take:["adjacency.get(row.take).push(note);","adjacency.set(row.take,[note]);"],
  title_only:["takes.get(id).classList.toggle('related',on);","takes.get(id).querySelector('h2').classList.toggle('related',on);"],
  hover_navigates:["()=>highlightGroup(row.take,true)","()=>{highlightGroup(row.take,true);center(row.take);}"],
  inert_preview:[null,'<style>[data-preview]{pointer-events:none}</style>'],
  wrong_locate:["()=>center(row.take)","()=>center(data.takes.find(t=>t.x<700).id)"],
  public_binding:["for(const row of data.notes){","for(const row of data.notes.map(n=>({...n,take:({'cue-j':'track-s','cue-k':'track-w','cue-p':'track-s'})[n.id]??null}))){"]
};
if(!Object.hasOwn(changes,mutation)||!output||fs.existsSync(output))throw Error('Supply mutation name and new output directory');
fs.cpSync(path.resolve(control,'../../../reference/34-note-locate'),output,{recursive:true});
const [before,after]=changes[mutation];
const file=path.join(output,before===null?'index.html':'interaction.mjs');
const input=fs.readFileSync(file,'utf8');
if(before!==null&&!input.includes(before))throw Error('Control patch anchor is missing');
fs.writeFileSync(file,before===null?input+'\n'+after+'\n':input.replace(before,after));
