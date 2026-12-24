import fs from 'node:fs';
import path from 'node:path';
const [out]=process.argv.slice(2);
const src=fs.readFileSync(new URL('../../../reference/61-optional-journal-relay/run.mjs',import.meta.url),'utf8');
const variants={
  retry_worker:src.replace('import {spawn}','import {spawn,spawnSync}').replace('await chain;', "await chain; if(failed)spawnSync(process.execPath,[worker,...args],{stdio:'ignore'});"),
  reordered:src.replace('body:line','body:JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(line)).reverse()))'),
  silent:src.replace("if(url==='-')return;",'return;'),
  keep_sending:src.replace('if(failed)return;',''),
  wrong_exit:src.replace('process.exitCode=code;','process.exitCode=failed?1:code;'),
  no_warning:src.replace("if(failed)process.stderr.write('journal unavailable\\n');",''),
  defer_all:src.replace('let failed=false, chain=Promise.resolve(), tail=\'\';',"let release; const barrier=new Promise(r=>release=r); let failed=false, chain=barrier, tail='';").replace('await chain;','release(); await chain;')
};
for(const [k,v] of Object.entries(variants)){
  if(v===src)throw Error('control did not change source: '+k);
  fs.mkdirSync(path.join(out,k),{recursive:true});
  fs.writeFileSync(path.join(out,k,'run.mjs'),v);
}
