export function fork(project, selected) {
  const output = structuredClone(project);
  const taken = new Set(output.screens.map(s=>s.slug));
  let serial = 0;
  const fresh = selected.map(() => {
    let route;
    do { route = 'guide-' + ++serial; } while (taken.has(route));
    taken.add(route);
    return route;
  });
  for (const [i, slug] of selected.entries()) {
    const node = project.screens.find(s=>s.slug===slug);
    const links = node.links.map(link => {
      const end = link.href.search(/[?#]/);
      const route = end < 0 ? link.href : link.href.slice(0,end);
      const mapped = selected.findIndex(name => route === '/screens/' + name);
      return {...link,href:mapped<0?link.href:'/screens/'+fresh[mapped]+(end<0?'':link.href.slice(end))};
    });
    output.screens.push({...node,slug:fresh[i],links});
  }
  return {project:output,copies:fresh};
}
