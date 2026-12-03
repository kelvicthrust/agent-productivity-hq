export const ACCOUNTS_COPY = {
  loading: 'Looking at your accounts…',
  loadFailed: 'Couldn’t load your accounts. Reload the page to try again.',
  fallback: 'Try again in a moment.',

  chatgpt: {
    name: 'ChatGPT',
    connecting: 'Connecting…',
    disconnecting: 'Disconnecting…',
    cancel: 'Cancel',
    cancelling: 'Cancelling…',
    startAgain: 'Start again',
    /**
     * The disclosure beside the Connect button (owner choice P4; design-to-code › "ChatGPT connect disclosure"): the dashboard
     * starts Codex's own sign-in, and a Codex that was signed out is signed in by it, on this computer, not only in the dashboard.
     */
    signInCaption: 'This signs Codex in on this computer too.',
    waiting: {
      heading: 'Finish signing in to ChatGPT',
      body: 'The sign-in page opens in a new tab. When you finish there, this page picks it up.',
      open: 'Open the ChatGPT sign-in page',
      /** The sign-in is running on the server but this page did not start it (a reload, or another tab). */
      lost: 'A ChatGPT sign-in is waiting, but this page has no sign-in page to show for it. Cancel it, or start again to open a new one.',
      expires: (when: string) => `The sign-in is open until ${when}.`,
    },
    toast: {
      existing: 'Using your existing Codex sign-in.',
      connected: 'ChatGPT connected. Usage report updated.',
      disconnected:
        'ChatGPT disconnected. Codex stays signed in, and what was imported stays on this machine.',
      couldNotConnect: (reason: string) => `Couldn’t connect ChatGPT. ${reason}`,
      couldNotDisconnect: (reason: string) => `Couldn’t disconnect ChatGPT. ${reason}`,
    },
  },

  claude: {
    title: 'Claude plan limits',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
    window: 'Window',
    close: 'Close',
    saving: 'Working…',
    on: 'Claude plan limits are on. They appear after Claude Code’s next reply.',
    off: 'Claude plan limits are off. Your status line is back as it was.',
  },

  preview: {
    install: {
      heading: 'Turn on Claude plan limits',
      intro:
        'HQ changes one setting in Claude Code: the status line below. Turning this off puts it back.',
      button: 'Turn on',
    },
    remove: {
      heading: 'Turn off Claude plan limits',
      intro: 'HQ puts your Claude Code status line back as shown and removes its own files.',
      button: 'Turn off',
    },
    loading: 'Reading your Claude Code settings…',
    retry: 'Read settings again',
    file: 'Settings file',
    resolvedFile: 'Resolved file',
    current: 'Status line now',
    next: 'Status line after',
    restore: 'Status line after',
    removeKey: 'No status line (the setting HQ added is removed).',
    alreadyRemoved: 'This file no longer runs HQ’s status line. Nothing in it changes.',
    none: 'None',
    notes: {
      kept: 'Your current status line keeps running; HQ reads the plan limits Claude Code passes to it.',
      compact: (sample: string) =>
        `Without a status line of your own, Claude Code shows a short usage line, for example “${sample}”.`,
      footer: 'Claude Code hides its footer hints while a status line is set.',
      overrides: (count: number) =>
        `${count} project ${count === 1 ? 'folder sets its' : 'folders set their'} own status line; plan limits aren’t read while working there.`,
      undo: 'A copy of your settings file is kept beside it the first time HQ changes it.',
    },
    refusal: {
      conflict: 'Review the settings and try again.',
      unreadable: 'Fix or restore the file, then try again.',
    },
  },
} as const;
