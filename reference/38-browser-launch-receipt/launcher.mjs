import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
try {
 const c=JSON.parse(readFileSync(process.argv[2],'utf8'));
 const choices=c.override!==null?[[c.override,'override']]:
   [[c.managed[c.mode],'managed'],...c.system.map(p=>[p,'system'])];
 const selected=choices.find(([p])=>p!==null&&existsSync(p));
 if(!selected)throw Error('No executable');
 const [f,source]=selected;
 const child=spawnSync(process.execPath,[f,c.mode,c.job],{encoding:'utf8',timeout:1500});
 if(child.error || child.status!==0)throw Error('Launch failed');
 const ack=JSON.parse(child.stdout);
 if(ack?.ready!==true)throw Error('Missing ready receipt');
 console.log(JSON.stringify({ready:true,source}));
}catch(e){console.error(e.message);process.exitCode=1}
