export function createPreview(host) {
  let active;
  host.subscribe(player => {
    const lease = { player };
    active = lease;
    return () => { if (active?.player === player) active = undefined; };
  });
  return {
    async prepare(sound, signal) {
      if (!active) throw Object.assign(new Error('Preview unavailable'), {code:'PREVIEW_UNAVAILABLE'});
      return active.player.prepare(sound, signal);
    },
    reportFailure(error) { active?.player.reportFailure(error); }
  };
}
