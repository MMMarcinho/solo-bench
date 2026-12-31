const {routes,defaultId}=await (await fetch('./routes.json')).json();
const pick=name=>document.querySelector('[data-'+name+']');
const heading=pick('heading'),detail=pick('detail'),note=pick('note'),status=pick('status'),menu=pick('menu');
let timer;
function enter(route){
 clearTimeout(timer);timer=undefined;
 heading.textContent=route.heading;detail.textContent=route.detail;note.value='';status.textContent='Ready';menu.hidden=true;heading.focus();
}
routes.forEach(route=>{const button=document.createElement('button');button.setAttribute('data-route',route.id);button.textContent=route.label;button.onclick=()=>enter(route);menu.append(button)});
pick('open').onclick=()=>{menu.hidden=false};
pick('submit').onclick=()=>{
 if(timer!==undefined)return;
 const snapshot=note.value;status.textContent='Waiting';
 timer=setTimeout(()=>{timer=undefined;status.textContent='Saved: '+snapshot},1600);
};
enter(routes.find(route=>route.id===defaultId));
