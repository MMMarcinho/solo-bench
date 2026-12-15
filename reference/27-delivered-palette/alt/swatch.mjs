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
  const input = Buffer.from(rgb), body = Buffer.alloc(width*height*3);
  const flat = body.length / 3;
  for (let pixel=0; pixel<flat; pixel++) {
    const row = (Math.floor(pixel/width)*h/height)|0;
    const col = ((pixel%width)*w/width)|0;
    const offset = 3*(row*w+col);
    input.copy(body,pixel*3,offset,offset+3);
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
    const updated = {...data, entries:{...data.entries, [id]:{...row, uses:row.uses+1}}};
    const tmp = catalog+'.next';
    fs.writeFileSync(tmp, JSON.stringify(updated));
    try { fs.renameSync(tmp,catalog); }
    catch (error) { fs.rmSync(tmp,{force:true}); throw error; }
    print({id, uses:updated.entries[id].uses, image:delivered});
  } else throw Error('Unknown command');
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
