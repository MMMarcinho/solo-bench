import fs from 'node:fs';
const [out,mode]=process.argv.slice(2);
const src=fs.readFileSync(new URL('../../../reference/32-async-property-scope/scope.mjs',import.meta.url),'utf8');
const variants={
  early:src.replace('return await callback()','return callback()'),
  success:src.replace('try { return await callback(); }\n  finally {','const result = await callback();\n  {').replace('\n  }\n}', '\n  }\n  return result;\n}'),
  copy:src.replace('const previous = Object.getOwnPropertyDescriptor(target,key);','const own = Object.getOwnPropertyDescriptor(target,key);\n  const previous = own?.configurable === false ? own : key in target ? {value:target[key],configurable:true,writable:true,enumerable:true} : undefined;')
};
if(!variants[mode])throw Error('Use early, success or copy');
fs.mkdirSync(out);
fs.writeFileSync(out+'/scope.mjs',variants[mode]);
