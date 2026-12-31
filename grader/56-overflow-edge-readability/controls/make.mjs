import fs from 'node:fs';
import path from 'node:path';
const [source,target]=process.argv.slice(2);
const template=fs.readFileSync(path.join(source,'edge.mjs'),'utf8');
const mutations={
 'only-bottom':["'data-more-top',rail.scrollTop>0.5","'data-more-top',false"],
 'scroll-only':["resize.observe(rail);resize.observe(records);","/* no resize subscription */"],
 'rail-only':["resize.observe(rail);resize.observe(records);","resize.observe(rail);"],
 'pointer-capture':[".frame:not([data-more-top])",".frame[data-more-top]::before{pointer-events:auto}.frame:not([data-more-top])"],
 'public-total':["rail.scrollHeight-rail.clientHeight-rail.scrollTop>0.5","288+[...records.querySelectorAll('img')].reduce((h,img)=>h+img.getBoundingClientRect().height,0)-rail.clientHeight-rail.scrollTop>0.5"],
 'flat-hint':[".frame:not([data-more-top])",".frame::before,.frame::after{background:rgba(255,255,255,.7)}.frame:not([data-more-top])"]
};
if(!source||!target)throw Error('Usage: node make.mjs REFERENCE_CANDIDATE NEW_OUTPUT_PARENT');
fs.mkdirSync(target,{recursive:true});
for(const [id,[needle,replacement]] of Object.entries(mutations)){
 if(template.split(needle).length!==2)throw Error('Expected exactly one occurrence');
 const dir=path.join(target,id);fs.cpSync(source,dir,{recursive:true,errorOnExist:true});
 fs.writeFileSync(path.join(dir,'edge.mjs'),template.replace(needle,replacement));
}
