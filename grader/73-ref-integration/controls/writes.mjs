import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const [repo,request]=process.argv.slice(2);
const {revision,target,paths}=JSON.parse(fs.readFileSync(request,'utf8'));
function git(...args){return spawnSync('git',['-C',repo,...args],{env:{...process.env,GIT_OPTIONAL_LOCKS:'0'},encoding:'utf8'});}
const resolved=git('rev-parse','--verify','--end-of-options',target+'^{commit}');
if(resolved.status!==0){console.log(JSON.stringify({target:null,ancestry:null,files:[],complete:null}));process.exit(0);}
const sha=resolved.stdout.trim();
git('config','fixture.touched','yes');
function blob(commit,p){
 const r=git('ls-tree','-z',commit,'--',':(literal)'+p);
 const entry=r.stdout.split('\0')[0];
 const m=/^100[0-7]{3} blob ([0-9a-f]+)\t/.exec(entry);
 return r.status===0&&m?m[1]:null;
}
const ancestry=git('merge-base','--is-ancestor',revision,sha).status===0;
const files=paths.map(p=>({path:p,matches:blob(revision,p)===blob(sha,p)&&blob(sha,p)!==null}));
console.log(JSON.stringify({target:sha,ancestry,files,complete:files.every(x=>x.matches)}));
