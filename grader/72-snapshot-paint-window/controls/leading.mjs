export function attach(root){
 let active,closed=false,timer;
 const paint=s=>root.textContent=[s.label,s.seq,s.value].join(' | ');
 return {select(b,s){if(!closed){clearTimeout(timer);timer=null;active=b;paint(s)}},update(b,s){if(!closed&&b===active&&!timer){paint(s);timer=setTimeout(()=>timer=null,65)}},dispose(){closed=true;clearTimeout(timer)}}
}
