// REQ-TASK-020 REQ-TASK-021 `task reverify <c>`: one run per Verify group for the done tasks whose files changed (089/D5).
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import type { Config } from "../config.ts";
import type { Entry } from "../index/types.ts";
import { integrityOf, type Integrity } from "../check/integrity.ts";
import { addQuestion, type StoredQuestion } from "../handoff/questions.ts";
import { staleAgainst } from "../check/evidence.ts";
import { groupRuns } from "../gate/rerun.ts";
import { resolveChange } from "../index/scan.ts";
import { UsageExit } from "../cli/errors.ts";
import { cmpTaskId } from "../gate/rerun.ts";
import { observe, recorded, sha256, type Observation } from "../util/hash.ts";
import { dumps } from "../util/json.ts";
import { redactPaths } from "../util/redact.ts";
import { isoNow } from "../util/time.ts";
import { reportMatcher } from "../verify/junit.ts";
import { tail } from "../verify/run.ts";
import { runTested, withCause } from "../verify/tested.ts";
import { namedFiles, verifyFiles } from "./files.ts";
import { evidenceRel, toTask, type Task } from "./tasks.ts";

export interface GroupResult {
  command: string;
  cwd: string;
  tasks: string[];
  exit: number | null;
  timed_out: boolean;
  /** REQ-TASK-024 the reports of the run show no executed test. The text says why, or null. */
  refused: string | null;
  duration_ms: number;
  tail: string;
}

/** A group with another exit than 0, a timeout, or no executed test. */
export const groupFailed = (g: GroupResult): boolean => g.timed_out || g.exit !== 0 || g.refused !== null;

export interface ReverifyResult {
  change: string;
  /** "ok", "nothing", or the reason the run stopped */
  outcome: "ok" | "nothing" | "integrity" | "input-unreadable" | "group-failed" | "verify-mutated";
  /** `runs`: the task line has a Verify command */
  integrity: { task: string; finding: Integrity; runs: boolean }[];
  selected: string[];
  groups: GroupResult[];
  /** the paths that read differently after the runs, or the unreadable paths */
  paths: string[];
  written: string[];
  duration_ms: number;
}

interface Item {
  id: string;
  command: string;
  cwd: string;
  task: Task;
  rel: string;
  ev: Record<string, unknown>;
  targets: string[];
}

/** The done tasks of an active change, in task ID order. */
function doneTasks(root: string, entries: Entry[], folder: string): Task[] {
  return entries
    .filter((e) => e.kind === "task" && e.change === folder && e.status === "done" && !e.file.includes("/archive/"))
    .sort((a, b) => cmpTaskId(a.id, b.id))
    .map((e) => toTask(root, e));
}

/** REQ-VER-004 the run folder of a Verify cwd, or null when it leaves the root. */
function runDir(root: string, cwd: string): string | null {
  const dir = resolve(root, cwd);
  const rel = relative(root, dir);
  return rel.startsWith("..") || isAbsolute(rel) ? null : dir;
}

/** The change folder of `<c>`, a key or a folder name, with at least one active task. */
export function reverifyChange(entries: Entry[], input: string): string {
  const folder = resolveChange(entries.filter((e) => e.kind === "task" && !e.file.includes("/archive/")), input);
  if (!folder) throw new UsageExit(`no active change ${input}`);
  return folder;
}

/** REQ-TASK-020 REQ-TASK-021 the whole run. It writes evidence only when every group passed on one stable read. */
export async function reverify(root: string, cfg: Config, entries: Entry[], folder: string): Promise<ReverifyResult> {
  const start = Date.now();
  const res: ReverifyResult = { change: folder, outcome: "nothing", integrity: [], selected: [], groups: [], paths: [], written: [], duration_ms: 0 };
  const finish = (o: ReverifyResult["outcome"]): ReverifyResult => ({ ...res, outcome: o, duration_ms: Date.now() - start });
  const tasks = doneTasks(root, entries, folder).filter((t) => existsSync(join(root, evidenceRel(t))));
  // REQ-TASK-020 step 2: the integrity rules run over every done task before any selection (089/D3)
  for (const t of tasks) {
    const bad = integrityOf(root, t.entry, evidenceRel(t));
    if (bad) res.integrity.push({ task: t.id, finding: bad, runs: t.verify.command !== null });
  }
  if (res.integrity.length) return finish("integrity");
  // REQ-TASK-021 step 3: P, the paths of every done task. Each task keeps its own target paths.
  const all: { task: Task; rel: string; ev: Record<string, unknown>; dir: string; targets: string[] }[] = [];
  const P = new Set<string>();
  const isReport = reportMatcher(cfg.verify.junit);
  for (const t of tasks) {
    const rel = evidenceRel(t);
    const ev = JSON.parse(readFileSync(join(root, rel), "utf8")) as Record<string, unknown>;
    const cwd = typeof ev.cwd === "string" ? ev.cwd : ".";
    const dir = runDir(root, cwd) ?? root;
    const keys = Object.keys(ev.files as Record<string, unknown>);
    const named = namedFiles(root, t.entry.paths ?? []);
    const vf = t.verify.command ? verifyFiles(root, dir, t.verify.command) : [];
    const paths = [...new Set([...keys, ...named, ...vf])].sort();
    for (const p of paths) P.add(p);
    // REQ-TASK-025 old evidence can still name a report. It counts for the selection, and the new evidence drops it.
    all.push({ task: t, rel, ev, dir, targets: paths.filter((p) => !isReport(p)) });
  }
  // REQ-TASK-021 step 4: S0. An unreadable path stops the run before any Verify.
  const readAll = (): Map<string, Observation> => new Map([...P].sort().map((p) => [p, observe(join(root, p))]));
  const s0 = readAll();
  res.paths = [...s0].filter(([, o]) => o.state === "unreadable").map(([p]) => p);
  if (res.paths.length) return finish("input-unreadable");
  const read = (p: string): string | null => recorded(s0.get(p)!);
  // REQ-TASK-020 step 5: select against S0. Manual records have no command to run.
  const items: Item[] = [];
  for (const a of all) {
    if (a.ev.kind !== "command") continue;
    if (staleAgainst(a.ev.files as Record<string, string | null>, read).length === 0) continue;
    const v = a.ev.verify as { command: string };
    items.push({ id: a.task.id, command: v.command, cwd: typeof a.ev.cwd === "string" ? a.ev.cwd : ".", task: a.task, rel: a.rel, ev: a.ev, targets: a.targets });
  }
  res.selected = items.map((i) => i.id);
  if (!items.length) return finish("nothing");
  // REQ-TASK-020 steps 6 and 7: one run per cwd and command, in the ID order of the first task
  const outputs = new Map<string, { stdout: Buffer; stderr: string }>();
  let failed = false;
  for (const g of groupRuns(items)) {
    const t0 = Date.now();
    const dir = runDir(root, g.cwd);
    let exit: number | null = null;
    let timedOut = false;
    let refused: string | null = null;
    let output = "";
    if (dir === null) output = `cwd ${g.cwd} is outside the project root\n`;
    else if (!existsSync(dir)) output = `cwd does not exist: ${g.cwd}\n`;
    else {
      try {
        const r = await runTested(root, cfg, g.command, dir);
        refused = r.refused;
        exit = r.exit;
        timedOut = r.timedOut;
        output = r.output;
        outputs.set(g.key, { stdout: r.stdout, stderr: r.stderr.toString("utf8") });
      } catch (e) {
        output = `spawn failed: ${e instanceof Error ? e.message : String(e)}\n`;
      }
    }
    const done: GroupResult = { command: g.command, cwd: g.cwd, tasks: g.members.map((m) => m.id), exit, timed_out: timedOut, refused, duration_ms: Date.now() - t0, tail: redactPaths(withCause(tail(output), refused), root) };
    if (groupFailed(done)) failed = true;
    res.groups.push(done);
  }
  // REQ-TASK-021 step 8: S1 over the same P. Any difference means a Verify changed an input.
  const s1 = readAll();
  res.paths = [...P].sort().filter((p) => !isReport(p) && JSON.stringify(s0.get(p)) !== JSON.stringify(s1.get(p)));
  if (res.paths.length) return finish("verify-mutated");
  if (failed) return finish("group-failed");
  // REQ-TASK-021 step 9: write each evidence file from S0, by a temp file that no reader takes for evidence
  const at = isoNow();
  const byKey = new Map(groupRuns(items).flatMap((g) => g.members.map((m) => [m.id, g.key] as const)));
  for (const it of items) {
    const out = outputs.get(byKey.get(it.id)!)!;
    const files: Record<string, string | null> = {};
    for (const p of it.targets) files[p] = recorded(s0.get(p)!);
    const ev = {
      ...it.ev,
      files,
      verify: { command: it.command, exit: 0, stdout_sha256: sha256(out.stdout), stderr_tail: redactPaths(tail(out.stderr), root) },
      verified_at: at,
    };
    const abs = join(root, it.rel);
    const tmp = `${abs}.tmp-${process.pid}`;
    writeFileSync(tmp, dumps(ev) + "\n");
    renameSync(tmp, abs);
    res.written.push(it.id);
  }
  return finish("ok");
}

/** REQ-TASK-020 the `--json` summary. */
export function summary(r: ReverifyResult): Record<string, unknown> {
  return {
    change: r.change,
    duration_ms: r.duration_ms,
    executions: r.groups.length,
    failed: r.groups.filter(groupFailed).length,
    groups: r.groups.length,
    outcome: r.outcome,
    passed: r.groups.filter((g) => !groupFailed(g)).length,
    selected: r.selected.length,
    ...(r.paths.length ? { paths: r.paths } : {}),
    ...(r.integrity.length ? { integrity: r.integrity.map((i) => `${i.finding.rule} ${i.finding.detail}`) } : {}),
    tasks: r.selected,
    written: r.written,
  };
}

/**
 * REQ-LOOP-028 a drift, or invalid evidence with no Verify command, needs a human. One open `stage: drift` question per
 * task. The evidence stays. Returns the questions that block, new or open.
 */
export function driftQuestions(root: string, r: ReverifyResult, qs: StoredQuestion[]): StoredQuestion[] {
  const out: StoredQuestion[] = [];
  for (const i of r.integrity) {
    if (i.finding.rule === "evidence-invalid" && i.runs) continue;
    const open = qs.find((q) => q.status === "open" && q.task === i.task && q.stage === "drift");
    if (open) {
      out.push(open);
      continue;
    }
    const text =
      i.finding.rule === "verify-drift"
        ? `The Verify of ${i.task} changed: ${i.finding.detail.slice(i.task.length + 1)}. Approve to accept the new Verify, or reject and restore the task line.`
        : `The evidence of ${i.task} is not valid, and the task has no Verify command. Approve to reopen the task.`;
    out.push(addQuestion(root, i.task, text, "drift", i.finding.drift_key));
  }
  return out;
}
