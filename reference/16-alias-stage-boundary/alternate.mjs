export function rewrite(key, rules) {
  // Check namespace components rather than raw character prefixes.
  const pieces=key.split('/');
  const winner=rules.find(r=>{
    if(r.kind==='literal') return r.from===key;
    const head=r.from.split('/');
    return head.length<=pieces.length && head.every((p,i)=>p===pieces[i]);
  });
  if(!winner) return key;
  return winner.to+key.substring(winner.from.length);
}
