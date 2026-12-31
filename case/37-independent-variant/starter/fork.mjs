export function fork(project, selected) {
  const result = structuredClone(project);
  const copies = [];
  for (const slug of selected) {
    let copySlug = slug + '-copy';
    while (result.screens.some(s => s.slug === copySlug)) copySlug += '-copy';
    const original = result.screens.find(s => s.slug === slug);
    result.screens.push({...structuredClone(original),slug:copySlug});
    copies.push(copySlug);
  }
  return {project:result,copies};
}
