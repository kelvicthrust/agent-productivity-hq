/**
 * A path as one shell word. Double quotes when nothing in the path is special inside them (the macOS data folder has a space and
 * nothing else), so the common case reads as the contract shows it; single quotes otherwise, which is always safe. Removal uses
 * it to recognise a quoted script path in an existing settings file.
 */
export function shellQuote(path: string): string {
  return /^[^"\\$`!\n']*$/.test(path) ? `"${path}"` : `'${path.replaceAll("'", `'\\''`)}'`;
}
