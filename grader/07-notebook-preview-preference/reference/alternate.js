const storageKey='notebook:preview';
const readPreview=()=>localStorage.getItem(storageKey)==='on';
const sample={id:'sample',plain:'记录：样本在北侧。',structured:'样本摘要：北侧。'};
const notes=[sample];
const composer=document.querySelector('#composer-preview'),settings=document.querySelector('#settings-preview');
const list=document.querySelector('#notes'),form=document.querySelector('#draft'),receipt=document.querySelector('#receipt');

function requestPreview(){return readPreview();}
function notePreview(_note){return readPreview();}
function showControls(){
 for(const button of [composer,settings])button.setAttribute('aria-checked',String(readPreview()));
}
function showNotes(){
 list.replaceChildren(...notes.map(note=>{
  const article=document.createElement('article'),body=document.createElement('p');
  article.dataset.noteId=note.id;
  body.dataset.noteBody='';
  body.dataset.view=notePreview(note)?'structured':'plain';
  body.textContent=note[body.dataset.view];
  article.append(body);
  return article;
 }));
}
function setPreview(next){
 localStorage.setItem(storageKey,next?'on':'off');
 showControls();showNotes();
}
composer.onclick=()=>setPreview(!readPreview());
settings.onclick=()=>setPreview(!readPreview());
form.onsubmit=async event=>{
 event.preventDefault();
 const text=form.querySelector('#text').value,attachmentId=form.querySelector('#attachment').value;
 const formatAtSubmit=requestPreview();
 const body={text,attachmentId,...(formatAtSubmit?{format:'structured'}:{})};
 receipt.textContent='等待笔记…';
 try{
  const response=await fetch('/api/drafts',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  if(!response.ok)throw Error('草稿未完成');
  notes.push(await response.json());
  showNotes();
  receipt.textContent='笔记已添加。';
 }catch{receipt.textContent='暂时无法添加笔记。';}
};
showControls();showNotes();
