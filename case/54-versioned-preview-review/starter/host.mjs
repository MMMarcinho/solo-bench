import {wire} from './preview.mjs';
const el=id=>document.getElementById(id);
let draft=Object.freeze({revision:1,text:el('draft').value});
let sequence=0, queued=new Map();
export const service={
  request(snapshot){
    const ticket=++sequence;
    return new Promise(resolve=>queued.set(ticket,{snapshot,resolve}));
  }
};
window.reviewQueue={
  pending(){return Array.from(queued,([ticket,{snapshot}])=>({ticket,revision:snapshot.revision,text:snapshot.text}));},
  answer(ticket,approved){
    const req=queued.get(ticket);
    if(!req)return false;
    queued.delete(ticket);req.resolve(approved===true);return true;
  }
};
const view={
  show(snapshot){
    const item=document.createElement('article');
    item.dataset.revision=String(snapshot.revision);
    const body=document.createElement('p');
    body.textContent=snapshot.text;
    const bump=document.createElement('button');
    bump.textContent='试点'; bump.dataset.count='0';
    bump.addEventListener('click',()=>{bump.dataset.count=String(Number(bump.dataset.count)+1);});
    item.append(body,bump);el('preview').replaceChildren(item);
  },
  clear(){el('preview').replaceChildren();}
};
const actions=wire({service,view});
function update(){el('current').textContent=draft.revision+': '+draft.text;actions.updated(draft);}
el('editor').addEventListener('submit',event=>{
  event.preventDefault();draft=Object.freeze({revision:draft.revision+1,text:el('draft').value});update();
});
el('review').addEventListener('click',()=>actions.review(draft));
el('stop').addEventListener('click',()=>actions.stop());
update();
