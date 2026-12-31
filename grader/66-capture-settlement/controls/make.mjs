// Reproducible targeted wrong candidates, output directory must be fresh.
import fs from 'node:fs';
import path from 'node:path';
const [primary, dest]=process.argv.slice(2), s=fs.readFileSync(primary,'utf8');
fs.mkdirSync(dest);
const variants=[
 ['swallow',"row.status='capture_error';row.error=e.message;","/* ignored */"],
 ['stopSoft','&&!step.continueOnError',''],
 ['truthy','captures[step.capture]=value;row.value=value;','if(value){captures[step.capture]=value;row.value=value;}'],
 ['exitCapture','else if(step.capture!==undefined)','if(step.capture!==undefined)'],
];
for(const [name,old,replacement] of variants){
 if(s.split(old).length!==2)throw Error('Reference pattern not unique: '+name);
 fs.mkdirSync(path.join(dest,name));fs.writeFileSync(path.join(dest,name,'workflow.mjs'),s.replace(old,replacement));
}
