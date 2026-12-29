// The control socket has a seven-second deadline. A stalled request must not
// strand an undiscoverable owner. Exit with the lease held for boot recovery.
export async function boundedDrain(drain, exit = process.exit) {
  const deadline = setTimeout(() => exit(1), 6_000);
  try {
    await drain();
  } finally {
    clearTimeout(deadline);
  }
}

// All transitions happen before yielding. The Terminal claim survives disconnect.
export function createLifecycle(drain, onIdle = () => {}, loginDeadline = () => 0) {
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

  function waitForPlugin() {
    if (terminal || connections || draining) return;
    clearTimeout(timer);
    timer = setTimeout(
      () =>
        void shutdown().then(
          () => onIdle(0),
          () => onIdle(1),
        ),
      60_000 + Math.max(0, loginDeadline() - Date.now()),
    );
  }

  return {
    waitForPlugin,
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
      if (!connections) {
        if (loginDeadline() > Date.now()) waitForPlugin();
        else return shutdown();
      }
    },
    attach() {
      activate();
      connections++;
      let attached = true;
      return () => {
        if (!attached) return;
        attached = false;
        connections--;
        waitForPlugin();
      };
    },
    shutdown,
  };
}
