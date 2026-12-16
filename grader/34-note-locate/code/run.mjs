import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='34-note-locate';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read(`../../../case/${id}/case.json`);
const publicFixture=read(`../../../case/${id}/starter/fixture.json`);
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const root=fs.realpathSync(values.candidate), source=fingerprint(root), output=path.resolve(values.output);
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:source.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const checks={};
let browser,server;
function fixture(seed){
  if(seed===null)return publicFixture;
  const ids=Array.from({length:7},(_,i)=>`v${(seed*104729+(i+3)*2017).toString(36)}`);
  const [a,b,c,d,shared,remote,spare]=ids;
  const label='保留这处';
  return {camera:{x:11+seed%27,y:9+seed%20,scale:1.02+(seed%13)/100},railScroll:8+seed%14,
    notes:[{id:d,label,take:null},{id:b,label,take:remote},{id:a,label,take:shared},{id:c,label,take:shared}],
    takes:[
      {id:shared,title:'织物余响',x:100+seed%40,y:62,copy:'Woven room echoes'},
      {id:spare,title:'等待片段',x:352,y:90,copy:'Open studio notes'},
      {id:remote,title:'门外片段',x:835+seed%70,y:82,copy:'Outside stair notes'}]};
}
const ext={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
try {
  const seedURL=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(seedURL)?read('../private-scenario.json').seed:null;
  if(fs.existsSync(seedURL)&&(!Number.isSafeInteger(seed)||seed<1||seed>100000))throw Error('Invalid evaluator seed');
  const data=fixture(seed);
  const shared=data.takes.find(t=>data.notes.filter(n=>n.take===t.id).length===2);
  const remote=data.takes.find(t=>t.x>700), decoy=data.takes.find(t=>!data.notes.some(n=>n.take===t.id));
  const linked=data.notes.filter(n=>n.take===shared.id), singleton=data.notes.find(n=>n.take===remote.id);
  const unlinked=data.notes.find(n=>n.take===null);
  const {chromium}=await import('playwright');
  browser=await chromium.launch(values.chromium?{executablePath:values.chromium}:{});
  const browserProbe=await browser.newPage();
  await browserProbe.setContent('<p id="probe">OK</p>');
  assert.equal(await browserProbe.locator('#probe').innerText(),'OK');
  await browserProbe.close();
  server=http.createServer((request,response)=>{
    try {
      const raw=new URL(request.url,'http://local.invalid').pathname;
      const filename=raw==='/'?'index.html':decodeURIComponent(raw.slice(1));
      if(filename==='fixture.json')return response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(data));
      if(!Object.hasOwn(source.files,filename)||!ext[path.extname(filename)])return response.writeHead(404).end();
      response.writeHead(200,{'Content-Type':ext[path.extname(filename)]}).end(fs.readFileSync(path.join(root,filename)));
    }catch{response.writeHead(500).end();}
  });
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  const origin='http://127.0.0.1:'+server.address().port;
  const idle=page=>page.mouse.move(10,8);
  const settle=page=>page.evaluate(()=>new Promise(resolve=>{
    let frames=0;const frame=()=>++frames===8?resolve():requestAnimationFrame(frame);requestAnimationFrame(frame);
  }));
  const marked=page=>page.locator('[data-related=true]').evaluateAll(list=>list.map(e=>e.dataset.note??e.dataset.take).sort());
  const associated=(note)=>[...data.notes.filter(n=>n.take===note.take).map(n=>n.id),note.take].sort();
  const camera=page=>page.evaluate(()=>{
    const a=document.querySelector('[data-origin]').getBoundingClientRect();
    const b=document.querySelector('[data-anchor]').getBoundingClientRect();
    return {x:a.x,y:a.y,scale:(b.x-a.x)/100,rail:document.querySelector('[data-rail]').scrollTop};
  });
  const stable=(a,b)=>{
    for(const key of ['x','y','scale','rail'])assert.ok(Math.abs(a[key]-b[key])<0.02,key+' changed');
  };
  const run=async(name,fn)=>{
    const context=await browser.newContext({viewport:{width:1020,height:550}});
    try{
      const p=await context.newPage();p.setDefaultTimeout(2250);
      await p.goto(origin,{waitUntil:'domcontentloaded',timeout:4000});
      await p.locator('[data-ready=true]').waitFor();
      const n=id=>p.locator(`[data-note="${id}"]`);
      const t=id=>p.locator(`[data-take="${id}"]`);
      await fn(p,n,t);
      checks[name]={ok:true};
    }catch(error){
      if(/browser has been closed|Target crashed|Connection closed/i.test(error.message))throw error;
      checks[name]={ok:false,reason:String(error.message).slice(0,550)};
    }
    finally{await context.close();}
  };
  await run('forward',async(p,n)=>{
    for(const note of [...linked,singleton]){
      await n(note.id).hover();await settle(p);
      assert.deepEqual(await marked(p),associated(note));
    }
  });
  await run('reverse_clear',async(p,n,t)=>{
    const card=t(shared.id);
    await card.locator('h2').hover();
    assert.deepEqual(await marked(p),associated(linked[0]));
    const preview=await card.locator('[data-preview]').boundingBox();
    assert.ok(preview);
    await p.mouse.move(preview.x+preview.width/2,preview.y+preview.height/2);
    assert.deepEqual(await marked(p),associated(linked[0]));
    await t(decoy.id).hover();assert.deepEqual(await marked(p),[]);
    await n(linked[1].id).hover();assert.deepEqual(await marked(p),associated(linked[1]));
    await n(unlinked.id).hover();assert.deepEqual(await marked(p),[]);
    await n(linked[0].id).hover();await idle(p);assert.deepEqual(await marked(p),[]);
    assert.ok(await n(unlinked.id).locator('button').isDisabled());
  });
  await run('whole_frame',async(p,n,t)=>{
    const snap=async()=> (await p.screenshot({timeout:3000})).toString('base64');
    const card=await t(shared.id).boundingBox(), note=await n(linked[1].id).boundingBox();
    const rect=(e)=>[e.x,e.y,e.width,e.height];
    const before=await snap();
    await n(linked[1].id).hover();await settle(p);
    const after=await snap();
    const afterCard=await t(shared.id).boundingBox(), afterNote=await n(linked[1].id).boundingBox();
    const hits=await p.evaluate(async({before,after,rectangles})=>{
      async function pixels(base64){
        const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
        const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
        return ctx.getImageData(0,0,image.width,image.height);
      }
      const [a,b]=await Promise.all([pixels(before),pixels(after)]);
      const changed=(x,y,dx,dy)=>{
        const i=(Math.round(y)*a.width+Math.round(x))*4;
        const j=(Math.round(y+dy)*b.width+Math.round(x+dx))*4;
        return [0,1,2].reduce((sum,k)=>sum+Math.abs(a.data[i+k]-b.data[j+k]),0)>90;
      };
      return rectangles.map(([[x,y,w,h],[u,v]])=>[
        [x,y,w,true],[x,y+h,w,true],[x,y,h,false],[x+w,y,h,false]
      ].map(([l,t,len,horizontal])=>[.24,.40,.60,.77].filter(f=>{
        for(let d=-4;d<=9;d++){
          const inset=(horizontal?t===y:l===x)?d:-d;
          if(changed(l+(horizontal?f*len:inset),t+(horizontal?inset:f*len),u-x,v-y))return true;
        }
        return false;
      }).length));
    },{before,after,rectangles:[[rect(card),rect(afterCard)],[rect(note),rect(afterNote)]]});
    fs.writeFileSync(path.join(output,'frame.png'),Buffer.from(after,'base64'));
    fs.writeFileSync(path.join(output,'edge-change.json'),JSON.stringify(hits));
    assert.ok(hits.every(sides=>sides.every(count=>count>=3)),JSON.stringify(hits));
  });
  await run('passive_camera',async(p,n,t)=>{
    const initial=await camera(p);
    for(const locator of [n(singleton.id),n(linked[1].id),t(shared.id),n(unlinked.id)]){
      const hit=await locator.boundingBox();
      const container=await p.locator("[data-rail]").boundingBox();
      assert.ok(hit);
      const inRail=hit.x<container.x+container.width;
      const top=inRail?Math.max(hit.y,container.y+1):hit.y;
      const bottom=inRail?Math.min(hit.y+hit.height,container.y+container.height-1):hit.y+hit.height;
      assert.ok(top<bottom);
      await p.mouse.move(hit.x+12,(top+bottom)/2);stable(initial,await camera(p));
      await settle(p);stable(initial,await camera(p));
    }
    await idle(p);stable(initial,await camera(p));
  });
  const locate=async(p,n,t,activation)=>{
    const button=n(singleton.id).locator('[data-locate]');
    const initial=await camera(p);
    const box=await p.locator('[data-board]').boundingBox();
    const remoteBefore=await t(remote.id).boundingBox();
    assert.ok(remoteBefore.x>=box.x+box.width,'remote is not initially offscreen');
    if(activation==="keyboard"){await button.focus();await button.press("Enter");}
    else await button.click();
    await settle(p);
    const dest=await t(remote.id).boundingBox(), current=await camera(p);
    assert.ok(dest.x>=box.x-1&&dest.y>=box.y-1&&dest.x+dest.width<=box.x+box.width+1&&dest.y+dest.height<=box.y+box.height+1,'linked remote not fully inside board');
    assert.equal(current.rail,initial.rail);
    assert.ok(Math.abs(current.scale-initial.scale)<0.002);
  };
  await run('locate',async(p,n,t)=>{
    await locate(p,n,t,'pointer');
    await p.reload({waitUntil:'domcontentloaded'});
    await p.locator('[data-ready=true]').waitFor();
    await idle(p);
    await locate(p,n,t,'keyboard');
  });
  await run('native_controls',async(p,n,t)=>{
    const initial=await camera(p), card=t(shared.id);
    await card.locator('[data-preview]').click();
    const dialog=p.getByRole('dialog');
    assert.equal(await dialog.locator('[data-preview-name]').innerText(),shared.title);
    assert.ok(await dialog.isVisible());stable(initial,await camera(p));
    await p.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);
    const ends=await card.locator('[data-copy]').evaluate(e=>{
      const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();
      return {x:b.x,y:b.y+b.height/2,w:b.width};
    });
    await p.mouse.move(ends.x+0.4,ends.y);await p.mouse.down();
    await p.mouse.move(ends.x+ends.w-0.4,ends.y,{steps:12});await p.mouse.up();
    assert.equal(await p.evaluate(()=>window.getSelection().toString()),shared.copy);
    stable(initial,await camera(p));
  });
  fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify(checks,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id].ok?'passed':'failed',score:checks[c.id].ok?c.max_score:0,evidence:c.id==='whole_frame'&&fs.existsSync(path.join(output,'frame.png'))?['checks.json','frame.png','edge-change.json']:['checks.json'],reason:checks[c.id].ok?'Chromium observations matched':checks[c.id].reason}));
}catch(error){
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+error.message));
}finally{
  if(browser)await browser.close().catch(()=>{});
  if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok));}
  if(fingerprint(root).fingerprint!==source.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
