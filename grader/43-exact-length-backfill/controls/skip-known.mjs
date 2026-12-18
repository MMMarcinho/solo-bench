import fs from 'node:fs';
import {measure} from './meter.mjs';
const [verb,x,title,body,keys]=process.argv.slice(2);
const file=process.env.LABEL_FILE;
const db=JSON.parse(fs.readFileSync(file,'utf8'));
const units=r=>measure([r.title,r.body,...r.keywords].filter(x=>x!=='').join(' '));
if(verb==='show')console.log(JSON.stringify(db));
else{
 if(verb==='measure'){
  db.enabled=x==='on';
  for(const r of db.rows)r.units=db.enabled?(r.units||units(r)):0;
 }else if(verb==='revise'){
  const r=db.rows.find(r=>r.id===x);
  Object.assign(r,{title,body,keywords:JSON.parse(keys)});
  r.units=db.enabled?units(r):0;
 }else throw Error('Unknown operation');
 fs.writeFileSync(file,JSON.stringify(db));
}
