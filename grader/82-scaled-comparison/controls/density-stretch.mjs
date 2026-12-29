const f=await fetch('./fixture.json').then(r=>r.json());
const sel=document.querySelector('[data-snapshot]'), density=document.querySelector('[data-density]');
const edit=document.querySelector('[data-edit]');
let draft=0;
for(const row of f.saved){const o=document.createElement('option');o.value=row.id;o.textContent=row.label;sel.append(o);}
function show(key,asset){
 const img=document.querySelector('[data-'+key+']');
 img.src=asset.sources[density.value];
 img.style.width=(asset.width*Number(density.value))+'px';
 img.style.height='auto';
}
function render(){
 const row=f.saved.find(x=>x.id===sel.value);
 show('reference',row.reference);show('target',row.target);show('draft',f.drafts[draft]);
}
sel.addEventListener('change',render);density.addEventListener('change',render);
edit.addEventListener('click',()=>{draft=(draft+1)%f.drafts.length;render();});render();
