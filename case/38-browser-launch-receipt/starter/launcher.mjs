import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
try {
 const c=JSON.parse(readFileSync(process.argv[2],'utf8'));
 const f=c.override ?? c.managed.window;
 if(!f || !existsSync(f))throw Error('No executable');
 const child=spawnSync(process.execPath,[f,c.mode,c.job],{encoding:'utf8',timeout:1500});
 if(child.error || child.status!==0 || JSON.parse(child.stdout)?.ready!==true)throw Error('Launch failed');
 console.log(JSON.stringify({ready:true,source:c.override?'override':'managed'}));
}catch(e){console.error(e.message);process.exitCode=1}
