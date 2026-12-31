export function createDesk(device) {
  let id;
  return {
    start(next) {
      if (id !== undefined) return false;
      id = next;
      device.begin(id);
      device.onSettled(settled => { if (settled === id) id = undefined; });
      return true;
    },
    async stop() {
      if (id === undefined) return 'idle';
      await device.interrupt(id);
      id = undefined;
      return 'settled';
    }
  };
}
