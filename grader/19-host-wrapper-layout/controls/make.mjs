import fs from 'node:fs';
import path from 'node:path';
const [variant,dir]=process.argv.slice(2);
const base='../../../reference/19-host-wrapper-layout/';
const main=fs.readFileSync(new URL(base+'layout.mjs',import.meta.url),'utf8');
const second=fs.readFileSync(new URL(base+'alt/layout.mjs',import.meta.url),'utf8');
const variants={
  'no-clip':second.replaceAll("'clip'","'visible'"),
  'hide-probe':second.replace("[work.style,'overflow-y','clip'],","[work.style,'overflow-y','clip'],[root.querySelector('[data-part=spill]').style,'display','none'],"),
  'narrow-rail':second.replace('minmax(0,var(--rail-size))','minmax(0,85px)'),
  'sticky':main.replace('dispose:restore','dispose(){}'),
  'public-width':second.replace("'0 minmax(0,1fr) minmax(0,var(--rail-size))'","'0 minmax(0,1fr) minmax(0,105px)'"),
};
if(!Object.hasOwn(variants,variant))throw Error('unknown control');
fs.writeFileSync(path.join(dir,'layout.mjs'),variants[variant]);
