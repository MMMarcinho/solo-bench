import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {fingerprint} from '../core.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const envFor=locale=>({...process.env,LANG:locale,LC_ALL:locale});
const core=new URL('../core.mjs',import.meta.url).href;

function inLocale(candidate,locale){
 const run=spawnSync(process.execPath,['--input-type=module','-e',
  `import {fingerprint} from ${JSON.stringify(core)};
   console.log(JSON.stringify({locale:Intl.DateTimeFormat().resolvedOptions().locale,...fingerprint(process.argv[1])}));`,candidate],
  {cwd:root,env:envFor(locale),encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 return JSON.parse(run.stdout);
}
function mixedFiles(dir){
 fs.writeFileSync(path.join(dir,'z.txt'),'last');
 fs.writeFileSync(path.join(dir,'ä.txt'),'accent');
 fs.writeFileSync(path.join(dir,'中.txt'),'han');
 fs.mkdirSync(path.join(dir,'資料'));
 fs.writeFileSync(path.join(dir,'資料','alpha.txt'),'nested');
}
test('candidate fingerprint is identical across independent process locales',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'solo-fp-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 mixedFiles(dir);
 const en=inLocale(dir,'en_US.UTF-8');
 const sv=inLocale(dir,'sv_SE.UTF-8');
 const zh=inLocale(dir,'zh_CN.UTF-8');
 assert.notEqual(en.locale,sv.locale);
 assert.notEqual(en.locale,zh.locale);
 assert.equal(sv.fingerprint,en.fingerprint);
 assert.equal(zh.fingerprint,en.fingerprint);
 assert.deepEqual(Object.keys(sv.files),Object.keys(en.files));
 assert.deepEqual(Object.keys(zh.files),Object.keys(en.files));
 fs.writeFileSync(path.join(dir,'ä.txt'),'changed');
 assert.notEqual(fingerprint(dir).fingerprint,en.fingerprint);
});

test('real grader launcher and adapter agree for mixed-language candidate paths',t=>{
 const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'solo-fp-run-'));
 t.after(()=>fs.rmSync(scratch,{recursive:true,force:true}));
 const id='88-authoritative-archive';
 const candidate=path.join(scratch,'candidate');
 const output=path.join(scratch,'output');
 fs.cpSync(path.join(root,'case',id,'starter'),candidate,{recursive:true});
 fs.copyFileSync(path.join(root,'reference',id,'upgrade.mjs'),path.join(candidate,'upgrade.mjs'));
 mixedFiles(candidate);
 const run=spawnSync(process.execPath,[path.join(root,'grader/run.mjs'),'--case',id,'--mode','code','--candidate',candidate,'--output',output],
  {cwd:root,env:envFor('sv_SE.UTF-8'),encoding:'utf8',timeout:45000});
 assert.equal(run.status,0,run.stderr+'\n'+run.stdout);
 const launcher=JSON.parse(fs.readFileSync(path.join(output,'result.json')));
 const adapter=JSON.parse(fs.readFileSync(path.join(output,'code','result.json')));
 assert.equal(launcher.candidate_fingerprint,adapter.candidate_fingerprint);
 assert.equal(launcher.score.final_score,100);
 assert.equal(launcher.candidate_unchanged_during_grading,true);
});
