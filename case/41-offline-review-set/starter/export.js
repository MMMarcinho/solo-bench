export function buildSet(project,revisionId,selected) {
  const revision = project.revisions.find(item => item.id === revisionId);
  return [
    {name:'review.json',content:JSON.stringify({project,revisionId,selected})},
    {name:'review.html',content:'<!doctype html><meta charset="utf-8"><h1>Review</h1><p id="revision">'+revision.id+'</p><section id="replay"></section><output id="cue"></output>'},
    {name:'review.txt',content:revisionId+'\nreview.json\nreview.html\n'}
  ];
}
