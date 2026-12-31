import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const [planPath,receiptPath]=process.argv.slice(2);
const steps=JSON.parse(fs.readFileSync(planPath,'utf8')).steps;
const captures=Object.create(null), results=[];
let stopped=false;
for(const step of steps){
  const row={id:step.id,status:'skipped',exitCode:null,stdout:'',stderr:'',error:null};
  if(!stopped){
    const child=spawnSync(process.execPath,[step.script,...step.args],{encoding:'utf8',env:{...process.env,WORKFLOW_CAPTURES:JSON.stringify(captures)}});
    Object.assign(row,{exitCode:child.status,stdout:child.stdout??'',stderr:child.stderr??'',status:'ok'});
    if(child.status!==0){row.status='process_error';row.error='Process did not succeed';}
    else if(step.capture!==undefined){
      try{const value=JSON.parse(row.stdout);captures[step.capture]=value;row.value=value;}
      catch(e){captures[step.capture]=row.stdout;row.value=row.stdout;}
    }
    if(row.status!=='ok'&&!step.continueOnError)stopped=true;
  }
  results.push(row);
}
const receipt={success:!stopped,captures,steps:results};
fs.writeFileSync(receiptPath,JSON.stringify(receipt)+'\n');
process.stdout.write(JSON.stringify(receipt)+'\n');
process.exitCode=stopped?1:0;
