const node=(id,role,refs=[],label='展件')=>({id,role,label,refs:refs.map(([kind,value])=>({kind,value}))});
const a=node('a','input',[['job','j1'],['job','j1']]);
const b=node('b','output',[['job','j1'],['batch','b1']]);
const c=node('c','output',[['batch','b1'],['ticket','t1']]);
const d=node('d','output',[['ticket','t1']]);
const e=node('e','input',[]);
const x=node('x','output',[['ticket','j1']]);
const y=node('y','output',[['batch','j1']]);
const z=node('z','input',[['job','j2']]);
const w=node('w','output',[['job','j2']]);
const replace=(nodes,scope='north')=>({op:'replace',scope,nodes});
const hover=id=>({op:'hover',id});
const leave={op:'leave'};
const state=(groups,selected=null,highlighted=[],scope='north')=>({scope,selected,groups,highlighted});
const all=[['a','b','c','d'],['e'],['w','z'],['x'],['y']];
export default {
  transitive:[
    [replace([d,c,e,b,a]),state([['a','b','c','d'],['e']])],
    [replace([d,c,e,b,a,z,w]),state([['a','b','c','d'],['e'],['w','z']])],
    [replace([w,a,d,z,b,c,e]),state([['a','b','c','d'],['e'],['w','z']])],
  ],
  typed_identity:[
    [replace([a,x,b,y,c,d,z,w,e]),state(all)],
    [replace([x,y,a,e]),state([['a'],['e'],['x'],['y']])],
    [replace([node('p','input',[['job','a|b']]),node('q','output',[['job','a']]),node('r','output',[['job','a|b']]),node('s','output',[['batch','a|b']])]),state([['p','r'],['q'],['s']])],
  ],
  hover:[
    [replace([a,b,c,d,e,z,w,x,y]),state(all)],
    [hover('d'),state(all,'d',['a','b','c','d'])],
    [hover('a'),state(all,'a',['a','b','c','d'])],
    [hover('e'),state(all,'e',['e'])],
    [hover('w'),state(all,'w',['w','z'])],
    [hover('unknown'),state(all)],
    [hover('y'),state(all,'y',['y'])],
    [leave,state(all)],
  ],
  bridge_refresh:[
    [replace([a,b,c,d,e]),state([['a','b','c','d'],['e']])],
    [hover('a'),state([['a','b','c','d'],['e']],'a',['a','b','c','d'])],
    [replace([d,e,c,a]),state([['a'],['c','d'],['e']],'a',['a'])],
    [replace([e,b,d,c,a]),state([['a','b','c','d'],['e']],'a',['a','b','c','d'])],
    [replace([e,b,d,c,node('a','input',[['job','new']])]),state([['a'],['b','c','d'],['e']],'a',['a'])],
  ],
  scope_clear:[
    [replace([a,b,e]),state([['a','b'],['e']])],
    [hover('a'),state([['a','b'],['e']],'a',['a','b'])],
    [replace([a,b,e],'south'),state([['a','b'],['e']],null,[],'south')],
    [hover('b'),state([['a','b'],['e']],'b',['a','b'],'south')],
    [replace([a,e],'south'),state([['a'],['e']],null,[],'south')],
    [replace([],'south'),state([],null,[],'south')],
    [replace([a,b],'north'),state([['a','b']])],
    [hover('a'),state([['a','b']],'a',['a','b'])],
    [replace([]),state([])],
  ]
};
