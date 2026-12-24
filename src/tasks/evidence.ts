// REQ-TASK-004 REQ-TASK-009 evidence files under .ctx/evidence/<change key>/<task>.json.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { childEnv, GIT_REPO_VARS } from "../util/env.ts";
import { dumps } from "../util/json.ts";
import { isoNow } from "../util/time.ts";
import { VERSION } from "../version.ts";
import { evidenceRel, type Task } from "./tasks.ts";
import { ensureLocalDir } from "../journal/journal.ts";

export interface Evidence {
  task: string;
  reqs: string[];
  kind: "command" | "manual";
  verify: { command: string | null; exit: number | null; stdout_sha256: string | null; stderr_tail: string };
  files: Record<string, string | null>;
  /** REQ-TASK-004 the paths that REQ-TASK-009 added, sorted */
  diff: string[];
  at: string;
  verified_at?: string;
  tool_version: string;
  note?: string;
  bundle_chars?: number;
  started_at?: string;
  cwd?: string;
  /** REQ-TASK-005 the reopens of the task, oldest first (071/D2). Absent when the task never reopened. */
  reopens?: Reopen[];
}

export interface Reopen {
  at: string;
  reason: string;
}

/** REQ-TASK-005 the local record of a reopen, in .ctx/local/, which git never sees (071/D1). */
export interface ReopenRecord {
  task: string;
  at: string;
  reason: string;
  diff?: string[];
  /** REQ-TASK-019 the diff base at the reopen, as task start takes it (086/D3) */
  base?: { head: string; files: Record<string, string> };
  reopens: Reopen[];
}

/** REQ-TASK-005 `.ctx/local/reopen/<key>/<task>.json` */
export function recordRel(t: { id: string }): string {
  return evidenceRel(t).replace(/^\.ctx\/evidence\//, ".ctx/local/reopen/");
}

function readJson<T>(abs: string): T | null {
  try {
    return JSON.parse(readFileSync(abs, "utf8")) as T;
  } catch {
    return null;
  }
}

const reopenList = (v: unknown): Reopen[] =>
  Array.isArray(v) ? v.filter((x): x is Reopen => !!x && typeof x.at === "string" && typeof x.reason === "string").map((x) => ({ at: x.at, reason: x.reason })) : [];

/** REQ-TASK-005 the local record of a task, or null */
export function readRecord(root: string, t: { id: string }): ReopenRecord | null {
  // a damaged record counts as none, so the close falls back to HEAD (071/D2)
  const v = readJson<Record<string, unknown>>(join(root, recordRel(t)));
  if (!v || typeof v !== "object" || Array.isArray(v) || typeof v.at !== "string" || typeof v.reason !== "string") return null;
  const diff = Array.isArray(v.diff) ? v.diff.filter((x): x is string => typeof x === "string") : undefined;
  const b = v.base as { head?: unknown; files?: unknown } | undefined;
  const base = b && typeof b === "object" && typeof b.head === "string" && b.files && typeof b.files === "object" && !Array.isArray(b.files) ? { head: b.head, files: b.files as Record<string, string> } : undefined;
  return { task: t.id, at: v.at, reason: v.reason, reopens: reopenList(v.reopens), ...(diff !== undefined ? { diff } : {}), ...(base ? { base } : {}) };
}

/** REQ-TASK-005 the `reopens` of the evidence in HEAD, when no record holds them (071/D2). One git call. */
function reopensAtHead(root: string, t: { id: string }): Reopen[] {
  const env = childEnv();
  for (const k of GIT_REPO_VARS) delete env[k];
  const r = spawnSync("git", ["show", `HEAD:./${evidenceRel(t)}`], { cwd: root, env, encoding: "utf8" });
  if (r.error || r.status !== 0) return [];
  try {
    return reopenList((JSON.parse(r.stdout) as { reopens?: unknown }).reopens);
  } catch {
    return [];
  }
}

export function writeEvidence(root: string, t: Task, fl: { files: Record<string, string>; diff: string[] }, verify: Evidence["verify"], kind: Evidence["kind"], note?: string, cwd?: string): string {
  const ev: Evidence = {
    task: t.id,
    reqs: [...t.reqs],
    kind,
    verify,
    files: fl.files,
    diff: fl.diff,
    at: isoNow(),
    tool_version: VERSION,
  };
  if (note !== undefined) ev.note = note;
  if (cwd !== undefined) ev.cwd = cwd;
  // REQ-STAT-002 copy the bundle size and the start time that task start wrote for this task
  try {
    const cur = JSON.parse(readFileSync(join(root, ".ctx/current.json"), "utf8")) as { task?: string; bundle_chars?: unknown; started_at?: unknown };
    // REQ-LOOP-018 started_at only with bundle_chars, so a window that a failed run opened gives no cycle time (056/D4)
    if (cur.task === t.id && typeof cur.bundle_chars === "number") {
      ev.bundle_chars = cur.bundle_chars;
      if (typeof cur.started_at === "string") ev.started_at = cur.started_at;
    }
  } catch {
    // no current task
  }
  // REQ-TASK-005 the record of a reopen folds into the new evidence. With no record, HEAD keeps the list (071/D2).
  const rec = readRecord(root, t);
  const reopens = rec ? [...reopenList(rec.reopens), { at: rec.at, reason: rec.reason }] : reopensAtHead(root, t);
  if (reopens.length) ev.reopens = reopens;
  const rel = evidenceRel(t);
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), dumps(ev) + "\n");
  if (rec) rmSync(join(root, recordRel(t)), { force: true });
  return rel;
}

/**
 * REQ-TASK-005 reopen in place: write the local record, then delete the evidence file (071/D1).
 * Git history keeps the old evidence. An older record of the task merges into the new one.
 */
export function reopenEvidence(root: string, t: Task, reason: string, base?: ReopenRecord["base"] | null): ReopenRecord {
  const rel = evidenceRel(t);
  const old = readJson<{ diff?: unknown; reopens?: unknown }>(join(root, rel));
  const prev = readRecord(root, t);
  const reopens = old ? reopenList(old.reopens) : prev ? reopenList(prev.reopens) : reopensAtHead(root, t);
  if (prev) reopens.push({ at: prev.at, reason: prev.reason });
  const diff = old && Array.isArray(old.diff) ? old.diff.filter((x): x is string => typeof x === "string") : prev?.diff;
  const rec: ReopenRecord = { task: t.id, at: isoNow(), reason, reopens, ...(diff !== undefined ? { diff } : {}), ...(base ? { base } : {}) };
  ensureLocalDir(root);
  const abs = join(root, recordRel(t));
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, dumps(rec) + "\n");
  rmSync(join(root, rel), { force: true });
  return rec;
}

/** REQ-LOOP-002 the file name pattern of a fail file. Every evidence reader skips it (024/D4). */
export const FAIL_RE = /\.fail-\d+\.json$/;

export const isFailFile = (name: string): boolean => FAIL_RE.test(name);

/** Every live evidence file, as a path relative to the root. Reopened copies and fail files are history and stay out. */
export function listEvidence(root: string): string[] {
  const dir = join(root, ".ctx/evidence");
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const c of readdirSync(dir).sort()) {
    let names: string[];
    try {
      names = readdirSync(join(dir, c));
    } catch {
      continue;
    }
    for (const n of names.sort()) {
      if (n.endsWith(".json") && !n.includes(".reopened-") && !isFailFile(n)) out.push(`.ctx/evidence/${c}/${n}`);
    }
  }
  return out;
}

/** REQ-LEARN-008 the paths that one evidence file lists. A damaged file lists none, as check reports it. */
export function evidenceFiles(root: string, rel: string): string[] {
  try {
    return Object.keys((JSON.parse(readFileSync(join(root, rel), "utf8")) as { files?: Record<string, string> }).files ?? {});
  } catch {
    return [];
  }
}

/**
 * REQ-LOOP-026 the newest verification time of the evidence of a change key: `verified_at`, or `at` when absent.
 * An empty string when the key has no evidence. A damaged file counts for nothing, as check reports it.
 */
export function newestVerifiedAt(root: string, key: string): string {
  let newest = "";
  for (const rel of listEvidence(root)) {
    if (rel.split("/")[2] !== key) continue;
    try {
      const ev = JSON.parse(readFileSync(join(root, rel), "utf8")) as { at?: unknown; verified_at?: unknown };
      const t = typeof ev.verified_at === "string" ? ev.verified_at : ev.at;
      if (typeof t === "string" && t > newest) newest = t;
    } catch {
      // a damaged evidence file is a check finding
    }
  }
  return newest;
}
