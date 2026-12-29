const f=await (await fetch('fixture.json')).json();
const snapshot=document.querySelector('[data-snapshot]'), quality=document.querySelector('[data-density]');
const images=Object.fromEntries(['reference','target','draft'].map(k=>[k,document.querySelector('[data-'+k+']')]));
snapshot.replaceChildren(...f.saved.map(x=>new Option(x.label,x.id)));
let draftIndex=0;
function refresh(){
 const selected=f.saved[snapshot.selectedIndex];
 for(const [key,a] of Object.entries({reference:selected.reference,target:selected.target,draft:f.drafts[draftIndex]})){
  const image=images[key];
  image.setAttribute('src',a.sources[quality.value]);
  image.width=a.width; image.removeAttribute('height');
 }
}
document.querySelector('[data-edit]').onclick=()=>{draftIndex=(draftIndex+1)%f.drafts.length;refresh()};
snapshot.onchange=refresh;quality.onchange=refresh;refresh();
