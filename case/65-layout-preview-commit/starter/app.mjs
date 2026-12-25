const initial=await fetch('fixture.json').then(r=>r.json());
const key='trail-layout-v1',grid=document.querySelector('[data-grid]'),undo=document.querySelector('[data-undo]'),mode=document.querySelector('[data-mode]');
let state=JSON.parse(localStorage.getItem(key)||'null')||structuredClone(initial),previous=null,preview=false;
const sections=new Map(),controls=new Map();
for(const s of state.sections){
 const el=document.createElement('article');el.dataset.section=s.id;
 const h=document.createElement('h2');h.textContent=s.name;
 const input=document.createElement('input');input.placeholder='Notes';input.setAttribute('aria-label',s.name+' notes');
 const handle=document.createElement('button');handle.dataset.resize=s.id;handle.textContent='↔';handle.setAttribute('aria-label','Resize '+s.name);
 el.append(h,input,handle);grid.append(el);sections.set(s.id,el);controls.set(s.id,handle);
}
function update(){for(const s of state.sections){const el=sections.get(s.id);el.dataset.span=s.span;el.style.setProperty('--span',s.span);controls.get(s.id).hidden=preview;controls.get(s.id).style.display=preview?'none':'';}undo.disabled=!previous||preview;}
const item=id=>state.sections.find(s=>s.id===id);
function persist(){localStorage.setItem(key,JSON.stringify(state));}
function commit(id,span){if(item(id).span===span)return;previous=structuredClone(state);item(id).span=span;persist();update();}
undo.onclick=()=>{if(previous&&!preview){cancel();state=previous;previous=null;persist();update();}};
mode.onclick=()=>{cancel();preview=!preview;mode.textContent=preview?'Edit':'Preview';update();};
update();
let drag=null;
function cancel(){if(!drag)return;const old=drag;drag=null;old.guide?.remove();if(old.handle.hasPointerCapture(old.pid))old.handle.releasePointerCapture(old.pid);}
function geometry(){const box=grid.getBoundingClientRect(),gap=parseFloat(getComputedStyle(grid).columnGap);return {box,gap,unit:(box.width-gap*2)/3};}
function move(e){if(!drag||e.pointerId!==drag.pid)return;const d=drag;if(Math.abs(geometry().box.width-d.width)>1){cancel();return;}
 const dx=e.clientX-d.start;if(!d.guide&&Math.abs(dx)<7)return;
 const request=d.base+dx;const candidates=[1,2,3].map(n=>d.unit*n+d.gap*(n-1));
 d.next=1+candidates.reduce((best,w,i)=>Math.abs(w-request)<Math.abs(candidates[best]-request)?i:best,0);
 if(!d.guide){d.guide=document.createElement('div');d.guide.dataset.guide='';d.guide.setAttribute('aria-hidden','true');grid.append(d.guide);}
 const w=candidates[d.next-1];commit(d.id,d.next);d.guide.dataset.span=d.next;d.guide.textContent=d.next+'/3';d.guide.style.width=w+'px';d.guide.style.left=Math.max(0,Math.min(d.left,d.width-w))+'px';d.guide.style.top=d.top+'px';}
for(const [id,handle] of controls){handle.onpointerdown=e=>{if(preview||drag||e.button!==0||!e.isPrimary||innerWidth<=520)return;e.preventDefault();handle.focus({preventScroll:true});handle.setPointerCapture(e.pointerId);const {box,gap,unit}=geometry(),b=sections.get(id).getBoundingClientRect();drag={handle,id,pid:e.pointerId,start:e.clientX,base:b.width,width:box.width,left:b.left-box.left,top:b.top-box.top,gap,unit,next:item(id).span};};
 handle.onpointermove=move;handle.onpointerup=e=>{if(drag?.pid!==e.pointerId)return;move(e);if(!drag)return;const {id,next,guide}=drag;cancel();if(guide)commit(id,next);};
 handle.onpointercancel=cancel;handle.onlostpointercapture=cancel;
 handle.onkeydown=e=>{if(!preview&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();commit(id,Math.max(1,Math.min(3,item(id).span+(e.key==='ArrowRight'?1:-1))));}};
}
addEventListener('keydown',e=>{if(e.key==='Escape')cancel();});
