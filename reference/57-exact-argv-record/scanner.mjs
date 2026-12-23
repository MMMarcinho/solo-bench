import fs from 'node:fs';
const reject=()=>{throw Error('Invalid registration arguments')};
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
function parse([verb,...args]){
  if(verb!=='put')reject();
  let literal=false;
  const record={rank:3,zone:'general'},positionals=[],used=new Set;
  for (let i=0;i<args.length;i++) {
    const tok=args[i];
    if(literal){positionals.push(tok);continue}
    if(tok==='--'){literal=true;continue}
    if(!tok.startsWith('-')){positionals.push(tok);continue}
    const match=/^--(rank|zone)(?:=(.*))?$/su.exec(tok);
    if(!match||match[0]!==tok||used.has(match[1]))reject();
    const name=match[1],val=match[2]===undefined?args[++i]:match[2];
    if(!nonempty(val)||val.startsWith('-'))reject();
    if(name==='rank'&&(val.length!==1||!/^[1-5]$/.test(val)))reject();
    record[name]=name==='rank'?Number(val):val;
    used.add(name);
  }
  if(positionals.length!==2||!positionals.every(nonempty))reject();
  return {key:positionals[0],note:positionals[1],...record};
}
try{
  const record=parse(process.argv.slice(2)),file=process.env.REGISTER_STORE;
  if(!file)reject();
  const rows=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
  const index=rows.findIndex(row=>row.key===record.key);
  if(index<0)rows.push(record);else rows[index]=record;
  fs.writeFileSync(file,JSON.stringify(rows,null,2)+'\n');
  process.stdout.write(JSON.stringify(record)+'\n');
}catch(e){process.stderr.write(e.message+'\n');process.exitCode=1}
