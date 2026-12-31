export function attach(root){
 let active,closed=false;
 const paint=s=>root.textContent=[s.label,s.seq,s.value].join(' | ');
 return {select(b,s){if(!closed){active=b;paint(s)}},update(b,s){if(!closed&&b===active)paint(s)},dispose(){closed=true}}
}
