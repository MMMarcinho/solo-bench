export function directory(state) {
  const seen = new Set();
  return state.groups.map(group => ({
    id: group.id, title: group.title, entries: group.entries.flatMap(entry => {
      if(seen.has(entry.id)) return [];
      seen.add(entry.id);
      return [{id:entry.id,label:entry.title?.trim() || '未命名',active:entry.id===state.active?.id,
        href:'/room?'+new URLSearchParams({group:group.id,id:entry.id})}];
    })
  }));
}
