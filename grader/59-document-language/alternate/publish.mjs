import fs from 'node:fs';
const [, ,input,output,id]=process.argv;
const {working,snapshots}=JSON.parse(fs.readFileSync(input));
let record=id===undefined?working:snapshots.find(item=>item.id===id)?.document;
if(!record)process.exit(1);
const language='locale' in record?record.locale:'en';
const english=language==='en';
if(!english&&language!=='fr')process.exit(1);
const messages=english?{start:'Ready',missing:'Enter an answer.',saved:'Answer recorded.',send:'Submit',reset:'Reset'}:{start:'Prêt',missing:'Saisissez une réponse.',saved:'Réponse enregistrée.',send:'Envoyer',reset:'Réinitialiser'};
const scriptData=JSON.stringify({record,messages}).replaceAll('<','\\u003c');
const html=`<!doctype html><html lang="${language}"><meta charset="UTF-8"><title>Exercise</title>
<main id="exercise" lang="${language}"><h1 id="title"></h1><p id="body"></p><label id="answer-label" for="answer"></label><input id="answer"><button id="send"></button><button id="reset"></button><p role="status" id="status"></p></main>
<script>
const cfg=${scriptData};
const by=id=>document.getElementById(id);
for(const [id,key] of [['title','title'],['body','body'],['answer-label','fieldLabel']])by(id).textContent=cfg.record[key];
for(const k of ['send','reset'])by(k).textContent=cfg.messages[k];
const message=k=>by('status').textContent=cfg.messages[k];
message('start');
by('send').addEventListener('click',()=>message(by('answer').value.trim()?'saved':'missing'));
by('reset').addEventListener('click',()=>{by('answer').value='';message('start')});
</script></html>`;
fs.writeFileSync(output,html);
