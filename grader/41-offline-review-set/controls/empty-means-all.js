const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function buildSet(project, revisionId, ids) {
  const revision = project.revisions.find(r=>r.id===revisionId);
  const stops = revision.stops.filter(s=>ids.includes(s.id));
  const selected = stops.map(s=>s.id);
  const bytes = new TextEncoder().encode(JSON.stringify([revisionId,selected]));
  const stem = 'review-'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const html = '<!doctype html><meta charset="utf-8"><h1>放映评审</h1><p id="revision">'+esc(revisionId)+'</p><section id="replay">'+(stops.length ? stops : revision.stops).map(s=>'<button type="button" data-stop="'+esc(s.id)+'" data-cue="'+esc(s.cue)+'">'+esc(s.title)+'</button>').join('')+'</section><output id="cue"></output><script>document.querySelector("#replay").addEventListener("click",e=>{const b=e.target.closest("button[data-stop]");if(b)document.querySelector("#cue").textContent=b.dataset.cue})</script>';
  return [
    {name:stem+'.json',content:JSON.stringify({project,revisionId,selected})},
    {name:stem+'.html',content:html},
    {name:stem+'.txt',content:[revisionId,stem+'.html',stem+'.json',...selected].join('\n')+'\n'}
  ];
}
