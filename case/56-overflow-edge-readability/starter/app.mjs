import {installEdges} from './edge.mjs';
const fixture=await fetch('./fixture.json').then(r=>r.json());
const rail=document.querySelector('[data-rail]'),records=rail.querySelector('.records');
records.style.setProperty('--ink',fixture.ink);
const rows=new Map();
for(const item of fixture.records){
  const row=document.createElement('article');row.dataset.record=item.id;
  const body=document.createElement('div');body.className='row-content';body.style.setProperty('--base',item.height+'px');
  const caption=document.createElement('p');caption.dataset.caption='';caption.textContent=item.caption;
  const mark=document.createElement('button');mark.dataset.mark='';mark.textContent='Mark';mark.setAttribute('aria-pressed','false');
  mark.addEventListener('click',()=>{const on=mark.getAttribute('aria-pressed')!=='true';mark.setAttribute('aria-pressed',String(on));mark.textContent=on?'Marked':'Mark';});
  body.append(caption,mark);row.append(body);records.append(row);rows.set(item.id,row);
}
function clear(id){rows.get(id)?.querySelector('[data-picture]')?.remove();}
function detail({id,src}){const row=rows.get(id);if(!row||typeof src!=='string')return;clear(id);const image=document.createElement('img');image.dataset.picture='';image.alt='Sample detail';image.src=src;row.append(image);}
window.addEventListener('gallery:detail',e=>detail(e.detail));
window.addEventListener('gallery:clear',e=>clear(e.detail.id));
const demo=fixture.records[1].id;
document.querySelector('[data-more]').addEventListener('click',()=>detail({id:demo,src:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="120"><rect width="48" height="120" fill="#b8d6d0"/><circle cx="24" cy="60" r="18" fill="#46685f"/></svg>')}));
document.querySelector('[data-clear]').addEventListener('click',()=>clear(demo));
installEdges(rail,records);
