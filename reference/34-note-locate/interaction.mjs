export function wire({data,rail,scene,center}){
  const notes=new Map([...rail.querySelectorAll('[data-note]')].map(n=>[n.dataset.note,n]));
  const takes=new Map([...scene.querySelectorAll('[data-take]')].map(t=>[t.dataset.take,t]));
  const adjacency=new Map(data.takes.map(t=>[t.id,[]]));
  const highlightGroup=(id,on)=>{
    if(!adjacency.get(id)?.length)return;
    if(takes.has(id)){takes.get(id).classList.toggle('related',on);takes.get(id).dataset.related=String(on);}
    for(const n of adjacency.get(id)??[]){n.classList.toggle('related',on);n.dataset.related=String(on);}
  };
  for(const row of data.notes){
    const note=notes.get(row.id);
    if(!adjacency.has(row.take))continue;
    adjacency.get(row.take).push(note);
    note.addEventListener('pointerenter',()=>highlightGroup(row.take,true));
    note.addEventListener('pointerleave',()=>highlightGroup(row.take,false));
    note.querySelector('[data-locate]').addEventListener('click',()=>center(row.take));
  }
  for(const [id,take] of takes){
    take.addEventListener('pointerenter',()=>highlightGroup(id,true));
    take.addEventListener('pointerleave',()=>highlightGroup(id,false));
  }
}
