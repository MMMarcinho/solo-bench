import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='15-board-render-isolation';
const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=json('../../../case/'+id+'/case.json'), rubric=json('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(candidate);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(out);
const standard={
  keys:['yellow','orchid','kite','meadow'],
  texts:['窗口','木桥','窗口','下一站'],
  replacement:'木桥（新）',
  poses:[[13,-7,1.12],[31,9,0.81],[-12,-11,1.26],[0,0,1],[17,6,0.94]]
};
const uri='http://board-fixture.test';
let browser;
const all=Object.fromEntries(rubric.criteria.map(c=>[c.id,false]));
try{
  const f=new URL('../private-scenario.json',import.meta.url);
  const s=fs.existsSync(f)?json('../private-scenario.json'):standard;
  if(s.keys?.length!==4||new Set(s.keys).size!==4||s.keys.some(k=>typeof k!=='string'||!k.trim())
     ||s.texts?.length!==4||s.texts.some(t=>typeof t!=='string')||s.texts[0]!==s.texts[2]
     ||typeof s.replacement!=='string'||s.replacement===s.texts[1]
     ||!Array.isArray(s.poses)||s.poses.length<4||s.poses.length>20
     ||s.poses.some(p=>p.length!==3||p.some(n=>!Number.isFinite(n))||p[2]<=0)
     ||!s.poses.some(p=>p[0]===0&&p[1]===0&&p[2]===1)) throw Error('评分场景不合法');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser_version=browser.version();
  const page=await browser.newPage();
  const html=`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box;overflow-anchor:none}body{margin:0}.board{position:relative;width:640px;height:360px;overflow:hidden}
    article{width:220px;height:62px;margin:0;padding:4px;border:1px solid #888}
    </style><div id="first" class="board"></div><div id="second" class="board"></div>`;
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==uri)return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
    const rel=decodeURIComponent(url.pathname.slice(1));
    if(!Object.hasOwn(before.files,rel))return route.fulfill({status:404,body:'not found'});
    return route.fulfill({path:path.join(candidate,rel)});
  });
  await page.goto(uri);
  let obs;
  try{
    obs=await page.evaluate(async s=>{
      const {Board}=await import('/board.js');
      const first=document.querySelector('#first'),second=document.querySelector('#second');
      const make=([id,text])=>({id,text});
      const [a,b,c,newId]=s.keys;
      const rows=s.keys.slice(0,3).map((k,i)=>make([k,s.texts[i]]));
      const build=()=>{
        const calls=[];
        const renderBody=({id,text})=>{
          const el=document.createElement('section');el.setAttribute('data-measure','');
          const copy=document.createElement('strong');copy.textContent=text;
          const control=document.createElement('input');control.type='checkbox';
          el.append(copy,control);calls.push({id,text,el});
          return el;
        };
        return {calls,renderBody};
      };
      const r=build(),r2=build();
      const board=new Board(first,r),side=new Board(second,r2);
      const list=root=>[...root.querySelectorAll('[data-record]')];
      const key=(root,k)=>list(root).find(el=>el.dataset.record===k)?.querySelector('[data-measure]');
      const text=(root,k)=>key(root,k)?.querySelector('strong')?.textContent;
      const names=root=>list(root).map(el=>el.dataset.record);
      const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
      const near=(n,m)=>Math.abs(n-m)<=0.12;
      const geometry=(root,k)=>{
        const el=key(root,k);
        if(!el)return null;
        const b=el.getBoundingClientRect(),ref=root.getBoundingClientRect();
        return [b.left-ref.left,b.top-ref.top,b.width,b.height];
      };
      const pose=(obj,p)=>obj.setViewport({x:p[0],y:p[1],scale:p[2]});
      // Two boards intentionally use the same ID and text; sharing a content
      // cache across these callback domains is a real error.
      side.setRecords([make([a,s.texts[0]])]);
      board.setRecords(rows);
      const original=new Map(rows.map(({id})=>[id,key(first,id)]));
      const initial=rows.every(({id,text:t})=>r.calls.filter(x=>x.id===id&&x.text===t&&x.el===original.get(id)).length===1)
        &&r.calls.length===3&&eq(names(first),[a,b,c])&&r2.calls.length===1&&r2.calls[0].el===key(second,a);
      const cb=original.get(a)?.querySelector('input');cb?.click();
      const other=key(second,a),otherBox=geometry(second,a),base=geometry(first,a);
      const camera=[];
      for(const p of s.poses){
        pose(board,p);
        const after=geometry(first,a);
        camera.push({p,after,math:!!(base&&after&&after.every((n,i)=>near(n,base[i]*p[2]+(i<2?p[i]:0)))),
          stable:rows.every(({id})=>!!original.get(id)&&key(first,id)===original.get(id))
            && cb?.checked===true && r.calls.length===3 && key(second,a)===other
            && r2.calls.length===1 && eq(geometry(second,a),otherBox)});
      }
      // Snapshot tests start with fresh content so a camera-only regression
      // cannot taint later DOM identity checks.
      {
      first.replaceChildren();
      const r=build(),board=new Board(first,r);
      pose(board,s.poses.at(-1));
      board.setRecords(rows.map(x=>({...x})));
      const original=new Map(rows.map(({id})=>[id,key(first,id)]));
      const cb=original.get(a)?.querySelector('input');cb?.click();
      const priorPose=geometry(first,a), count=r.calls.length;
      board.setRecords([rows[2],rows[0],rows[1]].map(x=>({...x})));
      const snap={nodes:[c,a,b].every(k=>!!original.get(k)&&key(first,k)===original.get(k)),
                  count:r.calls.length-count,order:names(first),control:cb?.checked===true};
      const box=geometry(first,c); // c is now in the original first slot.
      snap.keptViewport=!!(box&&priorPose&&box.every((n,i)=>near(n,priorPose[i])));
      const callsBefore=r.calls.length;
      const changed=make([b,s.replacement]), created=make([newId,s.texts[3]]);
      board.setRecords([rows[0],changed,created]);
      const changedBox=geometry(first,a);
      const beforeNext=r.calls.slice(callsBefore);
      const live=beforeNext.length===2&&[[b,changed.text],[newId,created.text]].every(([k,t])=>
         text(first,k)===t&&beforeNext.some(x=>x.id===k&&x.text===t&&x.el===key(first,k)))
         &&eq(names(first),[a,b,newId])&&key(first,c)===undefined
         &&key(first,a)===original.get(a)&&cb?.checked===true
         &&!!(changedBox&&priorPose&&changedBox.every((n,i)=>near(n,priorPose[i])));
      const restoreBefore=r.calls.length;
      board.setRecords([created,rows[2],rows[0],changed].map(x=>({...x})));
      const restored=key(first,c);
      const fresh=!!restored&&restored!==original.get(c)
        &&r.calls.length===restoreBefore+1&&r.calls.at(-1).id===c&&r.calls.at(-1).el===restored
        &&eq(names(first),[newId,c,a,b])&&text(first,c)===rows[2].text&&key(second,a)===other&&r2.calls.length===1;
      return {initial,camera,snap,live,fresh,pass:{
        camera_geometry:camera.every(t=>t.math),
        camera_isolation:initial&&camera.every(t=>t.stable),
        retained_snapshot:snap.nodes&&snap.count===0&&eq(snap.order,[c,a,b])&&snap.control&&snap.keptViewport,
        live_update:live&&fresh
      }};
      }
    },s);
  }catch(e){
    obs={pass:all,failure:e.name};
    if(!browser.isConnected()||page.isClosed())throw Error('Browser lost during measurement');
  }
  const name='viewport-observations.json';
  fs.writeFileSync(path.join(out,name),JSON.stringify(obs,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{const passed=obs.pass[c.id]===true;
    return {...c,status:passed?'passed':'failed',score:passed?c.max_score:0,reason:passed?'浏览器观测满足契约':'浏览器观测未满足契约，见证据',evidence:[name]};});
}catch(e){
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','浏览器、评分输入或证据不可用：'+e.message));
}finally{
  await browser?.close().catch(()=>{});
  if(fingerprint(candidate).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选发生改动'));
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
