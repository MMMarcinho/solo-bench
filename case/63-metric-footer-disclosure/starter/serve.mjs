import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const root=new URL('.',import.meta.url);
const files={'/':'index.html','/host.mjs':'host.mjs','/footer.mjs':'footer.mjs','/footer.css':'footer.css'};
const server=createServer(async(req,res)=>{const name=files[req.url];if(!name){res.writeHead(404).end();return;}try{res.setHeader('content-type',name.endsWith('.mjs')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(await readFile(new URL(name,root)));}catch{res.writeHead(500).end();}});
server.listen(Number(process.env.PORT||0),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
