const STORAGE = 'exhibit-board-v1';
const defaults = [
  {id:'amber', title:'琥珀', x:25, y:19, pinned:false},
  {id:'fern', title:'蕨叶', x:12, y:510, manual:true},
  {id:'shell', title:'海贝', x:142, y:520, pinned:false},
  {id:'clay', title:'陶片', x:230, y:490, pinned:false},
];
const cards = JSON.parse(localStorage.getItem(STORAGE) || JSON.stringify(defaults));
const board = document.querySelector('#board');
const zone = document.querySelector('#arrange-zone');
const save = () => localStorage.setItem(STORAGE, JSON.stringify(cards));
const width=100, height=65;
const delta={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]};
const clamp=(value,max)=>Math.min(max,Math.max(0,value));
function nudge(card, key) {
  const [dx,dy]=delta[key];
  card.x=clamp(card.x+dx,board.clientWidth-width);
  card.y=clamp(card.y+dy,board.clientHeight-height);
  card.manual=true;
}
function arrange() {
  cards.filter(card=>!card.manual&&!card.pinned).forEach((card,index)=>{
    card.x=10+(index%3)*110;
    card.y=10+Math.floor(index/3)*75;
  });
}
function render() {
  board.querySelectorAll('article').forEach(el=>el.remove());
  for(const card of cards) {
    const el=document.createElement('article');
    el.dataset.cardId=card.id; el.style.left=card.x+'px'; el.style.top=card.y+'px';
    const name=document.createElement('p'); name.textContent=card.title;
    const move=document.createElement('button');
    move.dataset.move=''; move.textContent='移动'; move.disabled=card.pinned===true;
    move.onkeydown=event=>{
      if(!Object.hasOwn(delta,event.key)||card.pinned===true)return;
      event.preventDefault();
      nudge(card,event.key); commit();
      board.querySelector(`[data-card-id="${card.id}"] [data-move]`).focus({preventScroll:true});
    };
    const pin=document.createElement('button');
    pin.dataset.pin=''; pin.textContent='固定'; pin.setAttribute('aria-pressed',String(card.pinned===true));
    pin.onclick=()=>{card.pinned=card.pinned!==true; commit();};
    el.append(name,move,pin); board.append(el);
  }
}
function commit(){save(); render();}
document.querySelector('#arrange').onclick=()=>{arrange(); commit();};
render();
