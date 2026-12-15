const posts=await (await fetch('./posts.json')).json();
const section=document.querySelector('#bulletin');
const pad=n=>String(n).padStart(2,'0');
// Convert local calendar fields to an ordinal, not the event's UTC instant.
const ordinal=date=>Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())/86400000;
const nodes=posts.map(({id,subject,body,sentAt})=>{
  const row=document.createElement('article');
  row.dataset.postId=id;
  const time=document.createElement('time');
  const details=document.createElement('details');
  const summary=document.createElement('summary');
  const message=document.createElement('p');
  const stamp=new Date(sentAt);
  const h=pad(stamp.getHours())+':'+pad(stamp.getMinutes());
  summary.textContent=subject;
  message.textContent=body;
  details.append(summary,message);
  row.append(time,details);
  section.append(row);
  time.dateTime=sentAt;
  time.title=stamp.getFullYear()+'-'+pad(stamp.getMonth()+1)+'-'+pad(stamp.getDate())+' '+h;
  return {time,stamp,h};
});
let timer;
function refresh(){
  clearTimeout(timer);
  const now=new Date();
  for(const {time,stamp,h} of nodes){
    const days=ordinal(now)-ordinal(stamp), y=stamp.getFullYear();
    const prefix=days===0?'':days===1?'昨天 ':days===2?'前天 ':
      (now.getFullYear()===y?'':y+'年')+(stamp.getMonth()+1)+'月'+stamp.getDate()+'日 ';
    time.textContent=prefix+h;
  }
  const next=new Date(now);
  next.setHours(24,0,0,0);
  timer=setTimeout(refresh,Math.max(10,next.getTime()-now.getTime()+25));
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
refresh();
