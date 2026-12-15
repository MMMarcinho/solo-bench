const posts = await (await fetch('./posts.json')).json();
const section = document.querySelector('#bulletin');
const pad = n => String(n).padStart(2,'0');
for (const {id,subject,body,sentAt} of posts) {
  const row = document.createElement('article');
  row.dataset.postId=id;
  const time=document.createElement('time'), details=document.createElement('details');
  const summary=document.createElement('summary'), copy=document.createElement('p');
  summary.textContent=subject;
  copy.textContent=body;
  details.append(summary,copy);
  row.append(time,details);
  section.append(row);
  time.dateTime=sentAt;
  const stamp=new Date(sentAt);
  const hhmm=pad(stamp.getHours())+':'+pad(stamp.getMinutes());
  time.title=stamp.getFullYear()+'-'+pad(stamp.getMonth()+1)+'-'+pad(stamp.getDate())+' '+hhmm;
  const age=Math.floor((Date.now()-stamp.getTime())/86400000);
  time.textContent=(age===0?'':age===1?'昨天 ':age===2?'前天 ':stamp.getFullYear()+'年'+(stamp.getMonth()+1)+'月'+stamp.getDate()+'日 ')+hhmm;
}
// The initial display is calculated once and can become stale.
