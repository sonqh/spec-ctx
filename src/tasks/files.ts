// REQ-TASK-009 REQ-TASK-015 REQ-TASK-010 REQ-TASK-004 REQ-TASK-022 the files that evidence records: named, Verify, and diff files.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { childEnv, GIT_REPO_VARS } from "../util/env.ts";
import { fileSha256 } from "../util/hash.ts";
import { reportMatcher } from "../verify/junit.ts";
import { readRecord } from "./evidence.ts";
import { evidenceRel, type Task } from "./tasks.ts";

export interface Base {
  head: string;
  files: Record<string, string>;
  /** REQ-LOOP-041 the deleted files and the changed skill copies at the start. Absent with none. */
  other?: Record<string, string>;
}

export interface Cur {
  task?: string;
  base?: Base;
}

export interface TaskFiles {
  files: Record<string, string>;
  diff: string[];
  note: string | null;
}

interface Run {
  status: number | null;
  out: Buffer;
}

const EXCLUDE = ["--", ".", ":!.ctx", ":!.claude"];

/** One git command in the project root. The repo variables that a hook sets stay out, so the root decides the repo (066/D9). */
function git(root: string, args: string[], input?: string): Run | null {
  const env = childEnv();
  for (const k of GIT_REPO_VARS) delete env[k];
  const r = spawnSync("git", args, { cwd: root, env, input, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return null;
  return { status: r.status, out: r.stdout };
}

const zlist = (b: Buffer): string[] => b.toString("utf8").split("\0").filter(Boolean);

const isFile = (abs: string): boolean => {
  try {
    return statSync(abs).isFile();
  } catch {
    return false;
  }
};

/** 077/D1 the tasks.md of a change folder at the project root: `openspec/changes/<name>/tasks.md` or the same under `archive/`. */
const CHANGE_TASKS = /^openspec\/changes\/(?:archive\/)?[^/]+\/tasks\.md$/;

/** 066/D5 the tasks.md of a change is edited after the evidence, so it never counts. A tasks.md elsewhere is work (077/D1). */
const skipPath = (p: string): boolean => p === ".ctx" || p.startsWith(".ctx/") || p === ".claude" || p.startsWith(".claude/") || CHANGE_TASKS.test(p);

/** 066/D6 the paths that git ignores. Exit 1 means none. Any other failure means none are known. */
function ignored(root: string, paths: string[]): Set<string> {
  if (paths.length === 0) return new Set();
  const r = git(root, ["check-ignore", "-z", "--stdin"], paths.join("\0") + "\0");
  if (!r || r.status !== 0) return new Set();
  return new Set(zlist(r.out));
}

/** The existing regular files of a path list that no filter drops, sorted. */
function keep(root: string, paths: string[]): string[] {
  const cand = [...new Set(paths)].filter((p) => !skipPath(p) && isFile(join(root, p)));
  const ign = ignored(root, cand);
  return cand.filter((p) => !ign.has(p)).sort();
}

/** The changed and untracked paths since a head, or null when git fails (066/D4). */
function changedSince(root: string, head: string): string[] | null {
  const d = git(root, ["diff", "-z", "--name-only", "--relative", head, ...EXCLUDE]);
  if (!d || d.status !== 0) return null;
  const u = git(root, ["ls-files", "-z", "-o", "--exclude-standard", ...EXCLUDE]);
  if (!u || u.status !== 0) return null;
  return [...zlist(d.out), ...zlist(u.out)];
}

const digests = (root: string, paths: string[]): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const p of paths) {
    const d = fileSha256(join(root, p));
    if (d) out[p] = d;
  }
  return out;
};

/** REQ-TASK-009 the HEAD commit and the digest of each changed or untracked file, or null with no git or no commit. */
export function snapshotBase(root: string): Base | null {
  const h = git(root, ["rev-parse", "--verify", "-q", "HEAD"]);
  if (!h || h.status !== 0) return null;
  const head = h.out.toString("utf8").trim();
  const list = changedSince(root, head);
  if (!list) return null;
  const other = unlisted(root);
  return { head, files: digests(root, keep(root, list)), ...(Object.keys(other).length ? { other } : {}) };
}

/**
 * REQ-TASK-022 the base of a second start of one task: the new HEAD, and only the files that did not change since the
 * old base. `touchedSince` then still reports each uncommitted file that changed after the first start (093/D1, 093/D2).
 */
export function carryBase(old: Base, now: Base): Base {
  const same = (a: Record<string, string>, b: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(a).filter(([p, d]) => b[p] === d));
  const other = same(now.other ?? {}, old.other ?? {});
  return { head: now.head, files: same(now.files, old.files), ...(Object.keys(other).length ? { other } : {}) };
}

/** REQ-TASK-009 the files whose digest differs from the base or that the base lacks. Null means the base is lost. */
export function touchedSince(root: string, base: Base): string[] | null {
  const list = changedSince(root, base.head);
  if (!list) return null;
  const now = digests(root, keep(root, list));
  return Object.keys(now).filter((p) => base.files[p] !== now[p]).sort();
}

/**
 * REQ-LOOP-041 true when files changed since the start of the current task, or when nobody can tell. A start of another
 * task then drops the diff base, and the commit loses these files (093).
 */
export function changedSinceStart(root: string, cur: Cur | null): boolean {
  if (!cur?.base) return true;
  const touched = touchedSince(root, cur.base);
  if (touched === null || touched.length > 0) return true;
  const now = unlisted(root);
  return Object.keys(now).some((p) => cur.base!.other?.[p] !== now[p]);
}

/**
 * REQ-LOOP-041 the changes that `files` leaves out and that each task commit takes: a deleted file, with an empty digest,
 * and a changed skill copy under `.claude/skills` (070/D2, 077/D2).
 */
function unlisted(root: string): Record<string, string> {
  const changed = (...args: string[]): string[] => {
    const r = git(root, ["diff", "-z", "--name-only", "--no-renames", "--relative", ...args]);
    return r && r.status === 0 ? zlist(r.out) : [];
  };
  const paths = [...changed("--diff-filter=D", "HEAD", "--", ".", ":!.ctx"), ...changed("HEAD", "--", ".claude/skills")];
  return Object.fromEntries([...new Set(paths)].sort().map((p) => [p, fileSha256(join(root, p)) ?? ""]));
}

/** REQ-TASK-004 the existing files that a task line names. */
export function namedFiles(root: string, paths: string[]): string[] {
  return keep(root, paths.map((p) => p.replace(/^(\.\/)+/, "")).filter((p) => !isAbsolute(p) && !p.startsWith("../")));
}

/** REQ-TASK-004 the path tokens of a Verify command: the rule of 066/D3, before any file check. */
export function verifyTokens(command: string): string[] {
  const out: string[] = [];
  for (const raw of command.split(/\s+/)) {
    const t = raw.replace(/[;()<>"'`]/g, "").replace(/^[A-Za-z_][A-Za-z0-9_]*=/, "");
    if (!t || t.startsWith("-") || !(t.includes("/") || t.includes("."))) continue;
    if (isAbsolute(t) || t.startsWith("&")) continue;
    out.push(t);
  }
  return out;
}

/** REQ-TASK-004 the existing files that a Verify command names, inside the root (066/D3). */
export function verifyFiles(root: string, dir: string, command: string): string[] {
  const out: string[] = [];
  for (const t of verifyTokens(command)) {
    for (const base of [dir, root]) {
      const abs = resolve(base, t);
      const rel = relative(root, abs);
      if (rel.startsWith("..") || isAbsolute(rel)) break;
      if (isFile(abs)) {
        out.push(rel.split(sep).join("/"));
        break;
      }
    }
  }
  return keep(root, out);
}

/**
 * REQ-QRY-030 true when a path token of the command names nothing under the root (068/D3). An npm package spec,
 * a token that starts with `@` or holds `@` after a name, is no path. A token outside the root is not checked.
 * A glob, a regex, a jq path, a URL, and a name that ends in `.` are no path either. A redirect prefix such as `2>`
 * is cut first. Only this check reads these rules, so `verifyFiles` and the evidence of change 066 stay as they are.
 */
export function namesMissingPath(root: string, dir: string, command: string): boolean {
  const tokens = command.split(/\s+/).flatMap((raw) => verifyTokens(raw.replace(/^\d*[<>]+/, "")));
  for (const t of tokens) {
    if (t.startsWith("@") || /[^/@]@/.test(t) || /[*?[\]$^\\:#]/.test(t) || t.endsWith(".")) continue;
    let outside = false;
    let found = false;
    for (const base of [dir, root]) {
      const rel = relative(root, resolve(base, t));
      if (rel.startsWith("..") || isAbsolute(rel)) {
        outside = true;
        break;
      }
      if (existsSync(resolve(base, t))) {
        found = true;
        break;
      }
    }
    if (!found && !outside) return true;
  }
  return false;
}

/** REQ-TASK-010 the `diff` paths of the local reopen record, else of the newest reopened copy, or none (071/D3). */
function carried(root: string, t: { id: string }): string[] {
  const rec = readRecord(root, t);
  if (rec) return Array.isArray(rec.diff) ? keep(root, rec.diff.filter((x): x is string => typeof x === "string")) : [];
  const rel = evidenceRel(t).replace(/\.json$/, "");
  const dir = join(root, rel.slice(0, rel.lastIndexOf("/")));
  const stem = rel.slice(rel.lastIndexOf("/") + 1) + ".reopened-";
  if (!existsSync(dir)) return [];
  let best = 0;
  for (const n of readdirSync(dir)) {
    const m = n.startsWith(stem) ? /^(\d+)\.json$/.exec(n.slice(stem.length)) : null;
    if (m && Number(m[1]) > best) best = Number(m[1]);
  }
  if (!best) return [];
  try {
    const ev = JSON.parse(readFileSync(join(root, `${rel}.reopened-${best}.json`), "utf8")) as { diff?: unknown };
    return Array.isArray(ev.diff) ? keep(root, ev.diff.filter((x): x is string => typeof x === "string")) : [];
  } catch {
    return [];
  }
}

/** REQ-TASK-004 REQ-TASK-009 REQ-TASK-010 the `files` and `diff` of the evidence of a task, and the note for a missing base. */
export function taskFiles(root: string, t: Pick<Task, "id" | "entry" | "verify">, dir: string, cur: Cur | null, reports: readonly string[] = []): TaskFiles {
  const isReport = reportMatcher(reports);
  let diff: string[] = [];
  let cause: string | null = null;
  // REQ-TASK-019 the base of task start wins. Else the base that task reopen kept in its record (086/D4).
  const rec = readRecord(root, t);
  const base = cur?.task === t.id && cur.base ? cur.base : rec?.base ?? null;
  if (base) {
    const d = touchedSince(root, base);
    if (d) diff = d;
    else cause = "base lost";
  } else {
    const h = git(root, ["rev-parse", "--verify", "-q", "HEAD"]);
    cause = !h || h.status !== 0 ? "no git repo" : "no task start";
  }
  // REQ-TASK-010 the record diff carries with any base. Old reopened copies carry only with no base.
  const carry = rec || cause ? carried(root, t) : [];
  // REQ-TASK-025 the report of a later run must not make the task stale
  diff = [...new Set([...diff, ...carry])].filter((p) => !isReport(p));
  const paths = [...namedFiles(root, t.entry.paths ?? []), ...(t.verify.command ? verifyFiles(root, dir, t.verify.command) : []), ...diff].filter((p) => !isReport(p));
  const files = digests(root, [...new Set(paths)].sort());
  const note = cause
    ? `note: no diff base for ${t.id} (${cause}). Evidence files hold the ${carry.length ? "named, Verify, and carried diff" : "named and Verify"} files only.`
    : null;
  return { files, diff: [...new Set(diff)].sort(), note };
}
