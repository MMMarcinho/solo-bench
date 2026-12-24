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
function verify(doc){for(const b of doc.blocks)if(b.kind==='image')checked(b.png);return doc}
const [mode,input,output,id]=process.argv.slice(2);
try{
 const w=JSON.parse(fs.readFileSync(input,'utf8'));let text;
 switch(mode){
 case 'page':{const v=w.versions.find(v=>v.id===id);if(!v)throw Error('unknown version');const d=verify(v.document);text='<!doctype html><meta charset="utf-8"><title>'+escape(d.title)+'</title><h1>'+escape(d.title)+'</h1>'+d.blocks.map(b=>b.kind==='image'?'<img data-block="'+escape(b.id)+'" alt="'+escape(b.alt)+'" src="data:image/png;base64,'+b.png+'">':'<p>'+escape(b.text)+'</p>').join('');break}
 case 'edit': text=JSON.stringify(verify(w.working));break;
 case 'backup': text=JSON.stringify({working:verify(w.working),versions:w.versions.map(v=>({id:v.id,document:verify(v.document)}))});break;
 case 'draft': text=JSON.stringify({title:w.working.title,blocks:w.working.blocks.filter(b=>b.kind==='text')});break;
 default:throw Error('unknown operation');
 }fs.writeFileSync(output,text,{flag:'wx'});
}catch(e){console.error(e.message);process.exitCode=1}
