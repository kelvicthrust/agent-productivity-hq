// All transitions happen before yielding. Only authenticated host adapters may
// eventually hold a transient attachment. The Terminal claim survives disconnect.
export function createLifecycle(drain) {
  let terminal = false;
  let connections = 0;
  let timer;
  let draining;

  function activate() {
    if (draining) throw new Error('Agent Productivity HQ is shutting down.');
    clearTimeout(timer);
  }

  function shutdown() {
    clearTimeout(timer);
    terminal = false;
    return (draining ??= Promise.resolve().then(drain));
  }

  return {
    get browserEnabled() {
      return terminal;
    },
    get phase() {
      if (draining) return 'draining';
      return terminal || connections ? 'active' : 'idle';
    },
    acquireTerminal() {
      activate();
      terminal = true;
    },
    stopTerminal() {
      terminal = false;
      if (!connections) return shutdown();
    },
    attach() {
      activate();
      connections++;
      let attached = true;
      return () => {
        if (!attached) return;
        attached = false;
        connections--;
        if (!terminal && !connections && !draining) {
          timer = setTimeout(shutdown, 60_000);
        }
      };
    },
    shutdown,
  };
}
