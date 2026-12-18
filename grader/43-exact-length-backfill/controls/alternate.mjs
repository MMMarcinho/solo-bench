import {readFileSync,writeFileSync} from 'node:fs';
import {measure} from './meter.mjs';
const [cmd,arg,...fields]=process.argv.slice(2);
const p=process.env.LABEL_FILE, old=JSON.parse(readFileSync(p,'utf8'));
if(cmd==='show')process.stdout.write(JSON.stringify(old));
else{
 const enabled=cmd==='revise'?old.enabled:arg==='on';
 const rows=old.rows.map(row=>{
  if(cmd==='revise'&&row.id!==arg)return row;
  let result={...row};
  if(cmd==='revise')[result.title,result.body,result.keywords]=[fields[0],fields[1],JSON.parse(fields[2])];
  let line='';
  for(const part of [result.title,result.body,...result.keywords])if(part!=='')line+=(line?' ':'')+part;
  return {...result,units:enabled?measure(line):0};
 });
 writeFileSync(p,JSON.stringify({...old,enabled,rows}));
}
