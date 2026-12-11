window.XR_PORTAL = (() => {
  let queue = Promise.resolve();
  const run = options => {
    const task = queue.then(async () =>
      (await fetch('/.netlify/functions/xr-portal-session', {
        ...options, cache:'no-store', credentials:'same-origin'
      })).ok);
    queue = task.catch(() => {});
    return task;
  };
  return Object.freeze({
    set: token => token ? run({method:'POST',headers:{Authorization:'Bearer ' + token}}) : Promise.resolve(false),
    clear: () => run({method:'DELETE'})
  });
})();
