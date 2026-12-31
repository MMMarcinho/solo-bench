import {spawnSync,execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
export const ids=['committed','mixed','working','noop','preserve'];
export function check(candidate,seed){
 const root=fs.mkdtempSync(path.join(tmpdir(),'handoff-'));
 const env={PATH:process.env.PATH,HOME:root,GIT_CONFIG_NOSYSTEM:'1',GIT_AUTHOR_NAME:'Fixture',GIT_AUTHOR_EMAIL:'fixture@example.test',GIT_COMMITTER_NAME:'Fixture',GIT_COMMITTER_EMAIL:'fixture@example.test'};
 const git=(repo,...args)=>execFileSync('git',['-C',repo,...args],{env,stdio:['ignore','pipe','pipe']});
 const entries=(repo,sub='')=>Object.fromEntries(fs.readdirSync(path.join(repo,sub),{withFileTypes:true}).filter(e=>!['.git','scratch.tmp'].includes(e.name)).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
  const rel=path.join(sub,e.name);return e.isDirectory()?Object.entries(entries(repo,rel)):[[rel,fs.readFileSync(path.join(repo,rel)).toString('base64')]];
 }));
 const scenario=(name,change)=>{
  const repo=path.join(root,name),replay=repo+'-replay';fs.mkdirSync(repo);
  const a='label '+seed+'.txt',b='plate '+seed+'.bin',d='old '+seed+'.txt';
  const write=(f,v)=>fs.writeFileSync(path.join(repo,f),v);
  git(repo,'init','-q');git(repo,'config','core.autocrlf','false');
  write('.gitignore','scratch.tmp\nignored-*.tmp\n');write(a,'start '+seed+'\n');write(b,Buffer.from([0,14,seed%256,255]));write(d,'retire\n');
  write('ignored-tracked.tmp','existing tracked artifact\n');git(repo,'add','-f','--','ignored-tracked.tmp');
  const commit=()=>{git(repo,'add','-A');git(repo,'commit','-qm','fixture');};
  commit();const base=git(repo,'rev-parse','HEAD').toString().trim();
  const head=()=>git(repo,'rev-parse','HEAD').toString();
  const index=()=>fs.readFileSync(path.join(repo,'.git/index')).toString('base64');
  const remove=f=>fs.unlinkSync(path.join(repo,f));
  write('scratch.tmp','excluded');
  change({a,b,d,write,remove,commit,stage:f=>git(repo,'add','--',f),force:f=>git(repo,'add','-f','--',f),unstageFile:f=>git(repo,'rm','--cached','--',f)});
  const beforeHead=head(),beforeIndex=index(),expected=JSON.stringify(entries(repo));
  const result=spawnSync(process.execPath,[path.join(candidate,'export.mjs'),repo,base],{env,cwd:root,timeout:2500,maxBuffer:1024*1024});
  const invalid=name==='noop'?spawnSync(process.execPath,[path.join(candidate,'export.mjs'),repo,'0'.repeat(base.length)],{env,cwd:root,timeout:2500,maxBuffer:1024*1024}):null;
  const failureOK=!invalid||(Number.isInteger(invalid.status)&&invalid.status!==0&&invalid.stdout.length===0);
  const preserved=failureOK&&beforeHead===head()&&beforeIndex===index()&&expected===JSON.stringify(entries(repo))&&fs.readFileSync(path.join(repo,'scratch.tmp'),'utf8')==='excluded';
  git(root,'clone','-q','--no-local',repo,replay);git(replay,'checkout','--detach','-q',base);
  let applied=false;
  if(result.status===0){
   let ok=true;
   if(result.stdout.length){const p=path.join(root,name+'.patch');fs.writeFileSync(p,result.stdout);try{git(replay,'apply','--',p);}catch{ok=false;}}
   applied=ok&&expected===JSON.stringify(entries(replay))&&!fs.existsSync(path.join(replay,'scratch.tmp'))&&(name!=='noop'||result.stdout.length===0);
  }
  return {applied,preserved,exit:result.status,patchBytes:result.stdout?.length??0};
 };
 try{
  const observed={
   committed:scenario('committed',({write,a,commit})=>{write(a,'edition '+seed+'\n');commit();}),
   mixed:scenario('mixed',({write,remove,a,b,d,commit,stage,force,unstageFile})=>{write(a,'first edit\n');write('ignored-transient.tmp','committed then deleted\n');force('ignored-transient.tmp');commit();remove(d);remove('ignored-transient.tmp');commit();unstageFile('ignored-tracked.tmp');remove('ignored-tracked.tmp');write('ignored-tracked.tmp','recreated tracked artifact\n');write(a,'staged\n');stage(a);write(a,'final '+seed+'\n');write(b,Buffer.from([0,5,seed%256,9,255]));write('added '+seed+'.txt','new\n');}),
   working:scenario('working',({write,remove,a,d,stage})=>{write(a,'staged only\n');stage(a);remove(d);write('untracked '+seed,'also included\n');}),
   noop:scenario('noop',({write,a,commit})=>{write(a,'temporary edition\n');commit();write(a,'start '+seed+'\n');commit();})
  };
  return {observed,checks:{...Object.fromEntries(Object.entries(observed).map(([k,r])=>[k,r.applied])),preserve:Object.values(observed).every(r=>r.preserved)}};
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
