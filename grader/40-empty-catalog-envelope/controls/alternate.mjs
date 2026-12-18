import {readFileSync} from 'node:fs';
function main([verb,...tokens]) {
 const machine=tokens.at(-1)==='--json';
 const params=machine?tokens.slice(0,-1):tokens;
 if(verb!=='all'&&verb!=='find'||(verb==='all'?params.length!==0:params.length!==1||!params[0].trim()))throw Error('arguments');
 const data=JSON.parse(readFileSync(process.env.CATALOG_FILE,'utf8'));
 if(!Array.isArray(data))throw Error('invalid catalogue');
 const output=[];
 for(const row of data){
   if(!row||typeof row.code!=='string'||typeof row.label!=='string')throw Error('invalid item');
   if(verb==='all'||row.label.toLowerCase().indexOf(params[0].trim().toLowerCase())>=0)output.push(row);
 }
 const out=machine?JSON.stringify(output):output.map(({code,label})=>[code,label].join('	')).join('\n')||'No matching equipment.';
 process.stdout.write(out+'\n');
}
try{ main(process.argv.slice(2)); }catch(e){ process.stderr.write(e.message+'\n'); process.exitCode=1; }
