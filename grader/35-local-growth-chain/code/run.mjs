import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='35-local-growth-chain';
const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=json('../rubric.json'), task=json('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const root=fs.realpathSync(values.candidate), files=fingerprint(root), output=path.resolve(values.output);
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<0.42;
const keys=['grown','relay','tail','decoy'];
const checkfile=new URL('../private-scenario.json',import.meta.url);
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};

function png(w,h,seed){
  const len=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
  function chunk(s,data){
    const bytes=Buffer.concat([Buffer.from(s),data]);
    let crc=0xffffffff;
    for(const b of bytes){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    return Buffer.concat([len(data.length),bytes,len(crc^0xffffffff)]);
  }
  const raw=Buffer.alloc((3*w+1)*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*(3*w+1)+1+x*3;
    raw[i]=(seed+x*17+y*23)%256;raw[i+1]=(x*13+y*2)%256;raw[i+2]=(y*19+seed)%256;
  }
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([len(w),len(h),Buffer.from([8,2,0,0,0])])),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}

function fixture(seed,kind,serial){
  const gap=10+seed%7, grow=34+seed%12;
  const size=[57+seed%6,62+seed%7,56,54];
  const slack1=4+seed%5, slack2=5+seed%7;
  const gx=9+seed%13, left=[gx,gx+64,gx+153,gx+286];
  const width=[109,101,96,76];
  if(kind==='touch')left[2]=left[1]+width[1];
  const y0=9+seed%12;
  const y1=y0+size[0]+gap+slack1;
  const y2=y1+size[1]+gap+slack2;
  const y3=y1+28;
  // Hand-derived envelope, not the candidate's collision algorithm.
  const initial=[y0,y1,y2,y3];
  const final=[y0,y1+grow-slack1,y2+(kind==='chain'?grow-slack1-slack2:0),y3];
  const rows=keys.map((key,i)=>({id:'sample-'+(seed*29+(i+1)*731+serial*1559).toString(36),x:left[i],y:initial[i],width:width[i],height:size[i],label:'样本 '+(seed+serial*7+i*12)}));
  let order=kind==='chain'?[2,0,3,1]:[3,1,2,0];
  if(seed%2===0)order=order.reverse();
  return {initial,final,grow,rows,settings:{gap,cards:order.map(i=>rows[i]),camera:{x:25+seed%30,y:20+seed%22,scale:seed%2===0?1.15:0.85,alternateScale:seed%2===0?0.85:1.15},incoming:{id:rows[0].id,src:'/asset/'+seed+'-'+serial+'.png'}}};
}

async function frames(page,n=6){
  return page.evaluate(n=>new Promise(resolve=>{function tick(){if(--n===0)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),n);
}

const checks=Object.fromEntries(rubric.criteria.map(c=>[c.id,[]]));
const extras=[];
let browser,server;
const sessions=new Map();
try{
  const seed=fs.existsSync(checkfile)?json('../private-scenario.json').seed:319;
  if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Malformed evaluator seed');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  server=http.createServer((req,res)=>{
    try{
      const url=new URL(req.url,'http://loopback.invalid');
      if(url.pathname==='/__grader-check.png'){res.writeHead(200,{'content-type':'image/png'}).end(png(13,17,seed));return;}
      const referer=new URL(req.headers.referer??'http://loopback.invalid/').searchParams.get('fixture');
      const key=url.searchParams.get('fixture')??referer;
      if(url.pathname==='/fixture.json'&&sessions.has(key)){
        res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify(sessions.get(key).fixture.settings));return;
      }
      const session=[...sessions.values()].find(s=>s.fixture.settings.incoming.src===url.pathname);
      if(session){
        session.requested++;
        res.on('error',()=>{});
        if(!session.released)session.pending.add(res);
        else session.deliver(res);
        return;
      }
      const name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
      if(!Object.hasOwn(files.files,name)){res.writeHead(404).end();return;}
      res.writeHead(200,{'content-type':mime[path.extname(name)]??'application/octet-stream','cache-control':'no-store'}).end(fs.readFileSync(path.join(root,name)));
    }catch{if(!res.headersSent)res.writeHead(500);res.end();}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const base='http://127.0.0.1:'+server.address().port;
  const probe=await browser.newPage();
  await probe.goto(base+'/__grader-check.png');
  assert.equal(await probe.locator('img').evaluate(async img=>{await img.decode();return img.naturalHeight;}),17,'Evaluator PNG cannot be decoded');
  await probe.close();

  for(const [kind,serial] of [['chain',1],['touch',2]]){
    const f=fixture(seed,kind,serial), key='board-'+serial;
    const bitmap=png(f.rows[0].width-2,f.grow,seed+serial);
    const session={fixture:f,requested:0,released:false,pending:new Set(),deliver(res){if(!res.destroyed)res.writeHead(200,{'content-type':'image/png','cache-control':'no-store'}).end(bitmap);}};
    sessions.set(key,session);
    const release=()=>{session.released=true;for(const res of session.pending)session.deliver(res);session.pending.clear();};
    const ctx=await browser.newContext({viewport:{width:796+seed%120,height:680}});
    await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(1400);
    const actions=action=>page.locator('[data-action="'+action+'"]');
    const decode=()=>page.locator('img[data-photo]').evaluate(img=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Timed out waiting for photo decode')),1500);
      img.decode().then(resolve,reject).finally(()=>clearTimeout(timer));
    }),undefined,{timeout:1800});
    const geometry=()=>page.evaluate((ids)=>{
      const axis=document.querySelector('[data-axis]').getBoundingClientRect();
      const board=document.querySelector('[data-board]').getBoundingClientRect();
      const scale=axis.width/100;
      const C=[...document.querySelectorAll('[data-card]')];
      const cards=ids.map(id=>{
        const candidates=C.filter(e=>e.dataset.card===id);
        if(candidates.length!==1)throw Error('Missing or duplicate card '+id);
        const r=candidates[0].getBoundingClientRect();
        return {top:(r.top-axis.top)/scale,left:(r.left-axis.left)/scale,width:r.width/scale,height:r.height/scale};
      });
      const photo=document.querySelector('img[data-photo]');
      return {camera:{x:axis.left-board.left-document.querySelector('[data-board]').clientLeft,y:axis.top-board.top-document.querySelector('[data-board]').clientTop,scale},cards,count:C.length,photo:photo?{complete:photo.complete,height:photo.naturalHeight,width:photo.naturalWidth,parent:photo.closest('[data-card]')?.dataset.card}:null};
    },f.rows.map(r=>r.id));
    const countAndXY=g=>g.count===f.rows.length&&g.cards.every((r,i)=>near(r.left,f.rows[i].x)&&near(r.width,f.rows[i].width));
    const equal=(a,b,ks)=>ks.every(i=>near(a.cards[i].top,b.cards[i].top));
    const matches=(g,expected,ks)=>ks.every(i=>near(g.cards[i].top,expected[i]));
    const camera=(x,y)=>near(x.camera.x,y.camera.x)&&near(x.camera.y,y.camera.y)&&near(x.camera.scale,y.camera.scale);
    const all=[0,1,2,3];
    const add=(criterion,ok,observation)=>checks[criterion].push({scenario:kind,ok:!!ok,...observation});
    try{
      await page.goto(base+'/?fixture='+key,{waitUntil:'domcontentloaded',timeout:3000});
      await page.locator('body[data-ready=true]').waitFor();
      const start=await geometry();
      await actions('load').click();
      const requestDeadline=Date.now()+1200;
      while(!session.requested && Date.now()<requestDeadline)await new Promise(resolve=>setTimeout(resolve,15));
      await frames(page);
      const pending=await geometry();
      const requested=session.requested;
      release();
      await decode();
      await frames(page);
      const grown=await geometry();
      const initialOk=countAndXY(start)&&matches(start,f.initial,all)&&start.cards.every((r,i)=>near(r.height,f.rows[i].height))&&near(start.camera.x,f.settings.camera.x)&&near(start.camera.y,f.settings.camera.y)&&near(start.camera.scale,f.settings.camera.scale)&&!start.photo;
      const decoded=grown.photo?.height===f.grow&&grown.photo?.width===f.rows[0].width-2&&grown.photo?.parent===f.rows[0].id&&near(grown.cards[0].height,f.rows[0].height+f.grow);
      add('load_boundary',initialOk&&requested===1&&!pending.photo?.height&&equal(start,pending,all)&&camera(start,pending)&&decoded,{start,pending,grown,requested});
      if(kind==='chain')add('relay_minimum',decoded&&countAndXY(grown)&&matches(grown,f.final,[0,1,2]),{actual:grown.cards,expected:f.final,gap:f.settings.gap});
      add('component_boundary',decoded&&countAndXY(grown)&&matches(grown,f.final,kind==='chain'?[3]:[0,1,2,3]),{actual:grown.cards,expected:f.final});
      const description=page.locator('[data-card]').filter({has:page.locator('img[data-photo]')}).locator('[data-body]');
      const beforeText=await description.textContent();
      await actions('same').click();
      await frames(page);
      const same=await geometry(), updated=await description.textContent();
      await actions('zoom').click();
      await frames(page);
      const zoom=await geometry();
      await actions('load').click();
      await frames(page);
      const duplicateCount=await page.locator('img[data-photo]').count(), again=await geometry();
      await actions('shrink').click();
      await frames(page);
      const shrink=await geometry();
      await actions('load').click();
      await decode();
      await frames(page);
      const reload=await geometry();
      const quiet=beforeText!==updated&&camera(start,grown)&&camera(grown,same)&&near(zoom.camera.scale,f.settings.camera.alternateScale)&&near(zoom.camera.x,same.camera.x)&&near(zoom.camera.y,same.camera.y)&&camera(zoom,again)&&camera(zoom,shrink)&&camera(zoom,reload)&&[same,zoom,again,shrink,reload].every(g=>equal(grown,g,all)&&countAndXY(g))&&duplicateCount===1&&near(again.cards[0].height,grown.cards[0].height)&&near(shrink.cards[0].height,start.cards[0].height)&&!shrink.photo&&near(reload.cards[0].height,grown.cards[0].height)&&reload.photo?.height===f.grow;
      add('quiet_camera',quiet,{same,zoom,shrink,reload,duplicateCount,descriptionUpdated:beforeText!==updated});
      extras.push({scenario:kind,fixture:f.settings,camera:[start.camera,zoom.camera]});
    }catch(error){
      for(const c of rubric.criteria)if((c.id!=='relay_minimum'||kind==='chain')&&!checks[c.id].some(x=>x.scenario===kind))add(c.id,false,{error:String(error.message).slice(0,600)});
    }finally{release();await ctx.close();sessions.delete(key);}
  }
  fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify({checks,fixtures:extras},null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const rows=checks[c.id], passed=rows.length>0&&rows.every(row=>row.ok);
    return {...c,score:passed?c.max_score:0,status:passed?'passed':'failed',evidence:['checks.json'],reason:passed?'Rendered geometry and browser actions matched':'A browser observation differs from the documented contract'};
  });
}catch(error){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator browser, fixture, or evidence unavailable: '+error.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(server)server.closeAllConnections(),await new Promise(ok=>server.close(ok));
  if(fingerprint(root).fingerprint!==files.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
