import fs from 'node:fs';
import path from 'node:path';

const [verb, catalog, id, widthArg] = process.argv.slice(2);
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const print = value => console.log(JSON.stringify(value));
function image(file, widthArg) {
  if (!/^[0-9]+$/.test(widthArg ?? '')) throw Error('Invalid width');
  const width = Number(widthArg);
  const dimension = n => Number.isInteger(n) && n >= 1 && n <= 64;
  if (!dimension(width)) throw Error('Invalid width');
  const {width:w, height:h, rgb} = read(file);
  if (!dimension(w) || !dimension(h) || !Array.isArray(rgb) ||
      rgb.length !== w*h*3 || !rgb.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) {
    throw Error('Invalid swatch');
  }
  const height = Math.max(1, Math.round(h * width / w));
  const body = [];
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const i = 3 * (Math.floor(y*h/height)*w + Math.floor(x*w/width));
    body.push(rgb[i], rgb[i+1], rgb[i+2]);
  }
  return Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), Buffer.from(body)]).toString('base64');
}
try {
  const data = read(catalog);
  if (!Object.hasOwn(data.entries, id)) throw Error('Unknown swatch');
  const row = data.entries[id];
  if (verb === 'preview') {
    print({id, uses:row.uses});
  } else if (verb === 'use') {
    const delivered = image(path.resolve(path.dirname(catalog), row.file), widthArg);
    row.uses++;
    fs.writeFileSync(catalog, JSON.stringify(data)+'\n');
    print({id, uses:row.uses, image:delivered});
  } else throw Error('Unknown command');
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
