const posts=await (await fetch('./posts.json')).json();
const board=document.getElementById('bulletin');
const options={calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
const format=new Intl.DateTimeFormat('en-CA',options);
const parse=date=>{
  const values={};
  for(const part of format.formatToParts(date))if(part.type!=='literal')values[part.type]=part.value;
  const calendar=values.year+'-'+values.month+'-'+values.day;
  return {...values,calendar,asUTC:Date.parse(calendar+'T00:00:00Z'),hm:values.hour+':'+values.minute};
};
const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
};
const items=posts.map(post=>{
  const article=element('article'),time=element('time'),details=element('details');
  const stamp=parse(new Date(post.sentAt));
  time.dateTime=post.sentAt;
  time.title=stamp.calendar+' '+stamp.hm;
  details.append(element('summary',post.subject), element('p',post.body));
  article.dataset.postId=post.id;
  article.append(time,details);
  board.append(article);
  return [stamp,time];
});
let last='';
function update(){
  const today=parse(new Date());
  if(last===today.calendar)return;
  last=today.calendar;
  for(const [stamp,time] of items){
    const days=(today.asUTC-stamp.asUTC)/86400000;
    let dateName='';
    switch(days){
      case 0:break;
      case 1:dateName='昨天 ';break;
      case 2:dateName='前天 ';break;
      default:dateName=(stamp.year===today.year?'':stamp.year+'年')+Number(stamp.month)+'月'+Number(stamp.day)+'日 ';
    }
    time.textContent=dateName+stamp.hm;
  }
}
update();
setInterval(update,500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
