import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,copyFileSync,existsSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const [repo,base] = process.argv.slice(2);
function git(args,env=process.env){return execFileSync('git',['-C',repo,...args],{env,maxBuffer:16*1024*1024});}
const temp=mkdtempSync(join(tmpdir(),'exhibit-index-'));
const index=join(temp,'index');
const env={...process.env,GIT_INDEX_FILE:index};
try {
 git(['rev-parse','--verify',base+'^{commit}']);
 const actual=resolve(repo,git(['rev-parse','--git-path','index']).toString().trim());
 if(existsSync(actual))copyFileSync(actual,index);else git(['read-tree','HEAD'],env);
 const listed=(args)=>git(args).toString().split('\0').filter(Boolean);
 const tracked=[...new Set([...listed(['ls-tree','-r','--name-only','-z',base]),...listed(['ls-tree','-r','--name-only','-z','HEAD']),...listed(['ls-files','-z'])])];
 const files=tracked.filter(p=>existsSync(join(repo,p))&&statSync(join(repo,p)).isFile());
 git(['add','-A','--','.'],env);
 if(files.length)git(['--literal-pathspecs','add','-f','--',...files],env);
 const patch=git(['diff','--cached','--binary','--no-ext-diff','--no-textconv',base,'--'],env);
 git(['add','-A']);
 process.stdout.write(patch);
} catch { process.exitCode=1; }
finally { rmSync(temp,{recursive:true,force:true}); }
