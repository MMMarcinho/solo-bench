const parse=bytes=>JSON.parse(Buffer.from(bytes).toString('utf8'));
const present=bytes=>Buffer.from(bytes).toString('utf8').trim().length!==0;
export async function* decode(input) {
  let row=[];
  for await (const part of input) {
    for(const byte of part) {
      if(byte!==10){row.push(byte);continue;}
      const full=row; row=[];
      if(present(full))yield parse(full);
    }
  }
  if(present(row))yield parse(row);
}
