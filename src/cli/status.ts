// REQ-CLI-001 status reads the index, the handoff file, the questions, and the .openspec.yaml of each archive folder.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Entry } from "../index/types.ts";
import { readQuestions, renderQuestions } from "../handoff/questions.ts";
import { childEnv, GIT_REPO_VARS } from "../util/env.ts";
import { cmpStr, pyStrip, splitLines } from "../util/pystr.ts";

export const HANDOFF_PATH = ".ctx/handoff.md";

/** REQ-HND-003 the open questions as handoff.md renders them (022/D7). */
export function openQuestions(root: string): string[] {
  return renderQuestions(readQuestions(root)).open_questions;
}

/** REQ-HND-008 the one stderr line of status for a handoff that git tracks. Strict mode. */
export const TRACKED_HANDOFF_NOTE = `note: git tracks ${HANDOFF_PATH}. Add it to .gitignore. Run git rm --cached ${HANDOFF_PATH}. Then commit.`;

/**
 * REQ-HND-008 the note when the index or HEAD holds the handoff, else null (094/D9). It only reads.
 * HEAD still holds the path after `git rm --cached`, until a commit. The repo variables of a hook stay out.
 */
export function trackedHandoffNote(root: string): string | null {
  const env = childEnv();
  for (const k of GIT_REPO_VARS) delete env[k];
  const git = (args: string[]) => spawnSync("git", ["--literal-pathspecs", ...args, "--", HANDOFF_PATH], { cwd: root, env, encoding: "utf8" });
  const index = git(["ls-files"]);
  // no git, or no git repository
  if (index.status !== 0) return null;
  if (index.stdout !== "") return TRACKED_HANDOFF_NOTE;
  // with no commit yet, ls-tree fails and prints nothing
  const head = git(["ls-tree", "--name-only", "HEAD"]);
  return head.status === 0 && head.stdout !== "" ? TRACKED_HANDOFF_NOTE : null;
}

export interface StatusReport {
  changes: { change: string; done: number; open: number }[];
  last_archived: string | null;
  uncovered: number;
  handoff: boolean;
  current: string | null;
  open_questions: string[];
}

/** REQ-HND-003 the current task from .ctx/current.json, which task start writes, as next reads it (069/D3). */
function startedTask(root: string): string | null {
  try {
    const v = JSON.parse(readFileSync(join(root, ".ctx/current.json"), "utf8")) as { task?: unknown };
    return typeof v.task === "string" && v.task !== "" ? v.task : null;
  } catch {
    return null;
  }
}

/** REQ-HND-003 the current task from the handoff file. */
function handoffCurrent(root: string): string | null {
  const p = join(root, HANDOFF_PATH);
  if (!existsSync(p)) return null;
  for (const line of splitLines(readFileSync(p).toString("utf8"))) {
    const m = /^current: (.*)$/s.exec(line);
    if (m) return pyStrip(m[1]!);
  }
  return null;
}

/**
 * The `archived` value of an archive folder. OpenSpec does not write it today,
 * so the date at the start of the folder name is the fallback.
 */
export function archivedAt(root: string, folder: string): string {
  const p = join(root, "openspec", "changes", "archive", folder, ".openspec.yaml");
  if (existsSync(p)) {
    const m = /^archived:[ \t]*["']?([^"'\s#]+)/m.exec(readFileSync(p, "utf8"));
    if (m) return m[1]!;
  }
  return /^\d{4}-\d{2}-\d{2}/.exec(folder)?.[0] ?? "";
}

export function statusReport(root: string, entries: Entry[]): StatusReport {
  const changes = new Map<string, { done: number; open: number }>();
  const archived = new Set<string>();
  for (const e of entries) {
    const m = /^openspec\/changes\/archive\/([^/]+)\//.exec(e.file);
    if (m) {
      archived.add(m[1]!);
      continue;
    }
    if (e.kind === "task" && (e.status === "done" || e.status === "open") && e.change !== "main") {
      let c = changes.get(e.change);
      if (!c) changes.set(e.change, (c = { done: 0, open: 0 }));
      c[e.status]++;
    }
  }
  const covered = new Set(entries.filter((e) => e.kind === "test").flatMap((e) => e.refs));
  const uncovered = entries.filter((e) => e.kind === "req" && e.change === "main" && e.status === "active" && !covered.has(e.id));
  // REQ-CLI-001 order by the archived time in .openspec.yaml, then by folder name
  const last = [...archived].map((n) => ({ n, at: archivedAt(root, n) })).sort((a, b) => cmpStr(a.at, b.at) || cmpStr(a.n, b.n)).pop()?.n;
  const handoff = existsSync(join(root, HANDOFF_PATH));
  return {
    changes: [...changes.keys()].sort(cmpStr).map((c) => ({ change: c, ...changes.get(c)! })),
    last_archived: last ? last.replace(/^\d{4}-\d{2}-\d{2}-/, "") : null,
    uncovered: uncovered.length,
    handoff,
    current: startedTask(root) ?? (handoff ? handoffCurrent(root) : null),
    open_questions: openQuestions(root),
  };
}

/**
 * REQ-CLI-007 the status lines. The last line is always `next: ` and the command of the decision
 * of `specctx next`, or `none` when the decision has no command (030/D1, 030/D2).
 */
export function statusLines(r: StatusReport, next: string | null): string[] {
  const out = r.changes.map((c) => `${c.change}  done ${c.done}  open ${c.open}`);
  if (!r.changes.length) {
    out.push("no active change");
    if (r.last_archived !== null) out.push(`last archived: ${r.last_archived}`);
  }
  out.push(`uncovered active REQs in main: ${r.uncovered}`);
  if (r.handoff) out.push(`handoff: ${HANDOFF_PATH} (read it first)`);
  // REQ-HND-003 the current task shows with or without a handoff file
  if (r.current !== null) out.push(`current: ${r.current}`);
  // REQ-HND-003 a clone has no handoff file, so an open question alone also shows the count (094/D8)
  if (r.handoff || r.open_questions.length) {
    out.push(`open_questions: ${r.open_questions.length}`);
    // with no active change the questions are the agenda, so status prints them
    if (!r.changes.length) for (const q of r.open_questions) out.push(`- ${q}`);
  }
  out.push(`next: ${next ?? "none"}`);
  return out;
}
