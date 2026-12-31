import fs from 'node:fs';const [src,dir,kind]=process.argv.slice(2);let s=fs.readFileSync(src,'utf8');
if(kind==='bind')s=s.replace('type===\'change\'?el.value:Number(el.value)','type===\'change\'?el.value:Number(el.value)').replace('[key]:type','[el.dataset.bind]:type');
if(kind==='string')s=s.replace('Number(el.value)','el.value');
if(kind==='disabled')s=s.replace('if(!key||!Object.hasOwn(host.getState(),key))el.disabled=true;','').replace('if(initial||el.disabled||!key||!Object.hasOwn(current,key))return;','if(!key||!Object.hasOwn(current,key))return;');
if(kind==='noCleanup')s=s.replace('for(const release of releases)release();','');
if(kind==='noRefresh')s=s.replace('const un=host.subscribe(paint);','const un=()=>{};').replace('host.setState({...current,[key]:type===\'change\'?el.value:Number(el.value)});','host.setState({...current,[key]:type===\'change\'?el.value:Number(el.value)});paint();');
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/controls.mjs',s);
