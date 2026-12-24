import fs from 'node:fs';
import path from 'node:path';
const name=process.argv[2],target=process.argv[3];
if(!name||!target||fs.existsSync(target))throw Error('usage: make.mjs <control> <new-directory>');
const starter=new URL('../../../case/63-metric-footer-disclosure/starter/',import.meta.url);
const ref=new URL('../../../reference/63-metric-footer-disclosure/',import.meta.url);
fs.cpSync(starter,target,{recursive:true});let js=fs.readFileSync(new URL('footer.mjs',ref),'utf8'),css=fs.readFileSync(new URL('footer.css',ref),'utf8');
switch(name){
 case 'shared-state':js=js.replace('sync(stats,s,!s.expanded)','[...states].forEach(([other,entry])=>sync(other,entry,!s.expanded))');break;
 case 'always-truncated':css+='\n.stats.footer-open>[data-kind]>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n';break;
 case 'rebuild-open':js=js.replace('let serial=0;','let serial=0;const seen=new Set();').replace('sync(stats,s,false);','const old=seen.has(stats);seen.add(stats);sync(stats,s,old);');break;
 case 'forget-dispose':js=js.replace('if(s.generatedId&&stats.id===s.generatedId)stats.removeAttribute(\'id\');','');break;
 case 'clone-actions':js=js.replace("const button=document.createElement('button');","for(const native of stats.querySelectorAll('[data-kind]'))native.replaceWith(native.cloneNode(true)); const button=document.createElement('button');");break;
 default:throw Error('unknown control');
}
fs.writeFileSync(path.join(target,'footer.mjs'),js);fs.writeFileSync(path.join(target,'footer.css'),css);
