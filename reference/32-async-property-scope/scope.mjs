export async function withTemporary(target, key, value, callback) {
  const previous = Object.getOwnPropertyDescriptor(target,key);
  if (previous && !previous.configurable) throw new TypeError('Locked property');
  Object.defineProperty(target,key,{value,configurable:true,writable:true,enumerable:previous?.enumerable ?? true});
  try { return await callback(); }
  finally {
    if (previous) Object.defineProperty(target,key,previous);
    else Reflect.deleteProperty(target,key);
  }
}
