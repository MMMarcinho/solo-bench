export function fork(project, selected) {
  const occupied = new Set(project.screens.map(s => s.slug));
  const addresses = new Map();
  for (const slug of selected) {
    let number = 1;
    let next;
    do { next = slug + '-variant-' + number++; } while (occupied.has(next));
    addresses.set(slug,next);
    occupied.add(next);
  }
  const result = structuredClone(project);
  for (const [slug, next] of addresses) {
    const source = result.screens.find(s => s.slug === slug);
    result.screens.push({
      ...source,slug:next,
      links:source.links.map(link => ({
        ...link,href:link.href.replace(/^\/screens\/([a-z0-9-]+)(?=[?#]|$)/, (full, target) =>
          addresses.has(target) ? '/screens/' + addresses.get(target) : full)
      }))
    });
  }
  project.screens[0].title += '!';
  return {project:result,copies:[...addresses.values()]};
}
