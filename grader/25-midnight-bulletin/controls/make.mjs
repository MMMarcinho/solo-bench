import fs from 'node:fs';
import path from 'node:path';
const [reference,root]=process.argv.slice(2);
const src=fs.readFileSync(reference,'utf8');
const controls={
  'mount-only':[['timer=setTimeout(refresh,Math.max(10,next.getTime()-now.getTime()+25));',''],["document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});",""]],
  'no-visibility':[["document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});",""]],
  'elapsed-days':[['ordinal(now)-ordinal(stamp)','Math.floor((now-stamp)/86400000)']],
  'fixed-day':[['let timer;','let timer, first=true;'],['next.setHours(24,0,0,0);','if(first){next.setHours(24,0,0,0);first=false;}else next.setTime(now.getTime()+86400000);']],
  'recreate-time':[['for(const {time,stamp,h} of nodes){','for(const node of nodes){ const {time,stamp,h}=node;'],['time.textContent=prefix+h;','const copy=time.cloneNode(false);copy.textContent=prefix+h;time.replaceWith(copy);node.time=copy;']],
  'same-zone-only':[['const ordinal=date=>Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())/86400000;','const ordinal=date=>Math.floor((date.getTime()+8*3600000)/86400000);']]
};
fs.mkdirSync(root,{recursive:true});
for(const [name,edits] of Object.entries(controls)){
  let value=src;
  for(const [before,after] of edits){
    if(value.split(before).length!==2)throw Error('Cannot uniquely mutate '+name);
    value=value.replace(before,after);
  }
  const folder=path.join(root,name);
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder,'bulletin.mjs'),value);
}
