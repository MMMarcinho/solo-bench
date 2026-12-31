import {inspect} from './meter.mjs';
export function makeSheet() {
  return {
    update(text) {
      return text.split('\n').slice(0,-1).map(inspect).filter(x=>x!==null);
    }
  };
}
