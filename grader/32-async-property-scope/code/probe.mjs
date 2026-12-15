import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const [candidate,seed]=process.argv.slice(2);
const {withTemporary:scope}=await import(pathToFileURL(candidate));
const k=Number(seed)%2 ? Symbol(seed) : 'key-'+seed;
const value={marker:seed};
const err={oracle:seed};
const cases={
  async async_visible(){
    const original={value:'before',writable:false,configurable:true,enumerable:false};
    const o=Object.defineProperty({},k,original);
    let visits=0;
    const returned=await scope(o,k,value,async ()=>{
      visits++;
      assert.deepEqual(Object.getOwnPropertyDescriptor(o,k),{...original,value,writable:true});
      await Promise.resolve();
      assert.equal(o[k],value);
      return value;
    });
    assert.equal(visits,1);assert.equal(returned,value);
    assert.deepEqual(Object.getOwnPropertyDescriptor(o,k),original);
  },
  async rejection_restore(){
    for(const suspended of [false,true]){
      let reads=0,writes=0,visits=0;
      const get=()=>++reads,set=()=>writes++;
      const descriptor={get,set,configurable:true,enumerable:false};
      const o=Object.defineProperty({},k,descriptor);
      const fail=()=>{visits++;assert.equal(o[k],value);throw err;};
      await assert.rejects(async ()=>scope(o,k,value,suspended?async()=>{await Promise.resolve();fail()}:fail),e=>e===err);
      assert.equal(visits,1);
      assert.deepEqual(Object.getOwnPropertyDescriptor(o,k),descriptor);
      assert.equal(reads,0);assert.equal(writes,0);
      assert.equal(o[k],1);assert.equal(o[k],2);
    }
  },
  async shape_restore(){
    for(const inherited of [false,true]){
      const proto=inherited?{[k]:value}:null;
      const o=Object.create(proto);
      const neighbor=Symbol();o[neighbor]=err;
      let visits=0;
      await scope(o,k,'temporary',()=>{
        visits++;assert.equal(o[k],'temporary');
        assert.equal(Object.getOwnPropertyDescriptor(o,k)?.enumerable,true);
      });
      assert.equal(visits,1);
      assert.equal(Object.hasOwn(o,k),false);
      assert.equal(Object.getPrototypeOf(o),proto);
      assert.equal(o[k],inherited?value:undefined);
      assert.equal(o[neighbor],err);
    }
  },
  async nested_scope(){
    const o={[k]:err};
    const descriptor=Object.getOwnPropertyDescriptor(o,k);
    const result=await scope(o,k,value,async ()=>{
      assert.equal(o[k],value);
      await assert.rejects(async()=>scope(o,k,'inner',async ()=>{
        await Promise.resolve();
        assert.equal(o[k],'inner'); throw err;
      }), e=>e===err);
      assert.equal(o[k],value);
      return err;
    });
    assert.equal(result,err);
    assert.deepEqual(Object.getOwnPropertyDescriptor(o,k),descriptor);
  },
  async locked(){
    for(const writable of [true,false]){
      const descriptor={value,configurable:false,writable,enumerable:true};
      const o=Object.defineProperty({},k,descriptor);
      let visits=0;
      await assert.rejects(async()=>scope(o,k,'other',()=>{visits++;}),TypeError);
      assert.equal(visits,0);
      assert.deepEqual(Object.getOwnPropertyDescriptor(o,k),descriptor);
    }
  }
};
const observed={};
for(const [id,check] of Object.entries(cases)){
  try {await check();observed[id]={ok:true};}
  catch(e){observed[id]={ok:false,reason:String(e?.message ?? e).slice(0,400)};}
}
process.stdout.write(JSON.stringify(observed));
