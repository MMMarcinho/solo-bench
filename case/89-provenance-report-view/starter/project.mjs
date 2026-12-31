import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
console.log(JSON.stringify(data.records.filter(r=>r.scope===data.scope).map(r=>{
 const display=r.parts.filter(p=>!p.text.startsWith('【备注】')).map(p=>p.text).join('');
 return {id:r.id,revision:r.revision,display,raw:display};
})));
