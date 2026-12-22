import {inspect} from './meter.mjs';
export function makeSheet() {
  let head='', rows=[];
  return {update(text) {
    if (!text.startsWith(head)) { head=''; rows=[]; }
    let start=head.length;
    for(let end=text.indexOf('\n',start); end!==-1; end=text.indexOf('\n', start)){
      const row=inspect(text.slice(start,end));
      if(row!==null)rows.push(row);
      start=end+1;
    }
    head=text.slice(0,start);
    return rows.slice();
  }};
}
