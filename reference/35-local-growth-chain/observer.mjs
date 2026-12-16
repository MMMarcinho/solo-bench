// Variant 2: track measured heights and propagate only new constraint violations.
export function connect({cards,elements,gap}) {
  const top=new Map(cards.map(r=>[r.id,r.y]));
  const height=new Map(cards.map(r=>[r.id,elements.get(r.id).offsetHeight]));
  const byElement=new Map(cards.map(r=>[elements.get(r.id),r]));
  const lower = upper => cards.filter(r=>r.y>upper.y && r.x<upper.x+upper.width && upper.x<r.x+r.width);
  const observer=new ResizeObserver(entries=>{
    const queue=[];
    for(const {target} of entries){
      const r=byElement.get(target),size=target.offsetHeight;
      if(size>height.get(r.id)) queue.push(r);
      height.set(r.id,size);
    }
    while(queue.length){
      const upper=queue.shift();
      const threshold=top.get(upper.id)+height.get(upper.id)+gap;
      for(const row of lower(upper)){
        if(top.get(row.id)>=threshold)continue;
        top.set(row.id,threshold);
        elements.get(row.id).style.top=threshold+'px';
        queue.push(row);
      }
    }
  });
  for(const node of byElement.keys()) observer.observe(node);
  return {media(){},notice(){}};
}
