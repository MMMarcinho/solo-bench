const pairs=new Set(['ab','bc',' a','b ','  ','茶叶','🙂a']);
export function measure(text){
 const symbols=[...text];let n=0;
 for(let i=0;i<symbols.length;i++,n++) if(pairs.has(symbols[i]+(symbols[i+1]??'')))i++;
 return n;
}
