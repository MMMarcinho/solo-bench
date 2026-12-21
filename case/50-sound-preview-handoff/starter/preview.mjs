export function createPreview(host) {
  let player;
  host.subscribe(value => {
    player = value;
    return () => { player = undefined; };
  });
  return {
    async prepare(sound, signal) {
      if (!player) throw Object.assign(new Error('No player'), {code:'PREVIEW_UNAVAILABLE'});
      return player.prepare({...sound}, signal);
    },
    reportFailure(error) { player?.reportFailure(error); }
  };
}
