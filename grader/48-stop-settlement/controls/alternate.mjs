export function createDesk(device, clock, grace) {
  let current;
  const complete = (entry, label) => {
    if (entry !== current) return;
    current = undefined;
    entry.off();
    if (entry.deadline != null) clock.clearTimeout(entry.deadline);
    entry.listeners.forEach(resolve => resolve(label));
  };
  return {
    start(id) {
      if (current) return false;
      const entry = {id, listeners: []};
      current = entry;
      entry.off = device.onSettled(value => { if (value === id) complete(entry, 'settled'); });
      device.begin(id);
      return true;
    },
    stop() {
      const entry = current;
      if (!entry) return Promise.resolve('idle');
      const result = new Promise(resolve => entry.listeners.push(resolve));
      if (entry.listeners.length === 1) {
        entry.deadline = clock.setTimeout(() => {
          if (entry !== current) return;
          entry.off();
          device.force(entry.id);
          current = undefined;
          entry.listeners.forEach(resolve => resolve('forced'));
        }, grace);
        void Promise.resolve(device.interrupt(entry.id)).catch(() => {});
      }
      return result;
    }
  };
}
