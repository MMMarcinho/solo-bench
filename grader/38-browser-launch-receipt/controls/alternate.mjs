import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const stop=message=>{console.error(message);process.exit(1)};
let c;
try {c=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))} catch {stop('Invalid configuration')}
let chosen, source;
if(c.override!==null){chosen=c.override;source='override'}
else if(c.managed[c.mode] && fs.existsSync(c.managed[c.mode])){chosen=c.managed[c.mode];source='managed'}
else {for(const entry of c.system){if(fs.existsSync(entry)){chosen=entry;source='system';break}}}
if(!chosen || !fs.existsSync(chosen))stop('No executable');
const p=spawnSync(process.execPath,[chosen,c.mode,c.job],{encoding:'utf8',timeout:1500});
if(p.status!==0||p.error)stop('Process did not start cleanly');
let ready;
try{ready=JSON.parse(p.stdout)}catch{stop('Invalid readiness response')}
if(ready?.ready!==true)stop('Not ready');
process.stdout.write(JSON.stringify({ready:true,source})+'\n');
