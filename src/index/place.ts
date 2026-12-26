// REQ-IDX-001 REQ-IDX-031 where the index file sits.
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { LOCAL_DIR } from "../util/localdir.ts";

export const INDEX_PATH = ".ctx/index.json";
export const LOCAL_INDEX = `${LOCAL_DIR}/index.json`;

/**
 * REQ-IDX-031 the index file of a project. Before `init`, no .gitignore line keeps `.ctx/index.json` out of git.
 * The index then goes to the local folder, so a first `context` leaves the tree clean (109/D7).
 */
export function indexPath(root: string): string {
  if (existsSync(join(root, INDEX_PATH))) return INDEX_PATH;
  // a file in the place of the folder never stops a command, as in REQ-JRN-003
  if (statSync(join(root, LOCAL_DIR), { throwIfNoEntry: false })?.isFile()) return INDEX_PATH;
  const ignore = join(root, ".gitignore");
  const lines = existsSync(ignore) ? readFileSync(ignore, "utf8").split("\n") : [];
  return lines.some((l) => l.trim().replace(/^\//, "") === INDEX_PATH) ? INDEX_PATH : LOCAL_INDEX;
}

/**
 * REQ-IDX-004 a write by specctx itself drops the index, so the next command rebuilds it
 * even when the edit lands in the same millisecond as the last build.
 */
export function dropIndex(root: string): void {
  for (const f of [INDEX_PATH, LOCAL_INDEX]) if (existsSync(join(root, f))) rmSync(join(root, f));
}
