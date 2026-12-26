// REQ-CLI-013 REQ-CLI-015 the write phase of an archive. It writes every spec and moves the folder, or it restores every file.
import { existsSync, mkdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { dropIndex } from "../index/place.ts";
import type { Plan } from "./plan.ts";

/** The file operations of the write phase. A test replaces one to make a step fail. */
export interface Ops {
  write: (path: string, data: string) => void;
  rename: (from: string, to: string) => void;
  remove: (path: string) => void;
  mkdir: (path: string) => void;
  rmdir: (path: string) => void;
}

export const realOps: Ops = {
  write: (p, d) => writeFileSync(p, d),
  rename: (a, b) => renameSync(a, b),
  remove: (p) => rmSync(p, { force: true }),
  mkdir: (p) => mkdirSync(p),
  rmdir: (p) => rmdirSync(p),
};

/** The folders from `base` down to `dir` that do not exist yet, the shallowest first. */
function missingDirs(dir: string, base: string): string[] {
  const out: string[] = [];
  let at = dir;
  while (at.startsWith(base) && !existsSync(at)) {
    out.unshift(at);
    at = dirname(at);
  }
  return out;
}

/** The lines that `archive` prints for a plan that was applied. */
export function summary(plan: Plan): string[] {
  const out: string[] = [];
  for (const s of plan.specs) {
    if (!s.write) continue;
    out.push(`Applying changes to openspec/specs/${s.cap}/spec.md:`);
    if (s.counts.added) out.push(`  + ${s.counts.added} added`);
    if (s.counts.modified) out.push(`  ~ ${s.counts.modified} modified`);
    if (s.counts.removed) out.push(`  - ${s.counts.removed} removed`);
    if (s.counts.renamed) out.push(`  → ${s.counts.renamed} renamed`);
  }
  if (!plan.specs.some((s) => s.write)) out.push("Specs already in sync; no files were changed.");
  out.push(`Change '${plan.change}' archived as '${plan.archiveName}'.`);
  return out;
}

/** REQ-CLI-015 D8 write each spec to a temp file, rename the temp files over the targets, then move the change folder. */
export function applyArchive(plan: Plan, ops: Ops = realOps): string[] {
  const made: string[] = [];
  const temps: string[] = [];
  const renamed: { target: string; before: string | null }[] = [];
  let moved = false;
  try {
    const mkdirs = (dir: string, base: string): void => {
      for (const d of missingDirs(dir, base)) {
        ops.mkdir(d);
        made.push(d);
      }
    };
    const specsDir = join(plan.root, "openspec", "specs");
    for (const s of plan.specs) {
      if (!s.write) continue;
      mkdirs(dirname(s.target), specsDir);
      const tmp = `${s.target}.archive-tmp`;
      temps.push(tmp);
      ops.write(tmp, s.rebuilt);
    }
    for (const s of plan.specs) {
      if (!s.write) continue;
      ops.rename(`${s.target}.archive-tmp`, s.target);
      renamed.push({ target: s.target, before: s.before });
    }
    mkdirs(plan.archiveDir, join(plan.root, "openspec"));
    ops.rename(plan.changeDir, plan.archivePath);
    moved = true;
  } catch (e) {
    // undo in reverse, and keep going when one undo fails
    const failed: string[] = [];
    const undo = (f: () => void): void => {
      try {
        f();
      } catch (u) {
        failed.push(u instanceof Error ? u.message : String(u));
      }
    };
    if (moved) undo(() => ops.rename(plan.archivePath, plan.changeDir));
    for (const r of renamed.reverse()) undo(() => (r.before === null ? ops.remove(r.target) : ops.write(r.target, r.before)));
    for (const t of temps) undo(() => ops.remove(t));
    for (const d of made.reverse()) undo(() => ops.rmdir(d));
    if (failed.length === 0) throw e;
    const first = e instanceof Error ? e.message : String(e);
    throw new Error(`${first}\nRollback also failed: ${failed.join("; ")}`);
  }
  // REQ-IDX-031 a move keeps the count and the times of the files, so the stale check cannot see it
  dropIndex(plan.root);
  return summary(plan);
}

