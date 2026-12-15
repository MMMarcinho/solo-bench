export async function withTemporary(target,key,value,callback) {
  const original = Reflect.getOwnPropertyDescriptor(target,key);
  if (original?.configurable === false ||
      !Reflect.defineProperty(target,key,{value,configurable:true,writable:true,enumerable:original?.enumerable ?? true})) {
    throw new TypeError('Cannot install temporary property');
  }
  const restore = () => original ? Reflect.defineProperty(target,key,original) : Reflect.deleteProperty(target,key);
  return Promise.resolve().then(()=>callback()).finally(restore);
}
