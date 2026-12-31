import {createInterface} from 'node:readline';
import {makeSheet} from './live.mjs';
import {takeWork} from './meter.mjs';
const rl=createInterface({input:process.stdin,crlfDelay:Infinity});
const sheet=makeSheet();
for await (const line of rl) {
  const records=sheet.update(JSON.parse(line));
  process.stdout.write(JSON.stringify({records,work:takeWork()})+'\n');
}
