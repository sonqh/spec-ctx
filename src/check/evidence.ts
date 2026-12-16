// REQ-CHK-003 evidence rules of check --strict.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Entry, Problem } from "../index/types.ts";
import { compared, observe } from "../util/hash.ts";
import { evidenceRel } from "../tasks/tasks.ts";
import { integrityOf } from "./integrity.ts";

/**
 * REQ-CHK-003 REQ-LOOP-008 the stale paths of one evidence file, sorted. A damaged file is stale as a whole and
 * returns its own path. check and next both read this, so the two never differ (031/D5).
 */
export function staleFiles(root: string, rel: string): string[] {
  let files: Record<string, string | null>;
  try {
    const ev = JSON.parse(readFileSync(join(root, rel), "utf8")) as { files?: unknown };
    // 089/D2 evidence with no files object is stale as a whole, so `{}` never reads fresh
    if (!ev || typeof ev !== "object" || !ev.files || typeof ev.files !== "object" || Array.isArray(ev.files)) return [rel];
    files = ev.files as Record<string, string | null>;
  } catch {
    return [rel];
  }
  // 089/D2 only ENOENT matches a recorded null. A path that is now a folder or unreadable is stale.
  return staleAgainst(files, (p) => compared(observe(join(root, p))));
}

/**
 * REQ-CHK-003 REQ-TASK-021 the recorded paths whose digest differs from a read, sorted (089/D2). `null` records a
 * confirmed absence and matches a read of `null`. `check`, `next`, layer 1, and `task reverify` all compare here.
 */
export function staleAgainst(files: Record<string, string | null>, read: (path: string) => string | null): string[] {
  return Object.keys(files).filter((p) => files[p] !== read(p)).sort();
}

/** REQ-LOOP-008 the first stale path of the evidence of a task, or null when it is fresh or absent (031/D5). */
export function staleOf(root: string, task: string): string | null {
  const rel = evidenceRel({ id: task });
  if (!existsSync(join(root, rel))) return null;
  return staleFiles(root, rel)[0] ?? null;
}

export function evidenceFindings(root: string, entries: Entry[], evidence: string[]): Problem[] {
  const out: Problem[] = [];
  const tasks = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.kind !== "task") continue;
    const l = tasks.get(e.id) ?? [];
    l.push(e);
    tasks.set(e.id, l);
  }
  const have = new Set<string>();
  for (const rel of evidence) {
    const parts = rel.split("/");
    const id = `${parts[2]}/${parts[3]!.replace(/\.json$/, "")}`;
    have.add(id);
    const copies = tasks.get(id) ?? [];
    const active = copies.find((t) => !t.file.includes("/archive/"));
    const task = active ?? copies[0];
    if (!task || task.status !== "done") {
      out.push([rel, 1, "evidence-without-done", id]);
      continue;
    }
    // archived changes are exempt from the integrity rules and from stale-evidence
    if (!active) continue;
    // REQ-CHK-026 a broken record or a changed Verify is hard. stale-evidence is a warning now (089/D1).
    const bad = integrityOf(root, active, rel);
    if (bad) out.push([rel, 1, bad.rule, bad.detail]);
  }
  for (const e of entries) {
    if (e.kind === "task" && e.status === "done" && !e.file.includes("/archive/") && !have.has(e.id)) {
      out.push([e.file, e.line, "done-without-evidence", e.id]);
    }
  }
  return out;
}

/** REQ-CHK-003 the stale paths of the valid evidence of active done tasks, as warnings (089/D1). */
export function staleWarnings(root: string, entries: Entry[], evidence: string[]): string[] {
  const done = new Map(entries.filter((e) => e.kind === "task" && e.status === "done" && !e.file.includes("/archive/")).map((e) => [e.id, e]));
  const out: string[] = [];
  for (const rel of evidence) {
    const parts = rel.split("/");
    const id = `${parts[2]}/${parts[3]!.replace(/\.json$/, "")}`;
    const e = done.get(id);
    if (!e || integrityOf(root, e, rel)) continue;
    for (const path of staleFiles(root, rel)) out.push(`stale-evidence ${id} ${path}`);
  }
  return out.sort();
}

/** REQ-CHK-003 manual evidence for a task in an active change is a warning, not a finding. */
export function manualWarnings(root: string, entries: Entry[], evidence: string[]): string[] {
  const active = new Set(entries.filter((e) => e.kind === "task" && !e.file.includes("/archive/") && e.change !== "main").map((e) => e.id));
  const out: string[] = [];
  for (const rel of evidence) {
    const parts = rel.split("/");
    const id = `${parts[2]}/${parts[3]!.replace(/\.json$/, "")}`;
    if (!active.has(id)) continue;
    try {
      const ev = JSON.parse(readFileSync(join(root, rel), "utf8")) as { kind?: string };
      if (ev.kind === "manual") out.push(`manual-evidence ${id}`);
    } catch {
      // a damaged file is a stale-evidence finding already
    }
  }
  return out.sort();
}
