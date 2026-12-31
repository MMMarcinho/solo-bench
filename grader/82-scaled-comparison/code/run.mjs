import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='82-scaled-comparison';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const fixture=read('../../../case/'+id+'/starter/fixture.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const source=fs.realpathSync(values.candidate),snapshot=fingerprint(source),output=path.resolve(values.output);
fs.mkdirSync(output);
const checks={},evidence='comparison.json';
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:snapshot.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let browser,server;
const near=(a,b,t=2)=>Number.isFinite(a)&&Math.abs(a-b)<=t;
const record=(k,ok,details)=>{(checks[k]??=[]).push({ok:!!ok,...details});};
const imageMatch=(actual,expect,density)=>actual&&actual.nw===expect.width*density&&actual.nh===expect.height*density&&JSON.stringify(actual.rgb)===JSON.stringify(expect.color);
const ratio=(actual,expect)=>actual?.w>0&&actual?.h>0&&Math.abs(actual.h-actual.w*expect.height/expect.width)<=2;
try{
 const {chromium}=await import('playwright');
 if(values.chromium&&!fs.existsSync(values.chromium))throw Error('Chromium unavailable');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 server=http.createServer((req,res)=>{
   const uri=new URL(req.url,'http://local.invalid').pathname;
   if(uri==='/fixture.json'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(fixture));return;}
   const rel=uri==='/'?'index.html':decodeURIComponent(uri.slice(1));
   if(!Object.hasOwn(snapshot.files,rel)){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'}[path.extname(rel)]??'application/octet-stream'});
   res.end(fs.readFileSync(path.join(source,rel)));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const base='http://127.0.0.1:'+server.address().port;
 const measure=page=>page.evaluate(async()=>{
   const images={};
   for(const key of ['reference','target','draft']){
     const img=document.querySelector('img[data-'+key+']');
     if(!img){images[key]=null;continue;}
     try{await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('decode timeout')),1000))]);}catch{}
     const box=img.getBoundingClientRect();
     let rgb=null;
     if(img.naturalWidth&&img.naturalHeight){
       const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
       const ctx=canvas.getContext('2d');
       try{ctx.drawImage(img,Math.floor(img.naturalWidth/2),Math.floor(img.naturalHeight/2),1,1,0,0,1,1);rgb=Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);}catch{}
     }
     let clipped=false;
     for(let a=img.parentElement;a&&a!==document.body;a=a.parentElement){
       const css=getComputedStyle(a),r=a.getBoundingClientRect();
       if(/hidden|clip|scroll|auto/.test(css.overflowX)&&(box.x<r.x-1||box.right>r.right+1))clipped=true;
       if(/hidden|clip|scroll|auto/.test(css.overflowY)&&(box.y<r.y-1||box.bottom>r.bottom+1))clipped=true;
     }
     images[key]={nw:img.naturalWidth,nh:img.naturalHeight,rgb,x:box.x,y:box.y,w:box.width,h:box.height,right:box.right,bottom:box.bottom,visible:box.width>0&&box.height>0&&getComputedStyle(img).visibility==='visible',clipped};
   }
   return {...images,overflow:document.documentElement.scrollWidth>innerWidth+1,viewport:innerWidth,selected:document.querySelector('[data-snapshot]')?.value,density:document.querySelector('[data-density]')?.value};
 });
 const pair=(m,row,d)=>imageMatch(m.reference,row.reference,d)&&imageMatch(m.target,row.target,d);
 const choose=(page,key,val)=>page.locator('[data-'+key+']').selectOption(String(val));
 const first=fixture.saved[0],second=fixture.saved[1],third=fixture.saved[2];
 async function trial(key,work){
  const ctx=await browser.newContext({viewport:{width:1050,height:760}});
  await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')||r.request().url().startsWith('data:')?r.continue():r.abort());
  const page=await ctx.newPage();page.setDefaultTimeout(2200);
  try {
   await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   await page.locator('[data-snapshot] option').first().waitFor({state:'attached'});
   await work(page);
  }catch(e){record(key,false,{error:e.message.slice(0,500)});}
  finally{await ctx.close();}
 }
 await trial('snapshot_identity',async page=>{
   for(const row of [first,third,second,first]){
    await choose(page,'snapshot',row.id);
    const m=await measure(page);record('snapshot_identity',m.selected===row.id&&pair(m,row,1),{id:row.id,m});
   }
 });
 await trial('draft_isolation',async page=>{
   await choose(page,'snapshot',second.id);
   let m=await measure(page);
   record('draft_isolation',pair(m,second,1)&&imageMatch(m.draft,fixture.drafts[0],1),{m});
   await page.locator('[data-edit]').click();m=await measure(page);
   record('draft_isolation',pair(m,second,1)&&imageMatch(m.draft,fixture.drafts[1],1),{m});
   await choose(page,'snapshot',first.id);await choose(page,'snapshot',second.id);m=await measure(page);
   record('draft_isolation',pair(m,second,1)&&imageMatch(m.draft,fixture.drafts[1],1),{m});
   await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-snapshot] option').first().waitFor({state:'attached'});m=await measure(page);
   record('draft_isolation',m.selected===first.id&&pair(m,first,1)&&imageMatch(m.draft,fixture.drafts[0],1),{m});
 });
 await trial('pixel_density',async page=>{
   for(const row of [first,third]){
    await choose(page,'snapshot',row.id);
    for(const d of [1,2,1]){
     await choose(page,'density',d);const m=await measure(page);
     record('pixel_density',[[m.reference,row.reference],[m.target,row.target],[m.draft,fixture.drafts[0]]].every(([a,e])=>a?.nw===e.width*d&&a?.nh===e.height*d)&&near(m.reference?.w,row.reference.width)&&near(m.target?.w,row.target.width)&&near(m.draft?.w,fixture.drafts[0].width),{id:row.id,d,m});
    }
   }
 });
 await trial('aspect_ratio',async page=>{
   for(const row of [first,second,third]){
    await choose(page,'snapshot',row.id);
    for(const d of [1,2]){
     await choose(page,'density',d);const m=await measure(page);
     record('aspect_ratio',ratio(m.reference,row.reference)&&ratio(m.target,row.target)&&near(m.reference?.w,m.target?.w),{id:row.id,d,m});
    }
   }
 });
 await trial('responsive',async page=>{
   const row=fixture.saved.reduce((a,b)=>a.reference.width>b.reference.width?a:b);
   await choose(page,'snapshot',row.id);
   for(const width of [1050,310,430,1050]){
    await page.setViewportSize({width,height:760});const m=await measure(page);
    const a=m.reference,b=m.target;
    const contained=x=>x?.visible&&!x.clipped&&x.x>=-1&&x.right<=width+1&&x.w>0;
    const desktop=contained(a)&&contained(b)&&Math.abs(a.y-b.y)<4&&a.right<=b.x+1&&near(a.w,row.reference.width)&&near(b.w,row.target.width);
    const narrow=contained(a)&&contained(b)&&a.bottom<=b.y+1&&near(a.w,b.w)&&a.w<=row.reference.width+1;
    record('responsive',!m.overflow&&(width<=600?narrow:desktop),{width,m});
   }
 });
 fs.writeFileSync(path.join(output,evidence),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const ok=checks[c.id]?.length&&checks[c.id].every(x=>x.ok);return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:[evidence],reason:ok?'解码结果与浏览器实测符合契约':'至少一项实际观察不符合契约'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','独立评测环境不可用：'+e.message));}
finally{
 if(browser)await browser.close().catch(()=>{});
 if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 if(fingerprint(source).fingerprint!==snapshot.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选目录在评测期间改变'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
