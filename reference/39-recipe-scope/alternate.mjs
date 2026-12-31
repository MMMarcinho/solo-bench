import fs from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
function read(folder,scope){
 if(!fs.existsSync(folder))return [];
 return fs.readdirSync(folder).flatMap(file=>file.endsWith('.json')?[{scope,...JSON.parse(fs.readFileSync(resolve(folder,file),'utf8'))}]:[]);
}
function main([op,name,provided]){
 const local=read('.recipes','project'), global=read(process.env.RECIPE_HOME,'personal');
 const pick=key=>local.find(x=>x.name===key)??global.find(x=>x.name===key);
 const output=({name,scope,stamp})=>({name,scope,stamp});
 if(op==='list')return [...new Set(local.concat(global).map(x=>x.name))].sort().map(x=>output(pick(x)));
 const chosen=pick(name);
 if(!chosen)throw new Error('unknown recipe: '+name);
 if(op==='inspect')return output(chosen);
 if(op!=='run')throw new Error('unknown command');
 const batch=provided??chosen.defaultBatch;
 if(!batch)throw new Error('missing batch');
 execFileSync(process.execPath,[process.env.RECIPE_WORKER,name,chosen.scope,chosen.stamp,batch],{stdio:'ignore'});
 return {...output(chosen),batch};
}
try{process.stdout.write(JSON.stringify(main(process.argv.slice(2)))+'\n');}catch(e){process.stderr.write(e.message+'\n');process.exitCode=1;}
