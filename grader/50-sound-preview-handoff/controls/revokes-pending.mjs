export function createPreview(host) {
  let active;
  host.subscribe(player => {
    const lease = { player };
    active = lease;
    return () => { if (active === lease) active = undefined; };
  });
  return {
    async prepare(sound, signal) {
      if (!active) throw Object.assign(new Error('Preview unavailable'), {code:'PREVIEW_UNAVAILABLE'});
      const selected = active; const handle = await selected.player.prepare(sound, signal); if (selected !== active) throw new Error("replaced"); return handle;
    },
    reportFailure(error) { active?.player.reportFailure(error); }
  };
}
