import fs from "node:fs";
import path from "node:path";

const [folder, command, ...args] = process.argv.slice(2);

function main() {
  if (!folder) throw new Error("missing directory");
  const ledgerFile = path.join(folder, "ledger.json");
  const handoffFile = path.join(folder, "handoff.json");
  const tasks = JSON.parse(fs.readFileSync(ledgerFile, "utf8"));
  const exact = id => {
    if (typeof id !== "string" || !id.length) throw new Error("invalid task ID");
    const task = tasks.find(t => t.id === id);
    if (!task) throw new Error("unknown task");
    return task;
  };
  if (command === "bind" && args.length === 1) {
    const chosen = exact(args[0]);
    const out = { taskId: chosen.id };
    fs.writeFileSync(handoffFile, JSON.stringify(out) + "\n");
    return out;
  }
  if (!(command === "resume" && args.length === 0 || command === "done" && args.length === 2)) {
    throw new Error("invalid command");
  }
  let binding;
  try {
    binding = fs.readFileSync(handoffFile, "utf8");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const chosen = binding === undefined
    ? tasks.reduce((best, task) => !best || task.revision > best.revision ||
      (task.revision === best.revision && task.id < best.id) ? task : best, null)
    : exact(JSON.parse(binding)?.taskId);
  if (!chosen) throw new Error("no task");
  if (command === "resume") {
    return { taskId: chosen.id, nextStepId: chosen.steps.find(s => !s.done)?.id ?? null, status: chosen.status };
  }
  const step = chosen.steps.find(s => s.id === args[0]);
  if (!step) throw new Error("unknown step");
  step.done = true;
  step.note = args[1];
  fs.writeFileSync(ledgerFile, JSON.stringify(tasks) + "\n");
  return { taskId: chosen.id, stepId: step.id };
}

try { console.log(JSON.stringify(main())); }
catch (error) { console.error(error.message); process.exitCode = 1; }
