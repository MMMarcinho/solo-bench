import {createInterface} from 'node:readline';
class Session{
  sections=[];
  closed=false;
  segment(row){
    let segment=this.sections.find(s=>s.item===row.item&&s.lane===row.lane&&s.part===row.part);
    if(!segment){
      segment={item:row.item,lane:row.lane,part:row.part,parts:[],final:false};
      this.sections.push(segment);
    }
    return segment;
  }
  receive(row,complete){
    const s=this.segment(row);
    if(s.final)return [];
    const {item,lane,part}=s;
    if(complete){
      const previous=s.parts.join('');
      let n=0;
      while(n<previous.length&&n<row.text.length&&previous[n]===row.text[n])n++;
      if(n!==previous.length){
        this.closed=true;
        return [{type:'conflict',item,lane,part}];
      }
      s.final=true;
      const remaining=row.text.substring(n);
      return remaining?[{type:'text',item,lane,part,text:remaining}]:[];
    }
    if(row.text==='')return [];
    s.parts.push(row.text);
    return [{type:'text',item,lane,part,text:row.text}];
  }
  feed(row){
    if(this.closed)return [];
    if(row.op==='append')return this.receive(row,false);
    if(row.op==='seal')return this.receive(row,true);
    const response=[];
    for(const snapshot of row.snapshots){
      response.push(...this.receive(snapshot,true));
      if(this.closed)return response;
    }
    this.closed=true;
    return [...response,{type:'done'}];
  }
}
const session=new Session();
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  process.stdout.write(JSON.stringify(session.feed(JSON.parse(line)))+'\n');
}
