import {spawn} from 'node:child_process';
import readline from 'node:readline';
const [url,worker,...args]=process.argv.slice(2);
const child=spawn(process.execPath,[worker,...args],{stdio:['ignore','pipe','pipe']});
child.stderr.pipe(process.stderr,{end:false});
const done=new Promise(resolve=>child.once('close',resolve));
try {
  for await (const line of readline.createInterface({input:child.stdout})) {
    if(url!=='-'){
      const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:line});
      if(!res.ok) throw Error('journal unavailable');
    }
    process.stdout.write(line+'\n');
  }
  process.exitCode=await done;
} catch {
  child.kill();
  await done;
  process.stderr.write('journal unavailable\n');
  process.exitCode=1;
}
