import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const [repo,file]=process.argv.slice(2);
const {revision,target,paths}=JSON.parse(fs.readFileSync(file));
function git(...args){return spawnSync('git',['-C',repo,...args],{encoding:'utf8'});}
const resolved=git('rev-parse','--verify',target+'^{commit}');
const ancestry=git('merge-base','--is-ancestor',revision,target).status===0;
const files=paths.map(path=>({path,matches:ancestry}));
console.log(JSON.stringify({target:resolved.stdout.trim()||null,ancestry,files,complete:ancestry}));
