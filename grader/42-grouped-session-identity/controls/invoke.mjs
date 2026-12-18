import {pathToFileURL} from 'node:url';
let data=''; for await(const chunk of process.stdin)data+=chunk;
const state=JSON.parse(data), before=JSON.stringify(state);
const {directory}=await import(pathToFileURL(process.argv[2]));
const rows=directory(state);
process.stdout.write(JSON.stringify({rows,preserved:JSON.stringify(state)===before}));
