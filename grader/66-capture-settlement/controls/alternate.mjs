import {readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
const [plan, dest]=process.argv.slice(2);
const {steps}=JSON.parse(await readFile(plan,'utf8'));
let captures={},success=true;
const rows=[];
for(const {id,script,args,capture,continueOnError=false} of steps){
  if(!success){rows.push({id,status:'skipped',exitCode:null,stdout:'',stderr:'',error:null});continue;}
  const observation=await new Promise(resolve=>execFile(process.execPath,[script,...args],{env:{...process.env,WORKFLOW_CAPTURES:JSON.stringify(captures)}},(err,stdout,stderr)=>resolve({err,stdout,stderr})));
  const {err,stdout,stderr}=observation;
  let result={id,status:'ok',exitCode:err?err.code:0,stdout,stderr,error:null};
  if(err){result={...result,status:'process_error',error:'Command failure'};}
  else if(capture!==undefined){
    let parsed;
    try{parsed=JSON.parse(stdout);}
    catch(e){result={...result,status:'capture_error',error:'Invalid output'};}
    if(result.status==='ok'){captures={...captures,[capture]:parsed};result.value=parsed;}
  }
  rows.push(result);
  if(result.status!=='ok'&&!continueOnError)success=false;
}
const report={success,captures,steps:rows};await writeFile(dest,JSON.stringify(report));
console.log(JSON.stringify(report));process.exitCode=Number(!success);
