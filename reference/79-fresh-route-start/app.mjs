const config=await fetch('./routes.json').then(r=>r.json());
const $=n=>document.querySelector('[data-'+n+']');let run=0, waiting=false;
function start(id){
 run++;waiting=false;const r=config.routes.find(r=>r.id===id);
 $('heading').textContent=r.heading;$('detail').textContent=r.detail;$('note').value='';$('status').textContent='Ready';$('menu').hidden=true;$('heading').focus();
}
for(const r of config.routes){const b=document.createElement('button');b.dataset.route=r.id;b.textContent=r.label;b.addEventListener('click',()=>start(r.id));$('menu').append(b)}
$('open').onclick=()=>$('menu').hidden=false;
$('submit').onclick=()=>{if(waiting)return;waiting=true;const generation=run,note=$('note').value;$('status').textContent='Waiting';setTimeout(()=>{if(generation!==run)return;waiting=false;$('status').textContent='Saved: '+note},1600)};
start(config.defaultId);
