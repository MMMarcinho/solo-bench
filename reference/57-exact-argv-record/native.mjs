import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
function validate(argv) {
  if(argv.shift()!=='put')throw Error('expected put');
  const parsed=parseArgs({args:argv,options:{rank:{type:'string',multiple:true},zone:{type:'string',multiple:true}},allowPositionals:true,strict:true,tokens:true});
  // parseArgs treats unknown flags as errors; it retains tokens so duplicates can be rejected.
  const {values,positionals,tokens}=parsed;
  if(positionals.length!==2 || !positionals.every(s=>s.trim()))throw Error('exactly two nonempty arguments required');
  const term=tokens.find(t=>t.kind==='option-terminator')?.index??Infinity;
  if(tokens.some(t=>(t.kind==='option'&&!['--rank','--zone'].includes(t.rawName))||(t.kind==='positional'&&t.index<term&&t.value.startsWith('-'))))throw Error('unknown option');
  const one=(name,def)=>{
    const entries=values[name];
    if(entries===undefined)return def;
    if(entries.length!==1||!entries[0].trim()||entries[0].startsWith('-'))throw Error('invalid or duplicate '+name);
    return entries[0];
  };
  const rank=one('rank','3');
  if(rank.length!==1||!/^[1-5]$/.test(rank))throw Error('bad rank');
  return {key:positionals[0], note:positionals[1], rank:Number(rank),zone:one('zone','general')};
}
try {
  const row=validate(process.argv.slice(2));
  const db=process.env.REGISTER_STORE;
  if(!db)throw Error('missing store');
  const data=existsSync(db)?JSON.parse(readFileSync(db,'utf8')):[];
  const found=data.some(x=>x.key===row.key);
  const next=found?data.map(x=>x.key===row.key?row:x):[...data,row];
  writeFileSync(db,JSON.stringify(next)+'\n');
  console.log(JSON.stringify(row));
} catch(error){console.error(error.message);process.exitCode=1}
