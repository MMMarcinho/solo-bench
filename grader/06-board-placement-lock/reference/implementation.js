function nudge(card, key) {
  if (card.pinned === true) return;
  const [dx,dy]=delta[key];
  card.x=clamp(card.x+dx,board.clientWidth-width);
  card.y=clamp(card.y+dy,board.clientHeight-height);
}
function arrange() {
  const stationary=cards.filter(card=>card.pinned===true);
  const moving=cards.filter(card=>!stationary.includes(card));
  const occupied=[...stationary];
  const intersects=(x,y,u)=>x<u.x+width&&u.x<x+width&&y<u.y+height&&u.y<y+height;
  const placements=[];
  for(const card of moving){
    let next;
    for(let y=10;y+height<=zone.clientHeight&&!next;y+=75){
      for(let x=10;x+width<=zone.clientWidth&&!next;x+=110){
        if(!occupied.some(u=>intersects(x,y,u)))next={x,y};
      }
    }
    if(!next)return;
    occupied.push(next); placements.push([card,next]);
  }
  for(const [card,next] of placements)Object.assign(card,next);
}
