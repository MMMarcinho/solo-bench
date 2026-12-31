import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';

const id='57-exact-argv-record';
const load=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=load('../rubric.json'), task=load('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const original=fs.realpathSync(values.candidate),out=path.resolve(values.output);
const frozen=fingerprint(original);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:frozen.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(out);
let temp;
try {
  const config=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(config)?load('../private-scenario.json').seed:216;
  if(!Number.isSafeInteger(seed)||seed<1||seed>99999999)throw Error('Invalid evaluator scenario');
  const ready=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
  if(ready.status!==0||ready.stdout!=='ready')throw Error('Node subprocess unavailable');
  const h=createHash('sha256').update(String(seed)).digest('hex').slice(0,9);
  const rank=1+seed%5,other=1+(seed+2)%5;
  const label='Bin '+h+' 沿线',remark='  核查 '+h+' --zone  east  ',zone='  Hall '+h+' β  ';
  const row=(key,note,rank=3,zone='general')=>({key,note,rank,zone});
  const anchor=row('fixed-'+h,'existing note',5,'buffer'),victim=row('hold-'+h,'keep bytes',2,'storage');
  const existing=[anchor,victim];
  const raw=JSON.stringify(existing,null,4)+' \n\n';
  const reorder=(arr,n)=>arr.slice(n%arr.length).concat(arr.slice(0,n%arr.length));
  temp=fs.mkdtempSync(path.join(os.tmpdir(),'register-eval-'));
  const app=path.join(temp,'candidate');fs.mkdirSync(app);
  for(const name of Object.keys(frozen.files)) {
    const d=path.join(app,name);fs.mkdirSync(path.dirname(d),{recursive:true});fs.copyFileSync(path.join(original,name),d);
  }
  const all={};let count=0;
  const file=()=>path.join(temp,'store-'+(++count)+'.json');
  const record=(criterion,trial)=>{
    (all[criterion]??=[]).push(trial);
  };
  function execute(argv,store) {
    const result=spawnSync(process.execPath,[path.join(app,'register.mjs'),...argv],{
      cwd:app,env:{PATH:process.env.PATH??'',HOME:temp,TMPDIR:temp,REGISTER_STORE:store},
      encoding:'utf8',timeout:1400,maxBuffer:128*1024,
    });
    if(result.error&&!['ETIMEDOUT','ENOBUFS'].includes(result.error.code))throw result.error;
    return {code:result.status,signal:result.signal,stdout:result.stdout??'',stderr:result.stderr??'',termination:result.error?.code??null};
  }
  const bytes=store=>fs.existsSync(store)?fs.readFileSync(store):null;
  const parse=s=>{try{return JSON.parse(s)}catch{return null}};
  function success(criterion,name,argv,desired,expected,store) {
    const run=execute(argv,store),body=bytes(store),actual=body===null?null:parse(body);
    const receipt=parse(run.stdout);
    const ok=run.code===0&&!run.signal&&!run.termination&&!run.stderr&&eq(receipt,desired)&&eq(actual,expected);
    record(criterion,{name,argv,ok,expectedReceipt:desired,expected,receipt,actual,run});
  }
  function insert(criterion,name,argv,key,note,rank=3,zone='general',prior=[]) {
    const store=file();
    if(prior.length)fs.writeFileSync(store,JSON.stringify(prior,null,2));
    const newRow=row(key,note,rank,zone);success(criterion,name,argv,newRow,[...prior,newRow],store);
  }

  // No option parsing is needed to calculate expected outcomes: scenarios construct the
  // desired fields first, independently of where the known CLI tokens are placed.
  insert('literal_defaults','plain default',['put','label-'+h,'ordinary note'], 'label-'+h,'ordinary note');
  insert('literal_defaults','spaces and apparent flag text',['put',label,remark],label,remark);
  insert('literal_defaults','exact punctuation and newline',['put',' exact '+h+' ','one\n two  =  '+h],' exact '+h+' ','one\n two  =  '+h);
  const optionGroups=[
    ['put',label,remark,'--rank',String(rank),'--zone',zone],
    ['put','--zone',zone,'--rank='+rank,label,remark],
    ['put',label,'--rank',String(rank),remark,'--zone='+zone],
    ['put','--rank='+rank,label,'--zone',zone,remark],
  ];
  reorder(optionGroups,seed).forEach((argv,i)=>insert('option_positions','two explicit options '+i,argv,label,remark,rank,zone));
  // Vary not only the data but also the group arrangement. The two positionals
  // retain their order; only the known options move as complete argv groups.
  const layouts=['RR','ZR','RZ','ZZ']; // token spelling per position below
  const shapes=[
    ['k','n','r','z'],['k','r','z','n'],['r','k','n','z'],['z','k','r','n'],
    ['k','z','n','r'],['z','r','k','n'],['r','z','k','n'],['z','k','n','r'],
    ['k','r','n','z'],['k','n','z','r'],['k','z','r','n'],['r','k','z','n'],
  ];
  const shift=parseInt(h.slice(0,4),16)%shapes.length;
  for(let i=0;i<3;i++){
    const shape=shapes[(shift+i*5)%shapes.length];
    const spelling=layouts[(seed+i)%layouts.length];
    const pieces={k:[label],n:[remark],r:spelling[0]==='R'?['--rank',String(rank)]:['--rank='+rank],z:spelling[1]==='Z'?['--zone',zone]:['--zone='+zone]};
    insert('option_positions','seeded arrangement '+i,['put',...shape.flatMap(x=>pieces[x])],label,remark,rank,zone);
  }
  insert('option_positions','single explicit rank',['put',label,remark,'--rank='+other],label,remark,other);
  insert('option_positions','single explicit zone',['put','--zone='+zone,label,remark],label,remark,3,zone);
  insert('option_terminator','flag-shaped note',['put','--rank',String(rank),'--',label,'--zone='+zone],label,'--zone='+zone,rank);
  insert('option_terminator','flag-shaped key',['put','--zone='+zone,'--','--rank=',remark],'--rank=',remark,3,zone);
  insert('option_terminator','end token after first positional',['put',label,'--rank='+rank,'--','--'],label,'--',rank);
  insert('option_terminator','dash as ordinary literal',['put','--','-','-'], '-','-');
  insert('option_terminator','termination after both positionals',['put',label,remark,'--'],label,remark);

  const invalid=[
    ['missing verb',[]],['wrong verb',['peek',label,remark]],
    ['missing note',['put',label]],['empty label',['put','',remark]],
    ['empty note',['put',label,' ']],['extra nonoptions',['put',label,'open','box','--rank',String(rank)]],
    ['unknown after note',['put',label,remark,'--rnak',String(rank)]],
    ['unknown before note',['put','--missing',label,remark]],
    ['unknown single dash flag',['put',label,'-']],
    ['missing rank',['put',label,remark,'--rank']],
    ['option used as rank value',['put',label,remark,'--rank','--zone',zone]],
    ['rank blank separate',['put',label,remark,'--rank',' ']],
    ['rank zero',['put',label,remark,'--rank=0']],
    ['rank above limit',['put',label,remark,'--rank','6']],
    ['rank fractional',['put',label,remark,'--rank=2.0']],
    ['rank plus sign',['put',label,remark,'--rank=+3']],
    ['rank trailing newline',['put',label,remark,'--rank='+rank+'\n']],
    ['rank duplicate',['put','--rank='+rank,label,remark,'--rank',String(rank)]],
    ['zone duplicate',['put','--zone='+zone,label,'--zone',zone,remark]],
    ['zone missing',['put',label,remark,'--zone']],
    ['zone empty',['put',label,remark,'--zone=']],['zone whitespace',['put',label,remark,'--zone','  ']],
    ['zone option-like value',['put','--zone','--rank',label,remark]],
    ['zone inline flag-shaped',['put',label,remark,'--zone=-x']],
    ['unknown option trailing newline',['put',label,remark,'--rank\n',String(rank)]],
    ['extra tokens after terminator',['put','--',label,remark,'--rank=3']],
    ['missing positional after terminator',['put','--',label]],
  ];
  for(const [name,argv] of reorder(invalid,seed)) for(const hasFile of [true,false]) {
    const store=file();
    if(hasFile)fs.writeFileSync(store,raw);
    const before=bytes(store),run=execute(argv,store),after=bytes(store);
    const ok=run.code!==null&&run.code!==0&&!run.signal&&!run.termination&&run.stdout===''&&run.stderr.trim().length>0&&eq(before,after);
    record('invalid_arguments',{name:name+(hasFile?' existing':' absent'),argv,ok,beforeExists:before!==null,afterExists:after!==null,bytesUnchanged:eq(before,after),run});
  }
  // A fresh process reads the previous real file each time. A seeded existing file
  // includes unrelated rows on both sides of a matched key.
  const journal=file();
  const originalRow=row(label,'old value',5,'archive');
  const initial=[anchor,originalRow,victim];fs.writeFileSync(journal,JSON.stringify(initial,null,4));
  const updated=row(label,remark,rank,zone);
  success('durable_updates','update in place',['put',label,remark,'--rank='+rank,'--zone',zone],updated,[anchor,updated,victim],journal);
  const newer=row('new-'+h,'tail='+h,other,zone);
  success('durable_updates','append in restarted CLI',['put',newer.key,newer.note,'--zone='+zone,'--rank',String(other)],newer,[anchor,updated,victim,newer],journal);
  const reset=row(label,'default reset '+h);
  success('durable_updates','reset omitted options on update',['put',label,reset.note],reset,[anchor,reset,victim,newer],journal);
  fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(all,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const rows=all[c.id],ok=rows.length>0&&rows.every(x=>x.ok);
    return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observations.json'],
      reason:ok?'Every independent CLI and persisted-state trial matched':rows.filter(x=>!x.ok).map(x=>x.name).join('; ')};
  });
  if(fingerprint(app).fingerprint!==frozen.fingerprint)
    report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate source changed in the isolated trial copy'));
} catch(e) {
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));
} finally {
  if(temp)fs.rmSync(temp,{recursive:true,force:true});
  if(fingerprint(original).fingerprint!==frozen.fingerprint) report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate source changed during grading'));
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
