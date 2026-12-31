import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
function rows(path,scope) {
  let files;
  try{files=readdirSync(path)}catch(e){if(e.code==='ENOENT')return [];throw e;}
  return files.filter(f=>f.endsWith('.json')).map(f=>({...JSON.parse(readFileSync(join(path,f),'utf8')),scope}));
}
const view=({name,scope,stamp})=>({name,scope,stamp});
function run(){
 const [verb,key,batch]=process.argv.slice(2);
 const personal=rows(process.env.RECIPE_HOME,'personal'),project=rows('.recipes','project');
 const selected=new Map([...personal,...project].map(r=>[r.name,r]));
 if(verb==='list')return [...selected.keys()].sort().map(k=>view(selected.get(k)));
 const winner=selected.get(key); const recipe=verb==='run' && !batch && !winner?.defaultBatch ? personal.find(r=>r.name===key)??winner : winner;
 if(!recipe)throw Error('unknown recipe: '+key);
 if(verb==='inspect')return view(recipe);
 if(verb!=='run')throw Error('unknown command');
 const value=batch??recipe.defaultBatch;
 if(!value)throw Error('missing batch');
 const child=spawnSync(process.execPath,[process.env.RECIPE_WORKER,key,recipe.scope,recipe.stamp,value],{stdio:'ignore'});
 if(child.status!==0)throw Error('worker failed');
 return {...view(recipe),batch:value};
}
try{console.log(JSON.stringify(run()))}catch(e){console.error(e.message);process.exitCode=1}
