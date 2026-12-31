import {wire} from './interaction.mjs';
const data=await (await fetch('./fixture.json')).json();
const rail=document.querySelector('[data-rail]'), scene=document.querySelector('[data-scene]');
function add(parent,tag,attrs={},copy=''){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  n.textContent=copy;parent.append(n);return n;
}
for(const n of data.notes){
  const e=add(rail,'div',{'data-note':n.id});
  add(e,'span',{},n.label);
  const button=add(e,'button',{'data-locate':'',type:'button'},'定位');
  button.disabled=n.take===null;
}
add(rail,'div',{class:'pad'});
for(const t of data.takes){
  const e=add(scene,'article',{'data-take':t.id});
  e.style.left=t.x+'px';e.style.top=t.y+'px';
  add(e,'h2',{},t.title);
  add(e,'p',{'data-copy':''},t.copy);
  add(e,'button',{type:'button','data-preview':''},'试听片段').addEventListener('click',()=>{
    document.querySelector('[data-preview-name]').textContent=t.title;
    document.querySelector('dialog').showModal();
  });
}
rail.scrollTop=data.railScroll;
let {x,y,scale}=data.camera;
function paint(){scene.style.transform=`translate(${x}px,${y}px) scale(${scale})`;}
paint();
const board=document.querySelector('[data-board]');
function center(id){
  const t=data.takes.find(t=>t.id===id);
  if(!t)return;
  x=board.clientWidth/2-(t.x+90)*scale;
  y=board.clientHeight/2-(t.y+66)*scale;
  paint();
}
wire({data,rail,scene,center});
document.body.dataset.ready='true';
