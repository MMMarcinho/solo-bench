import {readFileSync,writeFileSync} from "node:fs";
const [mode,input,output,version]=process.argv.slice(2);
try {
  const workspace=JSON.parse(readFileSync(input,"utf8"));
  const document=workspace.working;
  if(mode==="page"){
    writeFileSync(output,'<!doctype html><meta charset="utf-8"><h1>'+document.title+'</h1>'+document.blocks.map(b=>b.kind==="text"?'<p>'+b.text+'</p>':'<img data-block="'+b.id+'" alt="'+b.alt+'" src="data:image/png;base64,'+b.png+'">').join(""));
  } else if(mode==="edit")writeFileSync(output,JSON.stringify(document));
  else if(mode==="backup"||mode==="draft")writeFileSync(output,JSON.stringify(workspace));
  else throw Error("Unknown operation");
} catch(e){console.error(e.message);process.exitCode=1}
