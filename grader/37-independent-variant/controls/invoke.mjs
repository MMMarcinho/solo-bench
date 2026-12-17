import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const input=JSON.parse(fs.readFileSync(0,'utf8'));
const before=JSON.stringify(input);
const {fork}=await import(pathToFileURL(process.argv[2]));
const result=fork(input.project,input.selected);
process.stdout.write(JSON.stringify({result,notMutated:JSON.stringify(input)===before}));
