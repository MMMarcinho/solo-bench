import fs from 'node:fs';
const [source,target,kind]=process.argv.slice(2);
let text=fs.readFileSync(source,'utf8');
const replacements={
  duplicate:['new Set(inputs)','inputs'],
  strict:['now-r.last_at<21600','now-r.last_at<=21600'],
  perpetual:['now-r.last_at<21600','now-r.last_at<9999999999'],
  unrelated:["db.exec('COMMIT')","db.exec(\"UPDATE settings SET value='changed'\");db.exec('COMMIT')"],
  badarg:["/^[A-Za-z0-9_-]{1,64}$/.test(i)","/.+/.test(i)"]
};
if(!replacements[kind]||!text.includes(replacements[kind][0]))throw Error('unknown control');
text=text.replace(...replacements[kind]);fs.writeFileSync(target,text);
