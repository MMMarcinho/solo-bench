import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='29-dispatch-image-draft';
const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=json('../rubric.json'), task=json('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const root=fs.realpathSync(values.candidate), files=fingerprint(root), output=path.resolve(values.output);
fs.mkdirSync(output);
const checks={};
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let browser, server;
const seen=new Map(), contexts=new Set(), accepted=new Set();
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const fixture=new URL('../private-scenario.json',import.meta.url);
try{
  const seed=fs.existsSync(fixture)?json('../private-scenario.json').seed:207;
  if(!Number.isSafeInteger(seed)||seed<1||seed>100000) throw Error('Invalid evaluator seed');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  let sequence=0;
  server=http.createServer(async (req,res)=>{
    try{
      const uri=new URL(req.url,'http://local.invalid').pathname;
      const session=new URL(req.headers.referer??'http://local.invalid/','http://local.invalid').searchParams.get('session');
      if(uri==='/clipboard-oracle'){res.writeHead(200,{'Content-Type':'text/html'}).end('<textarea aria-label="Oracle"></textarea>');return;}
      if(uri==='/config.json'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({submit:'/receiver/'+seed+'/'+session}));return;}
      if(req.method==='POST'){
        const tail=uri.split('/').at(-1);
        const key=seen.has(tail)?tail:session;
        const rows=seen.get(key);
        if(!rows){res.writeHead(404).end();return;}
        const row={uri,fields:[],valid:false};
        rows.push(row);
        if(!accepted.has(uri)){res.writeHead(404).end();return;}
        try {
          const chunks=[];let size=0;
          for await(const chunk of req){
            size+=chunk.length;
            if(size>1000000){res.writeHead(413).end();return;}
            chunks.push(chunk);
          }
          const data=await new Request('http://local.invalid/',{method:'POST',headers:{'content-type':req.headers['content-type']??''},body:Buffer.concat(chunks)}).formData();
          for(const [key,value] of data) row.fields.push(typeof value==='string'?{key,value}:{key,type:value.type,bytes:Buffer.from(await value.arrayBuffer()).toString('base64')});
          row.valid=true;res.writeHead(200).end('accepted');
        } catch {res.writeHead(400).end('bad payload');}
        return;
      }
      const file=uri==='/'?'index.html':decodeURIComponent(uri.slice(1));
      if(!Object.hasOwn(files.files,file)){res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream'}).end(fs.readFileSync(path.join(root,file)));
    } catch {if(!res.headersSent)res.writeHead(500);res.end();}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  const base='http://127.0.0.1:'+server.address().port;
  const state=async(ctx,n)=>{
    const oracle=await ctx.newPage();
    await oracle.goto(base+'/clipboard-oracle');
    await oracle.locator('textarea').focus();
    await oracle.evaluate(()=>document.addEventListener('paste',event=>{
      window.probe={trusted:event.isTrusted,count:event.clipboardData.files.length,type:event.clipboardData.files[0]?.type,text:event.clipboardData.getData('text/plain')};
    }));
    const expected=await oracle.evaluate(async n=>{
      const c=document.createElement('canvas');
      c.width=7+n%9;c.height=5+n%7;
      const g=c.getContext('2d',{willReadFrequently:true});
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
        g.fillStyle='rgb('+[(n+x*39+y*17)%256,(n*13+x*3+y*23)%256,(n*5+x*11+y*43)%256].join(',')+')';
        g.fillRect(x,y,1,1);
      }
      const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
      return {w:c.width,h:c.height,rgba:[...g.getImageData(0,0,c.width,c.height).data]};
    },n);
    await oracle.keyboard.press('ControlOrMeta+V');
    assert.deepEqual(await oracle.evaluate(()=>window.probe),{trusted:true,count:1,type:'image/png',text:''});
    return {oracle,expected};
  };
  const pause=page=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  async function scenario(criterion,start,body){
    const ctx=await browser.newContext({viewport:{width:760+seed%100,height:650}});
    contexts.add(ctx);
    await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
    await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    const sid='draft-'+(++sequence)+'-'+(seed*29%1999);
    const url='/receiver/'+seed+'/'+sid, rows=[];
    seen.set(sid,rows); accepted.add(url);
    const {oracle,expected}=await state(ctx,seed+sequence*173);
    const page=await ctx.newPage();
    page.setDefaultTimeout(1400);
    const editor=page.locator('[data-draft]:visible'),chips=page.locator('[data-remove-image]:visible');
    const title='Station '+(seed+sequence*13)+' · north/ridge';
    const choose=async name=>{
      await page.locator('[data-view="'+name+'"]').click();
      await page.locator('[data-active-view="'+name+'"]').waitFor();
    };
    const paste=async()=>{
      await editor.focus();
      await page.keyboard.press('ControlOrMeta+V');
      await pause(page);
    };
    const verifyDraft=async(count,body=title)=>{
      assert.equal(await editor.inputValue(),body);
      assert.equal(await chips.count(),count);
    };
    const delivery=async(text,image)=>{
      assert.equal(rows.length,0,'Draft operations must not deliver');
      const submitted=page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===base+url,{timeout:1700});
      await Promise.all([submitted,page.locator('[data-send]:visible').click()]);
      await page.waitForFunction(()=>document.querySelector('[data-draft]')?.value==='',{},{timeout:1400});
      const active=await page.locator('[data-active-view]:visible').getAttribute('data-active-view');
      await choose(active==='map'?'inbox':'map');
      await verifyDraft(0,'');
      // A bounded settle window catches duplicate dispatch scheduled just after success.
      await new Promise(ok=>setTimeout(ok,160));
      assert.equal(rows.length,1,'Exactly one delivery expected');
      const [row]=rows;
      assert.equal(row.uri,url);
      assert.equal(row.valid,true);
      assert.deepEqual(row.fields.filter(f=>f.key==='text'),[{key:'text',value:text}]);
      assert.deepEqual(row.fields.map(f=>f.key).sort(),image?['image','text']:['text']);
      if(image){
        const file=row.fields.find(f=>f.key==='image');
        assert.equal(file.type,'image/png');
        assert.ok(file.bytes.length<1000000);
        const decoded=await oracle.evaluate(async b64=>{
          const bytes=Uint8Array.from(atob(b64),x=>x.charCodeAt(0));
          if(![137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b)) throw Error('Invalid PNG signature');
          const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
          const c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;
          if(c.width>100||c.height>100)throw Error('Unexpected bitmap dimensions');
          const g=c.getContext('2d');g.drawImage(bitmap,0,0);bitmap.close();
          return {w:c.width,h:c.height,rgba:[...g.getImageData(0,0,c.width,c.height).data]};
        },file.bytes);
        assert.deepEqual(decoded,expected);
      }
    };
    try{
      await page.goto(base+'/?session='+sid,{waitUntil:'domcontentloaded',timeout:3500});
      await editor.waitFor();
      if(start==='map')await choose('map');
      await editor.fill(title);
      const resize=()=>page.setViewportSize({width:326+seed%60,height:540+seed%50});
      await body({editor,chips,choose,paste,verifyDraft,delivery,rows,title,resize,oracle,page});
      checks[criterion]={ok:true};
    }catch(error){checks[criterion]={ok:false,reason:String(error.message).slice(0,700)};}
    finally{await ctx.close();contexts.delete(ctx);}
  }
  await scenario('native_paste','inbox',async({paste,verifyDraft,rows})=>{await paste();await verifyDraft(1);assert.equal(rows.length,0);});
  await scenario('view_continuity','map',async({paste,verifyDraft,choose,resize,rows})=>{
    await paste();await choose('inbox');await resize();await verifyDraft(1);await choose('map');await verifyDraft(1);assert.equal(rows.length,0);
  });
  await scenario('exact_delivery','inbox',async({paste,choose,resize,delivery,editor,title})=>{
    await paste();await choose('map');await resize();await editor.fill(title+' recorded');await delivery(title+' recorded',true);
  });
  await scenario('removal','inbox',async({paste,choose,chips,verifyDraft,delivery,title})=>{
    await paste();await choose('map');await chips.click();await verifyDraft(0);await choose('inbox');await verifyDraft(0);await delivery(title,false);
  });
  await scenario('text_only','map',async({oracle,editor,page,choose,delivery,title,verifyDraft})=>{
    await oracle.bringToFront();
    await oracle.evaluate(t=>navigator.clipboard.writeText(t),'Plain '+title);
    await page.bringToFront();await editor.fill('');await editor.focus();
    await page.keyboard.press('ControlOrMeta+V');await verifyDraft(0,'Plain '+title);await choose('inbox');
    await delivery('Plain '+title,false);
  });
  fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify(checks,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id].ok?'passed':'failed',score:checks[c.id].ok?c.max_score:0,evidence:['checks.json'],reason:checks[c.id].ok?'Browser and receiver observations matched':checks[c.id].reason}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator browser, clipboard or fixture unavailable: '+e.message));}
finally{
  for(const ctx of contexts)await ctx.close().catch(()=>{});
  if(browser)await browser.close().catch(()=>{});
  if(server)server.closeAllConnections(),await new Promise(ok=>server.close(ok));
  if(fingerprint(root).fingerprint!==files.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
