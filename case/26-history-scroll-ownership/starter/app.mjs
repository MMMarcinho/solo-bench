import { connectScroll } from './follow.mjs';
const data=await fetch('./fixture.json').then(r=>r.json());
const area=document.querySelector('[data-history]'),draft=document.querySelector('[data-draft]');
area.style.setProperty('--rail-height',data.railHeight+'px');
const byId=new Map();
function add(id,text,minHeight,flag=''){
  const row=document.createElement('article');
  row.dataset.record=id;
  row.style.minHeight=minHeight+'px';
  if(flag)row.setAttribute('data-'+flag,'');
  const p=document.createElement('strong');
  p.textContent=text; row.append(p); area.append(row); byId.set(id,row);
  return row;
}
for(const row of data.rows)add(row.id,row.label,row.height);
const control=connectScroll(area);
let counter=0, tail;
draft.form.addEventListener('submit',e=>{
  e.preventDefault();
  const text=draft.value.trim();
  if(!text)return;
  const row=add(data.prefix+'-'+(++counter),text,data.outboundHeight,'outbound');
  row.dataset.replyGroup=data.group;
  if(tail)tail.remove();
  tail=add('incoming-reply','Receiving updates…',data.tailHeight,'tail');
  tail.dataset.replyGroup=data.group;
  control.sent(row);
  draft.value='';
});
addEventListener('field:update',e=>{
  const u=e.detail,row=byId.get(u?.id);
  if(!row)return;
  if(u.kind==='memo'){
    const p=document.createElement('p');
    p.textContent='Background log detail';
    p.style.minHeight=u.pixels+'px';
    row.append(p);
    control.growth();
  }else if(u.kind==='media'){
    const img=document.createElement('img');
    img.alt='Attached dispatch marker';
    img.addEventListener('load',()=>control.growth(),{once:true});
    img.src=u.src;
    row.append(img);
  }
});
