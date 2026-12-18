const encode = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function buildSet(project, revisionId, ids){
 const revision = project.revisions.find(entry => entry.id === revisionId);
 const selected=[], controls=[];
 for(const entry of revision.stops){
  if(!ids.includes(entry.id)) continue;
  selected.push(entry.id);
  controls.push(`<button data-stop="${encode(entry.id)}" onclick="document.querySelector('#cue').textContent=this.title" title="${encode(entry.cue)}">${encode(entry.title)}</button>`);
 }
 const component = value=>Array.from(new TextEncoder().encode(value),n=>n.toString(36).padStart(2,'0')).join('');
 const common=['handoff',component(revisionId),...selected.map(component)].join('_');
 return [
  {name:common+'.txt',content:[revisionId,common+'.html',common+'.json',...selected].join('\n')},
  {name:common+'.html',content:`<!doctype html><meta charset="utf-8"><div id="revision">${encode(revisionId)}</div><div id="replay">${controls.join('')}</div><div id="cue"></div>`},
  {name:common+'.json',content:JSON.stringify({selected,project,revisionId})}
 ];
}
