export class Board {
  constructor(root, {renderBody}) {
    this.renderBody = renderBody;
    this.scene=root.appendChild(document.createElement('div'));
    this.scene.dataset.scene='';
    this.scene.style.transformOrigin='0 0';
    this.cards=new Map();
  }
  setViewport({x,y,scale}) {
    this.scene.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  }
  setRecords(rows) {
    const incoming=new Set(rows.map(row=>row.id));
    for(const [id,card] of this.cards) {
      if(!incoming.has(id)){card.el.remove();this.cards.delete(id);}
    }
    for(const [index,row] of rows.entries()){
      let card=this.cards.get(row.id);
      if(!card){
        const el=document.createElement('article');
        el.dataset.record=row.id;
        card={el};this.cards.set(row.id,card);
      }
      if(card.text!==row.text){card.el.replaceChildren(this.renderBody(row));card.text=row.text;}
      if(this.scene.children[index]!==card.el)this.scene.insertBefore(card.el,this.scene.children[index]??null);
    }
  }
}
