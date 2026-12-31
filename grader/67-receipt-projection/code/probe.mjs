import {isDeepStrictEqual as eq} from 'node:util';
import {pathToFileURL} from 'node:url';
const {project}=await import(pathToFileURL(process.argv[2]));const seed=Number(process.argv[3]);
const key=(n)=>`field:${seed}:${n}`,topic=(n)=>`room-${seed}-${n}`,phase=(n)=>`phase:${seed}:${n}`,ticket=(n)=>`token:${seed}:${n}`;
const req=(n,t=1,p=1,fields=[key(1),key(2)],extra={})=>({kind:'request',topic:topic(t),phase:phase(p),ticket:ticket(n),action:'feedback',form:JSON.stringify({fields:fields.map(key=>({key}))}),...extra});
const ans=(k=1,choices=['木'],comment)=>({key:key(k),choices,...(comment===undefined?{}:{comment})});
const rec=(n,entries,t=1,p=1,extra={})=>({kind:'receipt',topic:topic(t),phase:phase(p),ticket:ticket(n),ok:true,operation:'append',payload:JSON.stringify({entries}),...extra});
const row=(n,k,text,t=1,p=1)=>({topic:topic(t),phase:phase(p),ticket:ticket(n),key:key(k),text});
const checks={};
function check(id,scenarios){
  try{
    const results=scenarios.map(([events,expected])=>{
      const initial=structuredClone(events);const actual=project(events);
      return {pass:eq(actual,expected)&&eq(initial,events),expected,actual,unchanged:eq(initial,events)};
    });
    checks[id]={ok:results.every(x=>x.pass),reason:'Exact projection or input preservation differed',results};
  }catch(e){checks[id]={ok:false,reason:String(e)};}
}
const unicode=seed%2?'旅\n 行🚲':'空\t 格🌱';
check('literal',[
 [[req(1),rec(1,[ans(2,['  '+unicode,'B ', ''], '  comment\n'),ans(1,['x','x'])])],[row(1,2,'  '+unicode+'\nB \n\n  comment\n'),row(1,1,'x\nx')]],
 [[req(3),rec(3,[ans(1,[],' \n '),ans(2,[''], 'tail')])],[row(3,1,' \n '),row(3,2,'\ntail')]]
]);
const order=[11,12,13,14,15].sort((a,b)=>((a*seed)%17)-((b*seed)%17));
const diverse=order.flatMap((n,i)=>[rec(n,[ans(2,['bad'])],n,n+1),rec(n,[ans(1,[String(n)])],n,n),rec(n,[ans(2,[String(i)])],n,n)]);
check('origin',[
 [[rec(1,[ans()]),req(2,1,1,undefined,{action:'summary'}),rec(2,[ans()]),req(1),rec(1,[ans(1,['wrong'])],2),rec(1,[ans(1,['wrong'])],1,2),rec(1,[ans(1,['wrong'])],1,1,{ok:false}),rec(1,[ans(1,['wrong'])],1,1,{operation:'replace'}),rec(1,[ans(1,['right'])])],[row(1,1,'right')]],
 [[req(9,2,3),req(8,1,2),rec(8,[ans(1,['b'])],1,2),rec(9,[ans(1,['a'])],2,3)],[row(8,1,'b',1,2),row(9,1,'a',2,3)]],
 [[...order.slice().reverse().map(n=>req(n,n,n)),...diverse],order.flatMap((n,i)=>[row(n,1,String(n),n,n),row(n,2,String(i),n,n)])]
]);
const replay=rec(3,[ans(1,['one']),ans(1,['second'])],2,2);
check('identity',[
 [[req(3,2,2),replay,replay,req(3,2,2),rec(3,[ans(2,['two']),ans(1,['late'])],2,2),req(4,2,2),rec(4,[ans(1,['third'])],2,2)],[row(3,1,'one',2,2),row(3,2,'two',2,2),row(4,1,'third',2,2)]],
 [[req(5),rec(5,[ans(1,[],'')]),rec(5,[ans(1,['must not appear']),ans(2,['valid'])])],[row(5,2,'valid')]]
]);
check('shape',[
 [[null,3,req(1,1,1,[key(2),1,null,key(1)]),rec(1,[null,'bad',ans(3,['unknown']),ans(2,[1]),ans(2,['bad'],null),ans(2,['good']),ans(1,['ok'])])],[row(1,2,'good'),row(1,1,'ok')]],
 [[req(8,1,1,undefined,{form:'{'}),rec(8,[ans()]),req(9),rec(9,[],1,1,{payload:'{'}),rec(9,[],1,1,{payload:'null'}),rec(9,[],1,1,{payload:'{"entries":3}'}),rec(9,[ans()])],[row(9,1,'木')]]
]);
const fresh=[req(6,1,1),rec(6,[ans(1,['fresh'])])];
check('recompute',[[fresh,[row(6,1,'fresh')]],[[],[]],[fresh,[row(6,1,'fresh')]],[[rec(6,[ans(1,['not registered'])])],[]]]);
process.stdout.write(JSON.stringify(checks));
