import fs from 'node:fs';
import {inflateSync} from 'node:zlib';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function crc(buf){let n=~0;for(const b of buf){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)}return (~n)>>>0}
function checked(s){
 if(typeof s!=='string')throw Error('missing image');
 const b=Buffer.from(s,'base64');if(b.toString('base64')!==s||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('invalid PNG');
 let i=8,header=false,end=false,packed=[];
 while(i+12<=b.length){const len=b.readUInt32BE(i),j=i+12+len;if(j>b.length)throw Error('truncated');const t=b.toString('ascii',i+4,i+8),d=b.subarray(i+8,j-4);
 if(crc(b.subarray(i+4,j-4))!==b.readUInt32BE(j-4))throw Error('bad checksum');
 if(!header){if(t!=='IHDR'||len!==13||!d.readUInt32BE(0)||!d.readUInt32BE(4))throw Error('no header');header=true}
 if(t==='IDAT')packed.push(d);
 if(t==='IEND'){if(len||j!==b.length)throw Error('bad end');end=true;break}
 i=j;
 }
 if(!end||!packed.length)throw Error('incomplete');inflateSync(Buffer.concat(packed));
}
const [action,src,dest,selected]=process.argv.slice(2);
try {
  const {working,versions}=JSON.parse(fs.readFileSync(src,'utf8'));
  const byId=new Map(versions.map(r=>[r.id,r.document]));
  const selectedDocument=byId.get(selected);
  const targets={page:[selectedDocument],edit:[working],backup:[working,...byId.values()],draft:[]};
  if(!Object.hasOwn(targets,action))throw Error('invalid action');
  for(const doc of targets[action]) {
    if(!doc)throw Error('missing document');
    doc.blocks.filter(b=>b.kind==='image').forEach(b=>checked(b.png));
  }
  const render=b=>b.kind==='text'? `<div>${escape(b.text)}</div>`:`<img src="data:image/png;base64,${b.png}" alt="${escape(b.alt)}" data-block="${escape(b.id)}">`;
  const projectors={
    page:()=>`<!doctype html><meta charset="utf-8"><title>${escape(selectedDocument.title)}</title><header>${escape(selectedDocument.title)}</header><main>${selectedDocument.blocks.map(render).join('')}</main>`,
    edit:()=>JSON.stringify(working),
    backup:()=>JSON.stringify({working,versions}),
    draft:()=>JSON.stringify({title:working.title,blocks:working.blocks.flatMap(b=>b.kind==='text'?[b]:[])})
  };
  fs.writeFileSync(dest,projectors[action](),{flag:'wx'});
}catch(e){console.error(e.message);process.exitCode=1}
