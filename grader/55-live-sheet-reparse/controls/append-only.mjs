import {inspect} from './meter.mjs';
export function makeSheet(){
  let offset=0,rows=[];
  return {update(text){
    let end;
    while((end=text.indexOf('\n',offset))!==-1){
      const x=inspect(text.slice(offset,end));
      if(x)rows.push(x);
      offset=end+1;
    }
    return rows.slice();
  }};
}
