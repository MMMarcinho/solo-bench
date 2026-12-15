import fs from 'node:fs';
import path from 'node:path';
const [source,target]=process.argv.slice(2);
const template=fs.readFileSync(path.join(source,'follow.mjs'),'utf8');
const mutations={
  'group-identity':["sent(row){target=row;update();}","sent(row){if(target?.dataset.replyGroup===row.dataset.replyGroup)return;target=row;update();}"],
  'instant':["if(!raf)raf=requestAnimationFrame(step);","area.scrollTop=goal();"],
  'ignore-growth':["growth:update","growth(){}"],
  'ignore-wheel':["if(event.deltaY>=0)return;","if(event.deltaY!==Infinity)return;"],
  'never-reclaim':["sent(row){target=row;update();}","sent(row){if(area.dataset.scrollingStopped)return;target=row;update();}"],
  'public-prefix':["sent(row){target=row;update();}","sent(row){if(!row.dataset.record.startsWith('sent-'))return;target=row;update();}"],
};
fs.mkdirSync(target,{recursive:true});
for(const [id,[needle,replacement]] of Object.entries(mutations)){
  const to=path.join(target,id);
  if(template.split(needle).length!==2)throw Error('Mutation did not hit exactly once');
  fs.cpSync(source,to,{recursive:true});
  let text=template.replace(needle,replacement);
  if(id==='never-reclaim')text=text.replace('target=null;', "target=null;area.dataset.scrollingStopped='1';");
  fs.writeFileSync(path.join(to,'follow.mjs'),text);
}
