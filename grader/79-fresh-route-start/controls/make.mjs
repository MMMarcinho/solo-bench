import fs from 'node:fs';import path from 'node:path';
const [mode,destination]=process.argv.slice(2);
let code=fs.readFileSync(new URL('../../../reference/79-fresh-route-start/app.mjs',import.meta.url),'utf8');
const mutations={
 'no-clear-note':["$('note').value='';",""],
 'stale':["if(generation!==run)return;",""],
 'same-route':[" run++;waiting=false;const r=config.routes.find(r=>r.id===id);"," const r=config.routes.find(r=>r.id===id);if($('heading').textContent===r.heading){$('menu').hidden=true;$('heading').focus();return}run++;waiting=false;"],
 'no-focus':["$('heading').focus();",""],
 'duplicate':["if(waiting)return;",""]
};
if(!mutations[mode])throw Error('Unknown control');
const [from,to]=mutations[mode];if(!code.includes(from))throw Error('Control unavailable');code=code.replace(from,to);fs.copyFileSync(new URL('../../../case/79-fresh-route-start/starter/index.html',import.meta.url),path.join(destination,'index.html'));fs.copyFileSync(new URL('../../../case/79-fresh-route-start/starter/routes.json',import.meta.url),path.join(destination,'routes.json'));fs.writeFileSync(path.join(destination,'app.mjs'),code);
