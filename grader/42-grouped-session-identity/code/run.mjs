import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { isDeepStrictEqual as same } from 'node:util';
import { fileURLToPath } from 'node:url';
import { emptyCriterion, fingerprint } from '../../shared/core.mjs';

const id='42-grouped-session-identity';
const read=rel=>JSON.parse(fs.readFileSync(new URL(rel,import.meta.url)));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const original=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:original,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const observations=[];
let browser;
try {
  const config=new URL('../private-scenario.json',import.meta.url);
  const privateSeed=fs.existsSync(config);
  const seed=privateSeed?read('../private-scenario.json')?.seed:0;
  if(!Number.isSafeInteger(seed)||seed<0||seed>1e9||(privateSeed&&seed===0))throw Error('Evaluator seed invalid');
  const nodeProbe=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
  if(nodeProbe.status!==0||nodeProbe.stdout!=='ready')throw Error('Node unavailable');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const ctx=await browser.newContext({serviceWorkers:'block'});
  const page=await ctx.newPage();
  page.setDefaultTimeout(1800);
  const domain='http://studio.test';
  const suffix=seed?' '+seed.toString(36)+'#/?%':'';
  const a='north'+suffix,b='south'+suffix, e='empty'+suffix, twin='same/id'+suffix,draft='draft?'+suffix,arc='archive'+suffix,sys='helper'+suffix,unnamed='untitled'+suffix;
  const group=(id,entries)=>({id,title:id===e?'Unused':'Rehearsals',entries});
  const room=(id,title,flags={})=>({id,title,...flags});
  let groups=[
    group(a,[room(twin,'  Dress rehearsal  '),room(arc,'Archive',{archived:true}),room(draft,'Ignore this title',{blank:true}),room(unnamed,'  ')]),
    group(b,[room(draft,'',{blank:true}),room(twin,'Dress rehearsal'),room(sys,'Utility',{internal:true}),room('solo'+suffix,'Sound check')]),
    group(e,[])
  ];
  if(seed%2)groups=[groups[2],groups[1],groups[0]];
  if(seed%3===2)groups=groups.map(g=>({...g,entries:g.entries.slice().reverse()}));
  const call=(active)=>{
    const f=spawnSync(process.execPath,[fileURLToPath(new URL('../controls/invoke.mjs',import.meta.url)),path.join(candidate,'directory.mjs')],{encoding:'utf8',timeout:2400,maxBuffer:160000,input:JSON.stringify({groups,active}),env:{PATH:process.env.PATH??'',TZ:'UTC',LANG:'C.UTF-8'}});
    if(f.error&&!['ETIMEDOUT','ENOBUFS'].includes(f.error.code))throw f.error;
    if(f.status!==0)return {};
    try{return JSON.parse(f.stdout)??{};}catch{return {};}
  };
  const states=[{group:a,id:draft},{group:b,id:draft},{group:a,id:twin},{group:b,id:twin},null,{group:a,id:arc},{group:b,id:sys}];
  const runs=states.map(call);
  const rows=(x,i)=>Array.isArray(x.rows?.[i]?.entries)?x.rows[i].entries:[];
  const target=(active,g,u)=>active?.group===g.id&&active?.id===u.id;
  const activeRows=(run,g,i)=>rows(run,i).filter(x=>x?.active===true&&g.entries.some(y=>y.id===x.id&&!y.archived&&!y.internal)).map(x=>x.id);
  const ids=(rs)=>rs.map(x=>x?.id);
  const probe=async(id,fn)=>{
    try{observations.push({id,pass:Boolean(await fn())});}
    catch(err){if(!browser.isConnected()||page.isClosed())throw err;observations.push({id,pass:false,reason:err.message.slice(0,240)});}
  };
  await probe('inventory',()=>runs.every(run=>run.preserved===true&&Array.isArray(run.rows)&&same(run.rows.map(g=>[g?.id,g?.title]),groups.map(g=>[g.id,g.title]))&&groups.every((g,i)=>{
    const normal=g.entries.filter(x=>!x.archived&&!x.internal&&!x.blank);
    const actual=rows(run,i).filter(x=>normal.some(y=>y.id===x?.id));
    return (g.entries.length>0||rows(run,i).length===0)&&same(actual.map(x=>[x.id,x.label]),normal.map(y=>[y.id,y.title?.trim()||'未命名']));
  })));
  await probe('visibility',()=>runs.every(run=>groups.every((g,i)=>Array.isArray(run.rows?.[i]?.entries)&&rows(run,i).every(x=>g.entries.some(y=>y.id===x?.id&&!y.archived&&!y.internal)))));
  await probe('current',()=>runs.every((run,j)=>groups.every((g,i)=>{
    if(!Array.isArray(run.rows?.[i]?.entries))return false;
    const d=g.entries.filter(x=>x.blank), actual=rows(run,i).filter(x=>d.some(y=>x?.id===y.id));
    return same(actual.map(x=>[x.id,x.label]),d.filter(x=>target(states[j],g,x)).map(x=>[x.id,'新建草稿']))&&
      rows(run,i).every(x=>typeof x?.active==='boolean')&&same(activeRows(run,g,i),g.entries.filter(x=>!x.archived&&!x.internal&&target(states[j],g,x)).map(x=>x.id))&&
      actual.every(x=>{
        const before=ids(rows(run,i)).slice(0,ids(rows(run,i)).indexOf(x.id));
        const n=g.entries.findIndex(y=>y.id===x.id);
        return g.entries.every((y,k)=>y.blank||y.archived||y.internal||
          !rows(run,i).some(z=>z?.id===y.id)||before.includes(y.id)===(k<n));
      });
  })));
  const indexRows=run=>groups.flatMap((g,i)=>rows(run,i).map((x,j)=>({g,x,i,j})));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let items=[];
  await ctx.route('**/*', async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==domain)return route.abort();
    const headers={'content-type':'text/html;charset=utf-8','content-security-policy':"default-src 'none'"};
    if(u.pathname==='/')return route.fulfill({headers,body:items.map(({x,i,j})=>'<a id="room-'+i+'-'+j+'" href="'+esc(x?.href)+'">'+esc(x?.label)+'</a>').join('<br>')});
    const gid=u.searchParams.get('group'),rid=u.searchParams.get('id');
    const record=groups.find(g=>g.id===gid)?.entries.find(r=>r.id===rid);
    if(u.pathname!=='/room'||!record||u.searchParams.size!==2||u.hash)return route.fulfill({status:404,headers,body:'Not found'});
    return route.fulfill({headers,body:'<main data-group="'+esc(gid)+'" data-room="'+esc(rid)+'">Room loaded</main>'});
  });
  if(!(await page.goto(domain))?.ok())throw Error('Chromium host unavailable');
  await probe('navigation',async()=>{
    for(const j of [0,1,3]){
      items=indexRows(runs[j]);
      const wanted=groups.flatMap(g=>g.entries.filter(x=>!x.archived&&!x.internal&&(!x.blank||x.id===states[j]?.id&&g.id===states[j]?.group)).map(x=>({g,x})));
      for(const {g,x} of wanted){
        const item=items.find(it=>it.g.id===g.id&&it.x?.id===x.id);
        if(!item&&x.blank)continue; // Draft presence is graded under current, not navigation.
        if(!item||typeof item.x.href!=='string'||!item.x.href.startsWith('/room?'))return false;
        await page.goto(domain);
        await page.locator('#room-'+item.i+'-'+item.j).click();
        if(await page.locator('main').getAttribute('data-group')!==g.id||await page.locator('main').getAttribute('data-room')!==x.id)return false;
      }
    }
    return true;
  });
  fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify({observations},null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const pass=observations.find(x=>x.id===c.id)?.pass;
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['trace.json'],reason:pass?'Observable contract satisfied':'Trace differed from stated contract'};
  });
} catch(e) {
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));
} finally {
  await browser?.close().catch(()=>{});
  if(fingerprint(candidate).fingerprint!==original)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
