import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { isDeepStrictEqual } from 'node:util';
import { emptyCriterion, fingerprint, sha256 } from '../../shared/core.mjs';

const id = '33-rule-two-clocks';
const read = rel => JSON.parse(fs.readFileSync(new URL(rel,import.meta.url),'utf8'));
const rubric = read('../rubric.json'), task = read('../../../case/'+id+'/case.json');
const {values} = parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate = fs.realpathSync(values.candidate);
const output = path.resolve(values.output);
const initial = fingerprint(candidate).fingerprint;
const report = {
  schema_version:'1.0', case_id:id, task_version:task.task_version,
  grader_version:rubric.grader_version, candidate_fingerprint:initial,
  criteria:[], environment:{node:process.version,platform:process.platform}
};
fs.mkdirSync(output);
let temp;
const observations = [];
try {
  const configUrl = new URL('../private-scenario.json',import.meta.url);
  const seed = fs.existsSync(configUrl) ? read('../private-scenario.json')?.seed : 0;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 900000 ||
      (seed === 0 && fs.existsSync(configUrl))) throw Error('Invalid evaluator scenario seed');
  const preflight = spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:1500});
  if (preflight.status !== 0 || preflight.stdout !== 'ready') throw Error('Node subprocess unavailable');
  temp = fs.mkdtempSync(path.join(os.tmpdir(),'kiosk-archive-'));
  const day = n => seed+n;
  const tag = seed.toString(36);
  const east = 'bay-'+tag, west = 'bay-'+tag+'-west', absent = 'bay-'+tag+'-unknown';
  const row = (slug,scope,effective,recorded,value) => ({
    id:tag+'-'+slug,scope,effectiveDay:day(effective),recordedDay:day(recorded),value
  });
  const local = row('desk',east,1,1,'现场核验 '+tag);
  const future = row('slot',east,15,9,'按时段领取 '+tag);
  const late = row('mixed',east,12,22,'两种方式均可 '+tag);
  const correction = row('fixed',east,12,24,'现场优先 '+tag);
  const other = row('other',west,16,20,'延后开放 '+tag);
  const simple = [future,local];
  if (seed % 2) simple.reverse();
  const mixed = seed % 2 ? [correction,other,local,late,future,late] : [late,future,other,local,correction,late];
  const archive = (name,bytes) => {
    const file = path.join(temp,name);
    fs.writeFileSync(file,bytes);
    return file;
  };
  const normal = archive('intake.json',JSON.stringify(simple,null,2)+'\n');
  const only = archive('one-rule.json',JSON.stringify([local]));
  const revisions = archive('room archive.json',JSON.stringify(mixed,null,2)+'\n');
  const timeline = [local,late];
  const policy = archive('effective-policy.json',JSON.stringify([late,local,future]));
  const knowing = archive('historical.json',JSON.stringify(seed%2 ? timeline.reverse() : timeline));
  const tied = archive('corrections.json',JSON.stringify([late,correction,late]));
  const reorder = archive('duplicate-and-reordered.json',JSON.stringify([correction,late,late])+'\n');
  const bad = archive('invalid.json','{not json');
  const malformed = archive('invalid-row.json',JSON.stringify([local,{...other,effectiveDay:'1.5'}]));
  const wrongShape = archive('wrong-shape.json',JSON.stringify({rows:[local]}));
  const conflict = archive('collision-other-scope.json',JSON.stringify([...simple,other,{...other,value:'矛盾记录'}]));
  const twoBays = archive('neighbor bays.json',JSON.stringify([future,local,other]));
  const snapshot = () => Object.fromEntries(fs.readdirSync(temp).sort().map(name=>{
    const filename = path.join(temp,name), stat = fs.lstatSync(filename);
    return [name,stat.isFile() ? sha256(fs.readFileSync(filename)) : 'non-file'];
  }));
  const before = snapshot();
  const pair = r => r && {id:r.id,value:r.value};
  const group = new Map();
  function probe(criterion,name,file,scope,applies,known,expected,{reject=false}={}) {
    const result = spawnSync(process.execPath,[path.join(candidate,'kiosk.mjs'),'query',file,scope,String(applies),String(known)],{
      cwd:temp,env:{PATH:process.env.PATH??'',LANG:'C.UTF-8',TZ:'UTC'},encoding:'utf8',timeout:1800,maxBuffer:65536
    });
    if (result.error && !['ETIMEDOUT','ENOBUFS'].includes(result.error.code)) throw result.error;
    let parsed, valid = false;
    try { parsed=JSON.parse(result.stdout); valid=true; } catch {}
    const ok = !result.error && !result.signal &&
      (reject ? Number.isInteger(result.status) && result.status !== 0 && result.stdout===''
        : result.status===0 && valid && isDeepStrictEqual(parsed,expected));
    const list = group.get(criterion) ?? [];
    list.push(ok);
    group.set(criterion,list);
    observations.push({criterion,name,ok,expected:reject?'Non-zero with empty stdout':expected,
      observed:valid?parsed:undefined,status:result.status,signal:result.signal,error:result.error?.code});
    return ok;
  }
  const lookup = (criterion,name,file,scope,a,k,want) => probe(criterion,name,file,scope,day(a),day(k),pair(want));
  lookup('effective','announced but not effective',normal,east,14,23,local);
  lookup('effective','exact effective boundary',normal,east,15,23,future);
  lookup('effective','forecast with known announcement',normal,east,16,9,future);
  lookup('effective','late receipt for older effective rule',policy,east,16,25,future);

  lookup('knowledge','same effective day before late receipt',knowing,east,14,14,local);
  lookup('knowledge','same effective day at receipt boundary',knowing,east,14,22,late);
  lookup('knowledge','new rule not yet known',normal,east,16,8,local);
  lookup('knowledge','before first receipt',normal,east,14,0,null);

  lookup('corrections','before same-day correction received',tied,east,14,23,late);
  lookup('corrections','exact correction receipt cutoff',tied,east,14,24,correction);
  lookup('corrections','same record set reordered with duplicate',reorder,east,14,24,correction);

  lookup('scope','same dates but another scope',revisions,west,16,25,other);
  lookup('scope','scope not present',revisions,absent,30,30,null);
  lookup('scope','other scope does not supersede target',twoBays,east,17,30,future);

  // A crashing CLI is not a passing rejector. The control uses a valid, isolated input.
  const health = lookup('health','single record is queryable',only,east,12,23,local);
  for (const [name,file] of [['invalid JSON',bad],['invalid row in another scope',malformed],
    ['non-array archive',wrongShape],['conflicting triple in another scope',conflict],
    ['missing archive',path.join(temp,'missing.json')]]) {
    probe('invalid',name,file,east,day(14),day(23),null,{reject:true});
  }
  for (const [a,k] of [['-1',day(23)],['3.5',day(23)],[day(14),'1e5'],[1000001,day(23)]]) {
    probe('invalid','invalid query date',normal,east,a,k,null,{reject:true});
  }
  const preservation = isDeepStrictEqual(before,snapshot());
  group.set('read_only',[health,preservation]);
  observations.push({criterion:'read_only',name:'exact final input bytes and directory entries',ok:preservation});
  report.criteria = rubric.criteria.map(c=>{
    const pass = group.get(c.id)?.every(Boolean) && (c.id!=='invalid' || health);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],
      reason:pass?'Observed contract matched':'One or more CLI traces did not match the contract'};
  });
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({observations},null,2)+'\n');
} catch(e) {
  report.criteria = rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));
} finally {
  if (temp) fs.rmSync(temp,{recursive:true,force:true});
  if (fingerprint(candidate).fingerprint !== initial) report.criteria = rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode = report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
