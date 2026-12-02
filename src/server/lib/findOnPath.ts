import { access, constants, stat } from 'node:fs/promises';
import { delimiter, join } from 'node:path';

/** Check whether PATH contains an executable file without opening or running it. */
export async function findOnPath(
  name: string,
  env: Readonly<Record<string, string | undefined>>,
): Promise<boolean> {
  const folders = (env['PATH'] ?? '').split(delimiter).filter((folder) => folder !== '');
  for (const folder of new Set(folders)) {
    const candidate = join(folder, name);
    try {
      if (!(await stat(candidate)).isFile()) continue;
      await access(candidate, constants.X_OK);
      return true;
    } catch {
      // Missing or inaccessible here. Check the next folder.
    }
  }
  return false;
}
