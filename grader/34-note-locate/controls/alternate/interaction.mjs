export function wire({data,rail,scene,center}){
  const rel=origin=>origin?.matches('[data-take]')?origin.dataset.take
    :data.notes.find(n=>n.id===origin?.dataset.note)?.take;
  const ns=[...rail.querySelectorAll('[data-note]')], ts=[...scene.querySelectorAll('[data-take]')];
  function redraw(id){
    if(!data.notes.some(n=>n.take===id))id=null;
    for(const e of [...ns,...ts]){
      const linked=Boolean(id&&rel(e)===id);
      e.style.boxShadow=linked?'inset 0 0 0 5px #234bac':'';
      e.dataset.related=String(linked);
    }
  }
  const handle=(key)=>(event)=>{
    const near=event.target.closest(key), was=event.relatedTarget instanceof Element?event.relatedTarget.closest(key):null;
    if(near&&near!==was)redraw(rel(near));
  };
  for(const [root,key] of [[rail,'[data-note]'],[scene,'[data-take]']]){
    root.addEventListener('pointerover',handle(key));
    root.addEventListener('pointerout',event=>{
      if(event.target.closest(key)&&!(event.relatedTarget instanceof Element&&event.relatedTarget.closest(key)))redraw(null);
    });
  }
  rail.addEventListener('click',event=>{
    const button=event.target.closest('[data-locate]');
    if(button)center(rel(button.closest('[data-note]')));
  });
}
