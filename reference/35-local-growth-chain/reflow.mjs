// Variant 1: apply the board constraints once a connected image is decoded.
export function connect({cards,elements,gap}) {
  const order = [...cards].sort((a,b)=>a.y-b.y);
  const above = new Map(order.map(row => [row.id,order.filter(
    prev => prev.y<row.y && Math.min(prev.x+prev.width,row.x+row.width)>Math.max(prev.x,row.x)
  )]));
  function arrange() {
    const settled = new Map();
    for (const row of order) {
      const card = elements.get(row.id);
      const prior = Number.parseFloat(card.style.top);
      let next = prior;
      for (const upper of above.get(row.id)) next = Math.max(next,settled.get(upper.id)+gap);
      if (next !== prior) card.style.top = next + 'px';
      settled.set(row.id,next + card.offsetHeight);
    }
  }
  return {
    media(photo) {
      photo.decode().then(()=>{if(photo.isConnected) arrange();},()=>{});
    },
    notice() {}
  };
}
