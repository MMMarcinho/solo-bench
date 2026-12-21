export function createPreview(host) {
  let last = 0, currentId = null, current = null;
  const api = {
    prepare(sound, signal) {
      if (current === null) return Promise.reject(Object.assign(new Error(), {code:'PREVIEW_UNAVAILABLE'}));
      try { return Promise.resolve(Reflect.apply(current.prepare, current, [sound,signal])); }
      catch (e) { return Promise.reject(e); }
    },
    reportFailure(e) {
      if (current !== null) Reflect.apply(current.reportFailure, current, [e]);
    }
  };
  host.subscribe(handler => {
    const id = ++last;
    currentId = id;
    current = handler;
    return () => {
      if (currentId !== id) return;
      currentId = null;
      current = null;
    };
  });
  return api;
}
