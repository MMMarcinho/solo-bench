import fs from 'node:fs';
const args=process.argv.slice(2), json=args.at(-1)==='--json';
if(json)args.pop();
try {
  const [cmd,q]=args;
  if(!((cmd==='all'&&args.length===1)||(cmd==='find'&&args.length===2&&q.trim())))throw Error('Invalid command or query');
  const rows=JSON.parse(fs.readFileSync(process.env.CATALOG_FILE,'utf8'));
  if(!Array.isArray(rows)||!rows.every(r=>r&&typeof r.label==='string'&&typeof r.code==='string'))throw Error('Invalid catalogue');
  const found=cmd==='all'?rows:rows.filter(r=>r.label.toLowerCase().includes(q.trim().toLowerCase()));
  if(json&&(!rows.length||found.length))console.log(JSON.stringify(found));
  else if(!found.length)console.log('No matching equipment.');
  else for(const row of found)console.log(row.code+'	'+row.label);
} catch(e) {
  console.error('Catalogue error: '+e.message);
  process.exitCode=1;
}
