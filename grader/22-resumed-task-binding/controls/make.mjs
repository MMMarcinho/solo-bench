import fs from 'node:fs';
import path from 'node:path';

const [source,output,mode]=process.argv.slice(2);
const input=fs.readFileSync(path.join(source,'desk.mjs'),'utf8');
function replace(original, patch) {
  if(!input.includes(original))throw Error('control site not found');
  return input.replace(original,patch);
}
const mutants={
  'public-id':()=>replace('exact(JSON.parse(binding)?.taskId);','(exact(JSON.parse(binding)?.taskId), exact("fern"));'),
  'auto-close':()=>replace('step.note = args[1];','step.note = args[1];\n  if (chosen.steps.every(s => s.done)) chosen.status = "closed";'),
  'ignore-invalid':()=>replace('exact(JSON.parse(binding)?.taskId);',
    '(() => { try { return exact(JSON.parse(binding)?.taskId); } catch { return tasks[0]; } })();'),
  'first-task':()=>replace('tasks.reduce((best, task) => !best || task.revision > best.revision ||\n      (task.revision === best.revision && task.id < best.id) ? task : best, null)','tasks[0]'),
};
if(!Object.hasOwn(mutants,mode))throw Error('unknown control');
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'desk.mjs'),mutants[mode]());
