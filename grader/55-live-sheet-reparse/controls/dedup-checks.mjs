import {inspect} from './meter.mjs';
export function makeSheet() {
  const known = new Map();
  return { update(text) {
    return text.split('\n').slice(0,-1).map(line=>{
      if(!known.has(line)) known.set(line,inspect(line));
      return known.get(line);
    }).filter(Boolean);
  }};
}
