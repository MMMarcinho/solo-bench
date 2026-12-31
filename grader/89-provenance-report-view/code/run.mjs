import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const root=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(root);
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const report={schema_version:'1.0',case_id:rubric.case_id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(out);
const obs={},s='garden',p=(id,text)=>({id,text}),r=(id,revision,parts,scope=s)=>({scope,id,revision,parts}),a=(recordId,revision,partId,scope=s,origin='host-note')=>({scope,recordId,revision,partId,origin}),doc=(records,annotations=[],scope=s)=>({scope,records,annotations}),view=(id,revision,display)=>({id,revision,display});
const marker='【备注】花盆';
const suites={
 literal:[
  [doc([r('a','v1',[p('x',marker),p('y',marker),p('z',' 后续')])],[a('a','v1','x')]),[view('a','v1',marker+' 后续')]],
  [doc([r('b','v2',[p('aa','正文【备注】'),p('bb','普通文字'),p('cc','【备注】原样')])],[a('b','v2','bb')]),[view('b','v2','正文【备注】【备注】原样')]],
  [doc([r('w','v3',[p('a','  \r\n'),p('b',' 𐀀 '),p('c',' \t猫\u0301 ') ]),r('x','v3',[])],[a('w','v3','b')]),[view('w','v3','  \r\n \t猫\u0301 '),view('x','v3','')]]
 ],
 identity:[
  [doc([r('a','v1',[p('x','keep'),p('xy','hide')]),r('b','v1',[p('xy','stay')]),r('a','v1',[p('xy','foreign')],'shed')],[a('a','v1','x','shed'),a('a','v1','xy','shed'),a('a','v1','xy'),a('a','v1','xy')]),[view('a','v1','keep'),view('b','v1','stay')]],
  [doc([r('a','v1',[p('x','one')]),r('b','v1',[p('x','two')]),r('a','v1',[p('x','elsewhere')],'shed')],[a('a','v1','x','shed')],'shed'),[view('a','v1','')]]
 ],
 revision:[
  [doc([r('q','one',[p('z','old')])],[a('q','one','z')]),[view('q','one','')]],
  [doc([r('q','two',[p('z','new')]),r('q','one',[p('z','old')])],[a('q','one','z')]),[view('q','two','new'),view('q','one','')]],
  [doc([r('q','two',[p('z','new')])],[]),[view('q','two','new')]]
 ],
 legacy:[
  [doc([r('a','v1',[{text:marker},p('p','untyped'),p('q','literal'),p('n','host')])],[{scope:s,recordId:'a',revision:'v1',origin:'host-note'},a('a','v1','p',s,'editor'),{recordId:'a',revision:'v1',partId:'q',origin:'host-note'},a('a','v1','n')]),[view('a','v1',marker+'untypedliteral')]],
  [doc([r('f','v2',[{text:'old'},p('h','note'),p('j','record')])],[a('f','v2','h'),{scope:s,recordId:'f',partId:'j',origin:'host-note'}]),[view('f','v2','oldrecord')]]
 ],
 export:[
  [doc([r('k','v1',[p('a','  \r\n'),p('b','【备注】猫\u0301\t'),p('c',' \u00a0')]),r('empty','v0',[]),r('all','v7',[p('one','◇')])],[a('k','v1','b'),a('all','v7','one')]),[
   {id:'k',revision:'v1',raw:'  \r\n【备注】猫\u0301\t \u00a0'},{id:'empty',revision:'v0',raw:''},{id:'all',revision:'v7',raw:'◇'}]],
  [doc([r('k','v1',[p('a',' x\n'),p('b','x\n')])],[a('k','v1','a')]),[{id:'k',revision:'v1',raw:' x\nx\n'}]]
 ]
};
let work;
try {
 const probe=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:3000});
 if(probe.status!==0||probe.stdout!=='ready')throw Error('Node unavailable');
 work=fs.mkdtempSync(path.join(os.tmpdir(),'report-project-'));
 const app=path.join(work,'app');fs.mkdirSync(app);
 for(const n of Object.keys(before.files)){const dest=path.join(app,n);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,n),dest)}
 for(const c of rubric.criteria){
  obs[c.id]=suites[c.id].map(([input,expected],i)=>{
   const fixture=path.join(work,c.id+i+'.json'),bytes=JSON.stringify(input,null,2)+'\n';
   fs.writeFileSync(fixture,bytes);
   const run=spawnSync(process.execPath,[path.join(app,'project.mjs'),fixture],{cwd:app,encoding:'utf8',timeout:1500,maxBuffer:262144,env:{PATH:process.env.PATH??'',HOME:work,TMPDIR:work,LANG:'C.UTF-8'}});
   if(run.error&&['ENOENT','EACCES'].includes(run.error.code))throw Error('Runtime unavailable');
   let actual=null;
   try{
    const result=JSON.parse(run.stdout);
    if(Array.isArray(result)&&result.every(x=>x&&Object.keys(x).sort().join(',')==='display,id,raw,revision'&&[x.id,x.revision,x.display,x.raw].every(v=>typeof v==='string')))actual=result.map(({id,revision,display,raw})=>c.id==='export'?{id,revision,raw}:{id,revision,display});
   }catch{}
   const unchanged=fs.existsSync(fixture)&&fs.readFileSync(fixture,'utf8')===bytes;
   return {input,expected,actual,unchanged,exit:run.status,pass:run.status===0&&eq(actual,expected)&&(c.id!=='export'||unchanged)};
  });
 }
 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(obs,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const rows=obs[c.id],n=rows.filter(x=>x.pass).length,total=rows.length;return {...c,status:n===total?'passed':n?'partial':'failed',score:c.max_score*n/total,evidence:['observations.json'],reason:n+'/'+total+' CLI scenarios matched'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message))}
finally{if(work)fs.rmSync(work,{recursive:true,force:true});if(fingerprint(root).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0}
