export function createDesk(device, clock, grace) {
  let active;
  function finish(job, outcome) {
    if (active !== job) return;
    job.unsubscribe();
    if (job.timer !== undefined) clock.clearTimeout(job.timer);
    active = undefined;
    job.resolve?.(outcome);
  }
  return {
    start(id) {
      if (active) return false;
      const job = active = {id};
      job.unsubscribe = device.onSettled(notice => {
        if (notice === id) finish(job, 'settled');
      });
      device.begin(id);
      return true;
    },
    stop() {
      const job = active;
      if (!job) return Promise.resolve('idle');
      if (job.promise) return job.promise;
      job.promise = new Promise(resolve => { job.resolve = resolve; });
      job.timer = clock.setTimeout(() => {
        if (active !== job) return;
        job.unsubscribe();
        device.force(job.id);
        if (active === job) {
          active = undefined;
          job.resolve('forced');
        }
      }, grace);
      Promise.resolve(device.interrupt(job.id)).then(() => finish(job, 'settled')).catch(() => {});
      return job.promise;
    }
  };
}
