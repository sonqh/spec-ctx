// REQ-CLI-004 the markdown files under a root that match space separated globs, in a stable order.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { anyMatch, globRe } from "./glob.ts";
import { cmpStr } from "./pystr.ts";

const SKIP = new Set(["node_modules", ".git", ".ctx", "dist", "build"]);

export function markdownFiles(root: string, globs: string): string[] {
  const res = globs.split(/\s+/).filter(Boolean).map(globRe);
  const out: string[] = [];
  const walk = (abs: string, rel: string): void => {
    let names: string[];
    try {
      names = readdirSync(abs).sort(cmpStr);
    } catch {
      return;
    }
    for (const n of names) {
      const p = join(abs, n);
      const r = rel ? `${rel}/${n}` : n;
      let dir = false;
      try {
        dir = statSync(p).isDirectory();
      } catch {
        continue;
      }
      if (dir) {
        if (!SKIP.has(n)) walk(p, r);
      } else if (anyMatch(res, r)) out.push(r);
    }
  };
  walk(root, "");
  return out;
}
