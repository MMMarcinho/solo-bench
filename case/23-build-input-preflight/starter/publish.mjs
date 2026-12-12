import fs from 'node:fs/promises';
import path from 'node:path';

const [list, input, output] = process.argv.slice(2);
try {
  const { files } = JSON.parse(await fs.readFile(list, 'utf8'));
  await fs.mkdir(output, { recursive: true });
  for (const row of files) {
    const dest = path.join(output, row.path);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(path.join(input, row.path), dest);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
