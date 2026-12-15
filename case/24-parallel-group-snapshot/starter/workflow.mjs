import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve} from 'node:path';
const [planPath,workerPath] = process.argv.slice(2);
const plan=JSON.parse(await readFile(planPath,'utf8'));
const run=promisify(execFile);
const vars=new Map(Object.entries(plan.inputs));
function evaluate(x,view){
  if(typeof x==='string')return x;
  if(!view.has(x.from))throw {status:'error',reason:'missing',key:x.from};
  return view.get(x.from);
}
async function step(s,view){
  if('set' in s)return [s.set,evaluate(s.value,view)];
  const args=s.args.map(x=>evaluate(x,view));
  try {
    const r=await run(process.execPath,[resolve(workerPath),s.run,JSON.stringify(args)]);
    const value=JSON.parse(r.stdout);
    if(typeof value!=='string')throw Error('not text');
    return [s.save,value];
  } catch { throw {status:'error',reason:'worker'}; }
}
try {
  for(const s of plan.steps){
    if(s.parallel){
      await Promise.all(s.parallel.map(async child=>{
        if ('set' in child) { vars.set(child.set,evaluate(child.value,vars)); return; }
        const [key,value]=await step(child,vars);
        vars.set(key,value);
      }));
    } else { const [key,value]=await step(s,vars); vars.set(key,value); }
  }
  console.log(JSON.stringify({status:'ok',values:Object.fromEntries(vars)}));
} catch (error) {
  console.log(JSON.stringify(error));
  process.exitCode=1;
}
