// Some macOS plugin workers are compiled Bun executables, whose process.execPath
// cannot run a script. The installed Orca app can, with ELECTRON_RUN_AS_NODE=1.
// The path is fixed: never take it from the environment or PATH.
export function nodeExecutable() {
  return process.versions['bun'] ? '/Applications/Orca.app/Contents/MacOS/Orca' : process.execPath;
}
