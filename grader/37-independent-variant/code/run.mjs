import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { isDeepStrictEqual as same } from 'node:util';
import { fileURLToPath } from 'node:url';
import { emptyCriterion, fingerprint } from '../../shared/core.mjs';

const id='37-independent-variant';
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
  const domain='http://gallery.test';
  const page=await ctx.newPage();
  const preflight=await page.goto('data:text/html,<p>ready</p>');
  if(await page.locator('p').textContent()!=='ready')throw Error('Chromium not ready');
  page.setDefaultTimeout(1600);
  const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let visible=[];
  await ctx.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==domain||r.request().method()!=='GET')return r.abort();
    const s=visible.find(x=>'/screens/'+x.slug===u.pathname);
    if(!s)return r.fulfill({status:404,body:'Not found'});
    const links=s.links.map((l,i)=>'<a data-slot="'+i+'" href="'+esc(l.href)+'">'+esc(l.label)+'</a>').join('<br>');
    return r.fulfill({contentType:'text/html;charset=utf-8',body:'<!doctype html><meta charset="utf-8"><main data-screen="'+esc(s.slug)+'">'+links+'</main><div id="here"></div>'});
  });

  const tag='tile-'+seed.toString(36), a=tag+'-a',b=tag+'-b',c=tag+'-c',shared=tag+'-museum';
  const href=(slug,suffix='')=>'/screens/'+slug+suffix;
  const suffix='?stamp='+seed+'&mode=a%2Fb&mode=x+y#here';
  const ext='https://outside.invalid'+href(b,suffix);
  const link=(label,href)=>({label,href});
  const sheet=(slug,links)=>({slug,title:'Gallery '+slug,links});
  const src={screens:[
    sheet(a,[link('Forward',href(b,suffix)),link('Same section','#here'),link('Shared map',href(shared,'?open#here')),link('Off site',ext)]),
    sheet(shared,[]),
    sheet(b,[link('Next wing',href(c)),link('Back',href(a)),link('Review self',href(b,'#here'))]),
    sheet(c,[link('Restart',href(a,'?cycle#here'))]),
    sheet(a+'-copy',[]),sheet(a+'-variant-1',[]),sheet('guide-1',[])
  ]};
  const selected=seed%2?[c,a,b]:[b,c,a];
  const call=(project,selection)=>{
    const f=spawnSync(process.execPath,[fileURLToPath(new URL('../controls/invoke.mjs',import.meta.url)),path.join(candidate,'fork.mjs')],{encoding:'utf8',timeout:2400,maxBuffer:300000,input:JSON.stringify({project,selected:selection}),env:{PATH:process.env.PATH??'',TZ:'UTC',LANG:'C.UTF-8'}});
    if(f.error&&!['ETIMEDOUT','ENOBUFS'].includes(f.error.code))throw f.error;
    if(f.status!==0)return null;
    try{return JSON.parse(f.stdout);}catch{return null;}
  };
  const shape=(input,selection,run)=>{
    const copies=run?.result?.copies, screens=run?.result?.project?.screens;
    return Array.isArray(copies)&&copies.length===selection.length&&new Set(copies).size===copies.length&&copies.every(x=>typeof x==='string'&&/^[a-z0-9-]+$/.test(x)&&!input.screens.some(s=>s.slug===x))&&
      Array.isArray(screens)&&screens.length===input.screens.length+copies.length&&screens.every(s=>s&&typeof s.slug==='string'&&typeof s.title==='string'&&Array.isArray(s.links)&&s.links.every(l=>l&&typeof l.href==='string'&&typeof l.label==='string'))&&
      copies.every((x,i)=>screens[input.screens.length+i].slug===x);
  };
  const newScreens=(run)=>run.result.project.screens.slice(-run.result.copies.length);
  const map=(selection,run)=>Object.fromEntries(selection.map((x,i)=>[x,run.result.copies[i]]));
  const frozen=(project,run)=>run?.notMutated===true&&Array.isArray(run.result?.project?.screens)&&same(run.result.project.screens.slice(0,project.screens.length),project.screens);
  const copied=(project,selection,run,checkEdges)=>{
    const cohort=map(selection,run);
    return newScreens(run).every((s,i)=>{
      const initial=project.screens.find(x=>x.slug===selection[i]);
      return s.title===initial.title&&s.links.length===initial.links.length&&s.links.every((l,j)=>{
        const prev=initial.links[j];
        const match=/^\/screens\/([a-z0-9-]+)([?#].*)?$/.exec(prev.href);
        const interior=match&&Object.hasOwn(cohort,match[1]);
        return l.label===prev.label&&(interior?(checkEdges?l.href===href(cohort[match[1]],match[2]):true):l.href===prev.href);
      });
    });
  };
  const steps=async(screens,source,trail)=>{
    visible=screens;
    await page.goto(domain+href(source));
    for(const [slot,slug,end] of trail){
      await page.locator('a[data-slot="'+slot+'"]').click();
      const u=new URL(page.url());
      if(u.origin!==domain||u.pathname!==href(slug)||u.search+u.hash!==end||
        await page.locator('main').getAttribute('data-screen')!==slug)return false;
    }
    await page.reload();
    return await page.locator('main').getAttribute('data-screen')===trail.at(-1)[1];
  };
  const probe=async(id,fn)=>{
    try{
      observations.push({id,pass:Boolean(await fn())});
    }catch(err){
      if(!browser.isConnected()||page.isClosed())throw err;
      observations.push({id,pass:false,reason:err.message.slice(0,260)});
    }
  };
  const first=call(src,selected), valid=shape(src,selected,first);
  await probe('allocation',()=>valid);
  await probe('preservation',()=>frozen(src,first));
  await probe('unchanged_links',()=>valid&&copied(src,selected,first,false));
  await probe('navigation',async()=>{
    if(!valid)return false;
    const m=map(selected,first);
    return await steps(first.result.project.screens,m[a],[[0,m[b],suffix],[2,m[b],'#here'],[1,m[a],''],[0,m[b],suffix],[0,m[c],''],[0,m[a],'?cycle#here']]);
  });
  await probe('repeat_and_subset',async()=>{
    if(!valid)return false;
    const current=first.result.project, reversed=selected.slice().reverse(), again=call(current,reversed);
    if(!shape(current,reversed,again)||!frozen(current,again)||!copied(current,reversed,again,true))return false;
    const after=again.result.project, alone=call(after,[b]);
    if(!shape(after,[b],alone)||!frozen(after,alone))return false;
    const m=map(reversed,again), t=map([b],alone);
    const repeat=await steps(after.screens,m[a],[[0,m[b],suffix],[1,m[a],'']]);
    const self=await steps(alone.result.project.screens,t[b],[[2,t[b],'#here'],[1,a,'']]);
    return repeat&&self;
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
