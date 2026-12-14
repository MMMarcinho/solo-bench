import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='27-delivered-palette';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,o)=>fs.writeFileSync(p,JSON.stringify(o)+'\n');
const rubric=read(new URL('../rubric.json',import.meta.url));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const root=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(root);
const result={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,
 candidate_fingerprint:initial.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const pilot=()=>spawnSync(process.execPath,['-e','process.exit(0)'],{timeout:2000});
const single=s=>{try{const line=s.trim();return line.includes("\n")?null:JSON.parse(line)}catch{return null}};
function matches(image,w,h,rgb){
  if(typeof image!=='string') return false;
  const b=Buffer.from(image,'base64'), head=Buffer.from(`P6\n${w} ${h}\n255\n`);
  return b.toString('base64')===image && b.subarray(0,head.length).equals(head) &&
    b.subarray(head.length).equals(Buffer.from(rgb));
}
fs.mkdirSync(output,{recursive:true});
const evidence='delivery.json';
let temp;
try {
  const seed=Number(process.env.SOLO27_SEED ?? '0');
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||pilot().status!==0) throw Error('Invalid evaluator seed or Node runtime');
  temp=fs.mkdtempSync(path.join(os.tmpdir(),'palette-'));
  const name=seed?'lake-'+seed.toString(36):'fern';
  const w=seed%4+3, h=seed%3+2, initialUses=seed%23;
  const rgb=Array.from({length:w*h*3},(_,i)=>(Math.imul(seed+i,67)+i*i)%256&255);
  const catalog=path.join(temp,'cabinet.json'), asset=path.join(temp,'specimen.json');
  const other=path.join(temp,'ignored.json'), malformed=path.join(temp,'bad.json');
  const entries={[name]:{uses:initialUses,file:'specimen.json',caption:'保留'},reserve:{uses:7,file:'ignored.json'},
    ghost:{uses:12,file:'missing.json'},damaged:{uses:4,file:'bad.json'}};
  const data={entries,label:'private fixture'};
  write(catalog,data);write(asset,{width:w,height:h,rgb});
  write(other,{width:1,height:1,rgb:[9,8,7]});
  write(malformed,{width:1,height:1,rgb:[-1,7,8]});
  const snapshots=()=>[catalog,asset,other,malformed].map(p=>fs.existsSync(p)?fs.readFileSync(p).toString('base64'):null);
  function invoke(...args){
    const r=spawnSync(process.execPath,[path.join(root,'swatch.mjs'),args[0],catalog,...args.slice(1)],
      {cwd:temp,encoding:'utf8',timeout:2200,maxBuffer:4*1024*1024});
    return {exit:r.status,out:r.stdout??'',err:r.stderr??'',processError:r.error?.code??null};
  }
  const first=snapshots(), prereads=[name,'ghost'].map(n=>invoke('preview',n));
  const preview=eq(first,snapshots()) && prereads.every((r,i)=>r.exit===0&&eq(single(r.out),
    {id:[name,'ghost'][i],uses:[initialUses,12][i]}));
  const failed=[];
  for (const [target,width] of [[name,'-2'],[name,'1.5'],[name,'65'],['ghost','2'],['damaged','2'],['unknown','2']]){
    const before=snapshots(), r=invoke('use',target,width);
    failed.push({target,width,exit:r.exit,ok:r.exit===2&&!r.processError&&!r.out.trim()&&!!r.err.trim()&&eq(before,snapshots())});
  }
  const badPreview=invoke('preview','unknown');
  const rejects=failed.every(r=>r.ok)&&badPreview.exit===2&&!badPreview.out.trim();
  // Restore the test fixture so a failed rejection does not double-penalize valid delivery.
  snapshots().forEach((item,i)=>{if(item!==first[i])fs.writeFileSync([catalog,asset,other,malformed][i],Buffer.from(first[i],'base64'));});
  const delivered=[];
  for(const [i,ow] of [1,w+2].entries()){
    const expectedUses=initialUses+i+1, oh=Math.max(1,Math.round(h*ow/w));
    const bytes=Array.from({length:ow*oh*3},(_,j)=>{
      const pixel=Math.floor(j/3), source=Math.floor(Math.floor(pixel/ow)*h/oh)*w+Math.floor((pixel%ow)*w/ow);
      return rgb[3*source+j%3];
    });
    const r=invoke('use',name,String(ow)), obj=single(r.out);
    let actual;try{actual=read(catalog)}catch{}
    const expected=structuredClone(data);expected.entries[name].uses=expectedUses;
    const check=invoke('preview',name);
    delivered.push({width:ow,height:oh,exit:r.exit,image:r.exit===0&&obj?.id===name&&matches(obj?.image,ow,oh,bytes)&&eq(snapshots().slice(1),first.slice(1)),
      state:obj?.uses===expectedUses&&eq(actual,expected)&&check.exit===0&&eq(single(check.out),{id:name,uses:expectedUses})});
  }
  write(path.join(output,evidence),{seed,preview,rejects,failed,delivered});
  const conditions={preview,delivered_image:delivered.every(r=>r.image),accounting:delivered.every(r=>r.state),failure_no_publication:rejects};
  result.criteria=rubric.criteria.map(c=>({...c,status:conditions[c.id]?'passed':'failed',
    score:conditions[c.id]?c.max_score:0,evidence:[evidence],reason:conditions[c.id]?'独立 CLI 与字节核对通过':'独立 CLI 或持久状态不符合契约'}));
} catch(error) {
  result.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',error.message));
} finally {
  if(temp)fs.rmSync(temp,{recursive:true,force:true});
  if(fingerprint(root).fingerprint!==initial.fingerprint)
    result.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during grading'));
  write(path.join(output,'result.json'),result);
  process.exitCode=result.criteria.some(c=>c.status==='blocked')?2:result.criteria.some(c=>c.status==='failed')?1:0;
}
