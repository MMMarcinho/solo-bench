import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {parseArgs} from 'node:util';import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='71-control-binding',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url))),task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}}),src=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(src);
fs.mkdirSync(out);const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}},observations={};let browser;
try{
 const seedfile=new URL('../private-scenario.json',import.meta.url),seed=fs.existsSync(seedfile)?read('../private-scenario.json').seed:127;
 if(!Number.isSafeInteger(seed)||seed<0||seed>100000)throw Error('invalid seed');
 const {chromium}=await import('playwright');browser=await chromium.launch(values.chromium?{executablePath:values.chromium}:{});
 const origin='http://fixture.test';
 for(const rule of rubric.criteria){
 const ctx=await browser.newContext(),p=await ctx.newPage();
 try{
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><main id="first"></main><main id="second"></main>'});const f=u.pathname.slice(1);if(r.request().method()==='GET'&&Object.hasOwn(before.files,f))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(src,f))});return r.fulfill({status:404,body:''});});
 await p.goto(origin);
 const setup=await p.evaluate(async seed=>{
  const {mount}=await import('/controls.mjs');const prefix='field'+seed+'_';
  const A='A '+seed,B='B '+seed,C='C '+seed,labels=[A,B,C,''];
  const names=['display','selected','value','changed','untouched'].map(k=>prefix+k);const [display,selected,value,changed,untouched]=names;
  function fixture(root,offset){
   const initial={[display]:A,[selected]:B,[value]:1+seed%4+offset,[changed]:0,[untouched]:{v:seed,t:true}};
   let state=structuredClone(initial),listeners=new Set(),writes=[];
   const host={getState:()=>structuredClone(state),setState(next){state=structuredClone(next);writes.push(structuredClone(next));for(const fn of [...listeners])fn();},subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
   const controls=[['select','s',display,selected,false],['range','r',value,changed,false],['range','d',value,changed,true],['select','n',display,null,false],['select','u',display,prefix+'absent',false],['select','same',display,display,false]];
   for(const [kind,id,bind,write,disabled] of (seed%2?controls:controls.slice().reverse())){
    const el=document.createElement(kind==='select'?'select':'input');el.dataset.id=id;el.dataset.bind=bind;if(write!==null)el.dataset.write=write;
    if(kind==='range'){el.type='range';el.min='0';el.max='10';el.step='1';}else for(const s of labels){let opt=document.createElement('option');opt.value=s;opt.textContent=s||'(empty)';el.append(opt);}
    el.disabled=disabled;root.append(el);
   }
   const release=mount(root,host);
   return{state:()=>state,initial,host,writes,root,release};
  }
  const a=fixture(document.querySelector('#first'),0),b=fixture(document.querySelector('#second'),1);
  window.test={a,b,names,A,B,C};
  return {names,A,B,C,initial:a.initial};
 },seed);
 const [display,selected,value,changed,untouched]=setup.names,{A,B,C,initial}=setup;
 async function snap(which='a'){return p.evaluate(which=>{const f=window.test[which];return{state:f.state(),writes:f.writes,controls:Object.fromEntries([...f.root.querySelectorAll('select,input')].map(el=>[el.dataset.id,{value:el.value,disabled:el.disabled}]))};},which);}
 async function event(which,id,val,type){await p.evaluate(({which,id,val,type})=>{const el=window.test[which].root.querySelector('[data-id="'+id+'"]');el.value=val;el.dispatchEvent(new Event(type,{bubbles:true}));},{which,id,val,type});}
 async function update(which,patch){await p.evaluate(({which,patch})=>{const h=window.test[which].host;h.setState({...h.getState(),...patch});},{which,patch});}
 function state(s,patch,count){assert.deepEqual(s.state,{...initial,...patch});assert.equal(s.writes.length,count);}
 let s;
 if(rule.id==='select'){
  await p.locator('#first [data-id=s]').selectOption(C);s=await snap();state(s,{[selected]:C},1);assert.equal(s.controls.s.value,A);
  await p.locator('#first [data-id=same]').selectOption('');s=await snap();state(s,{[selected]:C,[display]:''},2);assert.equal(s.controls.s.value,'');assert.equal(s.controls.same.value,'');
 }else if(rule.id==='range'){
  await p.locator('#first [data-id=r]').press('ArrowRight');s=await snap();state(s,{[changed]:initial[value]+1},1);assert.equal(s.controls.r.value,String(initial[value]));
  await event('a','r','0','input');s=await snap();state(s,{[changed]:0},2);assert.equal(s.controls.r.value,String(initial[value]));
 }else if(rule.id==='disabled'){
  s=await snap();for(const k of ['d','n','u'])assert.equal(s.controls[k].disabled,true);
  for(const [k,v,t] of [['d','8','input'],['n',C,'change'],['u',C,'change']])await event('a',k,v,t);
  s=await snap();state(s,{},0);
 }else if(rule.id==='repaint'){
  s=await snap();assert.equal(s.controls.s.value,A);assert.equal(s.controls.r.value,String(initial[value]));
  await update('a',{[display]:C,[value]:0,[selected]:''});s=await snap();state(s,{[display]:C,[value]:0,[selected]:''},1);assert.equal(s.controls.s.value,C);assert.equal(s.controls.r.value,'0');
  const b=await snap('b');assert.equal(b.controls.s.value,A);assert.equal(b.controls.r.value,String(initial[value]+1));assert.equal(b.writes.length,0);
 }else{
  await p.evaluate(()=>{window.test.a.release();window.test.a.release();});
  await update('a',{[display]:C});s=await snap();assert.equal(s.controls.s.value,A);state(s,{[display]:C},1);
  await event('a','s',B,'change');s=await snap();state(s,{[display]:C},1);
  await p.locator('#second [data-id=s]').selectOption(C);const b=await snap('b');assert.equal(b.state[selected],C);assert.equal(b.controls.s.value,A);assert.equal(b.writes.length,1);
 }
 observations[rule.id]={ok:true,last:s};
 }catch(e){observations[rule.id]={ok:false,error:String(e).slice(0,2000)};}finally{await ctx.close();}
 }
 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(observations,null,2));report.criteria=rubric.criteria.map(c=>({...c,status:observations[c.id].ok?'passed':'failed',score:observations[c.id].ok?c.max_score:0,evidence:['observations.json'],reason:observations[c.id].ok?'DOM and host receipts match':observations[c.id].error}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{if(browser)await browser.close();if(before.fingerprint!==fingerprint(src).fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','candidate changed'));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;}
