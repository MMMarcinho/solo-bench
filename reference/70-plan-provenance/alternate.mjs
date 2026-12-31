import {readFileSync} from 'node:fs';
const stages=JSON.parse(readFileSync(process.argv[2]));
const flattened=stages.flatMap((v,t)=>(v.members??[v]).map(s=>({s,t,group:v.members?v.id:null})));
console.log(JSON.stringify(flattened.map(({s,t,group},idx)=>{
  const prior=flattened.slice(0,idx).filter(x=>x.t<t).reverse();
  const sources=(s.reads||[]).map(({kind,name})=>({kind,name,owner:prior.find(({s:x})=>kind==='step'?x.id===name:(x[kind]||[]).includes(name))?.s.id??null}));
  return {id:s.id,group,sources,dependencies:sources.reduce((acc,x)=>x.owner===null||acc.includes(x.owner)?acc:[...acc,x.owner],[])};
})));
