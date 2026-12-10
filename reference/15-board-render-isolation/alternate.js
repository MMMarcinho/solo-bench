export class Board {
  constructor(root, {renderBody}) {
    this.root=root;
    this.renderBody=renderBody;
    this.data=new Map();
    this.layer=root.appendChild(document.createElement('section'));
    this.layer.dataset.scene='';
    this.layer.style.transformOrigin='top left';
  }
  setViewport({x,y,scale}) {
    Object.assign(this.layer.style,{translate:x+'px '+y+'px',scale:String(scale)});
  }
  setRecords(rows){
    const next=new Map(), mounted=[];
    for(const row of rows){
      const old=this.data.get(row.id);
      if(old && old.text===row.text){mounted.push(old.el);next.set(row.id,old);continue;}
      const el=document.createElement('article');
      el.dataset.record=row.id;
      el.append(this.renderBody(row));mounted.push(el);
      next.set(row.id,{el,text:row.text});
    }
    if(mounted.length!==this.layer.children.length || mounted.some((x,i)=>x!==this.layer.children[i]))
      this.layer.replaceChildren(...mounted);
    this.data=next;
  }
}
