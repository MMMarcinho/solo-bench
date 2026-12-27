export function attach(root){
 let board,closed=false,latest=null;
 function show(s){root.textContent=[s.label,s.seq,s.value].join(' | ')}
 const ticker=setInterval(()=>{if(latest){show(latest);latest=null}},64);
 return {
  select(key,s){if(!closed){board=key;latest=null;show(s)}},
  update(key,s){if(!closed&&key===board)latest={...s}},
  dispose(){closed=true;latest=null;clearInterval(ticker)}
 };
}
