// Old wiring treats display position as identity and makes hover navigate.
export function wire({rail,scene,center}){
  const takes=[...scene.querySelectorAll('[data-take]')];
  for(const [index,note] of [...rail.querySelectorAll('[data-note]')].entries()){
    const take=takes[index];
    if(!take)continue;
    note.addEventListener('pointerenter',()=>{
      take.querySelector('h2').style.background='#123fa4';
      center(take.dataset.take);
    });
    note.addEventListener('pointerleave',()=>take.querySelector('h2').style.background='');
    note.querySelector('button').addEventListener('click',()=>center(take.dataset.take));
  }
}
