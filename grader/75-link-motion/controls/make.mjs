import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const target=path.resolve(process.argv[2]);
fs.mkdirSync(target,{recursive:true});
const source=fs.readFileSync(path.join(root,'reference/75-link-motion/app.mjs'),'utf8');
const controls={
 'focus-only':source.replace("panel.animate([{opacity:.45},{opacity:1}],{duration:240,easing:'linear'});",''),
 'always-fade':source.replace("from!==undefined&&from!==target&&motion==='fade'","from!==undefined"),
 'ignore-reduced':source.replace("&&!matchMedia('(prefers-reduced-motion: reduce)').matches",""),
 'leave-animation':source.replace('for(const running of panel.getAnimations({subtree:true}))running.cancel();',''),
 'late-navigation':source.replace('b.onclick=()=>show(target,motion);','b.onclick=()=>setTimeout(()=>show(target,motion),250);')
};
for(const [name,content] of Object.entries(controls)){
 if(content===source)throw Error('control transformation absent');
 const folder=path.join(target,name);fs.cpSync(path.join(root,'case/75-link-motion/starter'),folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'app.mjs'),content);
}
