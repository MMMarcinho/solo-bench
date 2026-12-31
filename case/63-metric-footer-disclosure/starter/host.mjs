import {installFooters} from './footer.mjs';
const workspace=document.querySelector('#workspace');
const records=new Map(), clicks=[], kinds=['activity','quota','budget'];let serial=0, submits=0;
function fill(id, words){
 const record=records.get(id);record.stats.replaceChildren();record.nodes=[];
 kinds.forEach((kind,i)=>{const b=document.createElement('button');b.type='button';b.dataset.kind=kind;b.setAttribute('aria-label',kind);const s=document.createElement('span');s.textContent=words[i];b.append(s);b.addEventListener('click',()=>clicks.push(id+':'+kind));record.stats.append(b);record.nodes.push(b);});
}
function add(id,width,words,nativeId=''){
 const form=document.createElement('form');form.className='editor';form.dataset.editor=id;form.style.width=width+'px';
 const draft=document.createElement('textarea');draft.setAttribute('aria-label','草稿 '+id);
 const stats=document.createElement('div');stats.className='stats';if(nativeId)stats.id=nativeId;
 form.append(draft,stats);form.addEventListener('submit',e=>{e.preventDefault();submits++;});workspace.append(form);
 records.set(id,{form,draft,stats,nodes:[]});fill(id,words);api?.refresh();
}
let api=null;
const defaultWords=['活动记录包括很多已完成操作与仍需复核的历史信息','容量统计与额外配额均保留完整数目及说明','预算剩余和到期信息'];
add('a',320,defaultWords,'host-metrics');add('b',360,defaultWords);
api=installFooters(workspace);api.refresh();
document.querySelector('#add').onclick=()=>add('extra'+(++serial),300,defaultWords);
window.fixture={add,fill:(id,w)=>{fill(id,w);api.refresh();},clear:id=>{records.get(id).stats.replaceChildren();records.get(id).nodes=[];api.refresh();},update:(id,w)=>{records.get(id).nodes.forEach((b,i)=>b.firstChild.textContent=w[i]);api.refresh();},remove:id=>{records.get(id).form.remove();records.delete(id);api.refresh();},refresh:()=>api.refresh(),dispose:()=>api.dispose(),clicks,submits:()=>submits,originals:id=>records.get(id).nodes.every(b=>b.parentElement===records.get(id).stats),nativeId:id=>records.get(id).stats.id};
