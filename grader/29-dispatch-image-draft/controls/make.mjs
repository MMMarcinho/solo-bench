import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const [out,kind='reference']=process.argv.slice(2);
const src=new URL('../../../case/29-dispatch-image-draft/starter/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
for(const file of ['index.html','config.json'])fs.copyFileSync(new URL(file,src),path.join(out,file));
const available=['baseline','reference','resident','stale-removal','drop-payload','duplicate-payload','wrong-bitmap'];
assert.ok(available.includes(kind), 'Unrecognized control name');
const reference=new URL('../../../reference/29-dispatch-image-draft/',import.meta.url);
let app=fs.readFileSync(kind==='baseline'?new URL('app.mjs',src):new URL(kind==='resident'?'resident.mjs':'app.mjs',reference),'utf8');
function replace(a,b){assert.ok(app.includes(a),a);app=app.replace(a,b);}
if(kind==='stale-removal')replace("images.splice(i, 1); render();","button.remove();");
if(kind==='drop-payload')replace("for (const image of images) payload.append('image', image);","// Incomplete serializer: only the text field is sent.");
if(kind==='duplicate-payload')replace("payload.append('image', image);","{payload.append('image', image);payload.append('image', image);}");
if(kind==='wrong-bitmap')replace("payload.append('image', image);","payload.append('image', new Blob(['not a real PNG'], {type:'image/png'}), 'wrong.png');");
fs.writeFileSync(path.join(out,'app.mjs'),app);
