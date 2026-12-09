import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const files=new Map([['/',['index.html','text/html']],['/index.html',['index.html','text/html']],['/app.js',['app.js','text/javascript']]]);
const server=createServer(async(req,res)=>{
 try{
  if(req.method==='GET'&&files.has(req.url)){
   const [name,type]=files.get(req.url);
   const bytes=await readFile(new URL(name,import.meta.url));
   res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(bytes);
  }
  if(req.method==='POST'&&req.url==='/api/drafts'){
   let input='';for await(const chunk of req){
    input+=chunk;if(input.length>16000){res.writeHead(413);return res.end();}
   }
   const {text,attachmentId}=JSON.parse(input);
   if(typeof text!=='string'||!['trace-card','field-map'].includes(attachmentId)){res.writeHead(400);return res.end();}
   const id='draft-'+(++sequence);
   await new Promise(resolve=>setTimeout(resolve,850));
   res.writeHead(200,{'Content-Type':'application/json'});
   return res.end(JSON.stringify({id,plain:text,structured:'采样摘要：'+text+'（'+attachmentId+'）'}));
  }
  res.writeHead(404);res.end();
 }catch{if(!res.headersSent)res.writeHead(400);res.end();}
});
let sequence=0;
server.listen(Number(process.env.PORT??0),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
