// REQ-JRN-003 REQ-TASK-011 REQ-IDX-031 the folder for files that git never sees.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const LOCAL_DIR = ".ctx/local";

/** Make .ctx/local/ with a .gitignore of `*`, so nothing in it reaches git. Returns the absolute folder. */
export function ensureLocalDir(root: string): string {
  const dir = join(root, LOCAL_DIR);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, ".gitignore");
  if (!existsSync(ignore)) writeFileSync(ignore, "*\n");
  return dir;
}
