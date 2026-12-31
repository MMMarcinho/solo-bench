import {inspect} from './meter.mjs';
export function makeSheet() {
  let prior=[], rows=[];
  return {
    update(text) {
      const complete=text.split('\n').slice(0,-1);
      let shared=0;
      while(shared<complete.length && complete[shared]===prior[shared]) shared++;
      rows=rows.slice(0,shared).concat(complete.slice(shared).map(inspect));
      prior=complete;
      return rows.filter(x=>x!==null);
    }
  };
}
