import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,copyFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const [repo,base] = process.argv.slice(2);
function git(args,env=process.env){return execFileSync('git',['-C',repo,...args],{env,maxBuffer:16*1024*1024});}
try { process.stdout.write(git(['diff','--binary','HEAD','--'])); }
catch { process.exitCode=1; }
