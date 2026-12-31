import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const [repo,q]=process.argv.slice(2);
const v=JSON.parse(fs.readFileSync(q));
const run=(...a)=>execFileSync('git',['-C',repo,...a],{stdio:['ignore','pipe','ignore'],maxBuffer:20*1024*1024});
let result={target:null,ancestry:null,files:[],complete:null};
try{result.target=run('rev-parse','--verify',v.target+'^{commit}').toString().trim();}catch{}
function inventory(sha){
 const rows=run('ls-tree','-r','-z',sha).toString().split('\0').filter(Boolean);
 const data=new Map();
 for(const row of rows){
  const i=row.indexOf('\t');const [mode,type,hash]=row.slice(0,i).split(' ');
  if(type==='blob'&&mode.startsWith('100'))data.set(row.slice(i+1),hash);
 }
 return data;
}
if(result.target){
 const ancestor=run('rev-list',result.target).toString().trim().split('\n').includes(v.revision);
 const a=inventory(v.revision),b=inventory(result.target);
 result.ancestry=ancestor;
 result.files=v.paths.map(path=>({path,matches:b.has(path)&&a.get(path)===b.get(path)}));
 result.complete=result.files.every(r=>r.matches);
}
console.log(JSON.stringify(result));
