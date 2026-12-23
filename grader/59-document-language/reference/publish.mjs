import {readFileSync,writeFileSync} from 'node:fs';
const [source,out,snapshot]=process.argv.slice(2);
const b=JSON.parse(readFileSync(source,'utf8'));
const doc=snapshot ? b.snapshots.find(s=>s.id===snapshot)?.document : b.working;
if(!doc) throw Error('Unknown snapshot');
const lang=Object.hasOwn(doc,'locale')?doc.locale:'en';
if(!['en','fr'].includes(lang)) throw Error('Unsupported language');
const D={
 en:['Ready','Enter an answer.','Answer recorded.','Submit','Reset'],
 fr:['Prêt','Saisissez une réponse.','Réponse enregistrée.','Envoyer','Réinitialiser']
};
const text=D[lang];
const esc=v=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
writeFileSync(out,`<!doctype html><html lang="${lang}"><meta charset="UTF-8"><title>Workshop</title>
<main id="exercise" lang="${lang}"><h1 id="title">${esc(doc.title)}</h1><p id="body">${esc(doc.body)}</p><label for="answer" id="answer-label">${esc(doc.fieldLabel)}</label><input id="answer"><button id="send">${text[3]}</button><button id="reset">${text[4]}</button><p id="status" role="status">${text[0]}</p></main>
<script>
 const phrases=${JSON.stringify(text)};
 const input=document.getElementById('answer'),status=document.getElementById('status');
 document.getElementById('send').onclick=()=>status.textContent=input.value.trim()?phrases[2]:phrases[1];
 document.getElementById('reset').onclick=()=>{input.value='';status.textContent=phrases[0]};
</script></html>`);
