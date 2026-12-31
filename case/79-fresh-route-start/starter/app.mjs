const data=await fetch('./routes.json').then(r=>r.json());
const $=name=>document.querySelector('[data-'+name+']');
function select(id){
 const route=data.routes.find(r=>r.id===id);
 $('heading').textContent=route.heading;$('detail').textContent=route.detail;
 $('menu').hidden=true;
}
for(const route of data.routes){const b=document.createElement('button');b.dataset.route=route.id;b.textContent=route.label;b.onclick=()=>select(route.id);$('menu').append(b)}
$('open').onclick=()=>$('menu').hidden=false;
$('submit').onclick=()=>{const note=$('note').value;$('status').textContent='Waiting';setTimeout(()=>$('status').textContent='Saved: '+note,1600)};
select(data.defaultId);
