export async function* decode(input){
  const bytes=[];
  for await (const chunk of input) bytes.push(Buffer.from(chunk));
  for(const line of Buffer.concat(bytes).toString('utf8').split('\n')){
    if(line.trim())yield JSON.parse(line);
  }
}
