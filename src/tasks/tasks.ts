// REQ-TASK-001 REQ-TASK-002 REQ-TASK-003 REQ-TASK-005 the task state machine over tasks.md.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UsageExit } from "../cli/errors.ts";
import type { Config } from "../config.ts";
import { changeKey, matchesChange, resolveTaskId } from "../index/scan.ts";
import { REQ } from "../ids/grammar.ts";
import type { Entry } from "../index/types.ts";
import { inPlace, type CloneQuestion } from "../lanes/questions.ts";
import { heldBy, holdersOf, readLanes, stateOf, stopsOf, type Lane, type LaneFacts } from "../lanes/state.ts";
import { runCommand } from "../runcmd.ts";
import { changedSinceStart, type Cur } from "./files.ts";
import { cmpStr, cmpTuple, splitLines } from "../util/pystr.ts";
import { parseVerify, type VerifySpec } from "../verify/parse.ts";

export interface Task {
  entry: Entry;
  id: string;
  change: string;
  group: string;
  num: string;
  done: boolean;
  archived: boolean;
  reqs: string[];
  line: string;
  text: string;
  verify: VerifySpec;
}

/** Raw lines of a file with their line ends, so an edit keeps every other byte. */
function rawLines(text: string): string[] {
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}

/** The task text without the REQ brackets and the Verify clause. */
export function taskText(title: string): string {
  let t = title;
  const v = t.indexOf("Verify:");
  if (v >= 0) t = t.slice(0, v);
  return t.replace(new RegExp(`\\[${REQ}(?:\\s*,\\s*${REQ})*\\]`, "g"), "").replace(/\s+/g, " ").trim();
}

export function toTask(root: string, e: Entry): Task {
  const lines = splitLines(readFileSync(join(root, e.file)).toString("utf8"));
  const line = lines[e.line - 1] ?? e.title;
  const num = e.id.slice(e.id.indexOf("/") + 1);
  return {
    entry: e,
    id: e.id,
    change: e.change,
    group: num.split(".")[0]!,
    num,
    done: e.status === "done",
    archived: e.file.includes("/archive/"),
    reqs: [...e.refs],
    line,
    text: taskText(e.title),
    verify: parseVerify(line),
  };
}

export function tasksOf(entries: Entry[]): Entry[] {
  return entries.filter((e) => e.kind === "task");
}

export function findTask(root: string, entries: Entry[], id: string): Task {
  // REQ-IDX-005 the full folder name works as an alias of the key
  const want = resolveTaskId(entries, id);
  let hits = tasksOf(entries).filter((e) => e.id === want);
  // REQ-TASK-012 a number without a change key names the one active task that ends with it (069/D5)
  if (hits.length === 0 && !id.includes("/")) {
    const short = tasksOf(entries).filter((e) => !e.file.includes("/archive/") && e.id.endsWith(`/${id}`));
    const ids = [...new Set(short.map((e) => e.id))].sort(cmpStr);
    if (ids.length > 1) throw new UsageExit(`no task ${id}. Did you mean ${ids.slice(0, -1).join(", ")} or ${ids.at(-1)}?`);
    hits = short;
  }
  if (hits.length === 0) throw new UsageExit(`no task ${id}`);
  // an active copy wins over an archived one with the same number
  hits.sort((a, b) => Number(a.file.includes("/archive/")) - Number(b.file.includes("/archive/")));
  return toTask(root, hits[0]!);
}

export function activeChanges(entries: Entry[]): string[] {
  const s = new Set<string>();
  for (const e of tasksOf(entries)) if (!e.file.includes("/archive/") && e.change !== "main") s.add(e.change);
  return [...s].sort(cmpStr);
}

/** The first open task whose earlier tasks in the same group are done, in the lowest numbered active change. */
export function nextTask(root: string, entries: Entry[], change?: string): Task | null {
  const changes = activeChanges(entries).filter((c) => !change || matchesChange(c, change));
  for (const c of changes) {
    const ts = tasksOf(entries)
      .filter((e) => e.change === c && !e.file.includes("/archive/"))
      .sort((a, b) => cmpTuple([a.file, a.line], [b.file, b.line]));
    for (const e of ts) {
      if (e.status !== "open") continue;
      const group = e.id.slice(e.id.indexOf("/") + 1).split(".")[0];
      const earlier = ts.filter((x) => x.line < e.line && x.file === e.file && x.id.slice(x.id.indexOf("/") + 1).split(".")[0] === group);
      if (earlier.every((x) => x.status === "done")) return toTask(root, e);
    }
  }
  return null;
}

/** What `next` may start in one change: a task, or the reason why each lane with open tasks is busy. `free` is there when several lanes had a chance. */
export type Pick = { task: Task; free?: { lane: Lane; facts: LaneFacts } } | { busy: string };

function currentTask(root: string): Cur | null {
  try {
    const v = JSON.parse(readFileSync(join(root, ".ctx/current.json"), "utf8")) as Cur;
    return typeof v.task === "string" ? v : null;
  } catch {
    return null;
  }
}

/** REQ-LOOP-041 the current task when it is an open task of an active change, and whether its files changed since its start. */
export function currentWork(root: string, entries: Entry[]): { task: Entry; changed: () => boolean } | null {
  const cur = currentTask(root);
  const task = cur && tasksOf(entries).find((e) => e.id === cur.task && e.status === "open" && !e.file.includes("/archive/"));
  return task ? { task, changed: () => changedSinceStart(root, cur) } : null;
}

/** why no lane of the change may start. It names each place, each merge, and `next` as the step after (095/D9). */
function busyReason(cfg: Config, facts: LaneFacts, folder: string, lanes: Lane[]): string {
  const next = runCommand(cfg.cli.run, "next");
  const lines = new Set<string>();
  let merges = true;
  const place = (lane: Lane): void => {
    const s = stateOf(facts, lane);
    if (s.state === "merge") lines.add(`Lane ${lane.id} waits for a merge from ${s.where.join(", ")}. Run git merge ${s.merge}, then run ${next}.`);
    else {
      merges = false;
      lines.add(`Lane ${lane.id} runs in ${s.where.join(", ")}${s.why ? ` (${s.why})` : ""}.`);
    }
  };
  for (const lane of lanes) {
    if (holdersOf(facts, lane.id).length) {
      place(lane);
      continue;
    }
    for (const stop of stopsOf(facts, lane.id)) {
      if (stop.kind === "approval") continue;
      // REQ-LOOP-041 an answer ends this wait, and a merge does not
      if (stop.kind === "question") {
        lines.add(`Lane ${lane.id} ${stop.why}.`);
        continue;
      }
      const other = stop.lane === null ? undefined : facts.get(stop.lane);
      const others = (stop.kind === "overlap" ? heldBy(facts, lane.id, stop) : other ? [other] : []).filter((l) => l.holders.length > 0);
      const placed = others.length > 0;
      // REQ-LOOP-040 the reason of such a wait already names its command
      if (!placed && !stop.repair && !(other && stopsOf(facts, other.id).some((s) => s.kind === "question"))) merges = false;
      // the shared path tells the reader why a lane with an order of its own still waits
      if (!placed || stop.kind === "overlap") lines.add(`Lane ${lane.id} ${stop.why}.`);
      others.forEach(place);
    }
  }
  const last = merges ? "" : ` Run ${next} again after you merge that work here.`;
  return `no free lane in ${folder}. ${[...lines].join(" ")}${last}`;
}

/**
 * REQ-LOOP-034 REQ-TASK-001 the task that `next` and `task next` give for one change (095/D9). Null with no open task.
 * The current task comes first. With no other place and no `After:` line it is the pick of nextTask. When the facts
 * cannot be read, it is that pick too, and `warn` says so.
 */
export function pickTask(root: string, cfg: Config, entries: Entry[], folder: string, questions: CloneQuestion[], warn: (line: string) => void): Pick | null {
  const first = nextTask(root, entries, folder);
  if (!first) return null;
  const cur = currentWork(root, entries);
  const asked = questions.filter((q) => q.status === "open" && q.task.startsWith(`${changeKey(folder)}/`));
  // REQ-LOOP-041 a current task that waits for an answer gives way, unless its files changed
  if (cur?.task.change === folder && (!asked.some((q) => q.task === cur.task.id) || cur.changed())) return { task: toTask(root, cur.task) };
  let facts: LaneFacts;
  try {
    facts = readLanes(root, cfg, warn, questions);
  } catch (e) {
    warn(`specctx: cannot read the lanes: ${(e as Error).message}. The other places are not checked.`);
    // REQ-LOOP-041 with no lanes, nobody can tell what waits for the answer
    if (asked.length) return { busy: `no free lane in ${folder}. Question ${asked[0]!.name} is open${inPlace(asked[0]!)}.` };
    return { task: first };
  }
  const all = facts.lanes.filter((l) => l.here && l.change === folder);
  const lanes = all.filter((l) => l.open.length > 0);
  if (!lanes.length) return { task: first };
  const free = lanes.filter((l) => !holdersOf(facts, l.id).length && stopsOf(facts, l.id).every((s) => s.kind === "approval"));
  // the order of a plan with no After: line, and nothing that another place holds back
  const plain = all.every((l, i) => l.after.join() === all.slice(0, i).map((x) => x.id).join())
    && lanes.every((l) => !holdersOf(facts, l.id).length && !stopsOf(facts, l.id).some((s) => s.kind === "overlap" || s.kind === "question"));
  if (plain) return { task: first };
  const lane = free.find((l) => l.tasks.some((t) => t.done)) ?? free[0];
  if (!lane) return { busy: busyReason(cfg, facts, folder, lanes) };
  return { task: findTask(root, entries, `${changeKey(folder)}/${lane.open[0]!.num}`), free: { lane, facts } };
}

/** Flip only the box characters on the task line. Every other byte of tasks.md stays. */
export function setBox(root: string, t: Task, done: boolean): void {
  const p = join(root, t.entry.file);
  const raw = rawLines(readFileSync(p).toString("utf8"));
  const i = t.entry.line - 1;
  const line = raw[i];
  if (line === undefined) throw new Error(`line ${t.entry.line} of ${t.entry.file} is missing`);
  const m = /^(\s*- )\[([ xX]?)\]/.exec(line);
  if (!m) throw new Error(`${t.entry.file}:${t.entry.line} is not a task line`);
  const box = done ? "[x]" : "[ ]";
  raw[i] = m[1] + box + line.slice(m[0].length);
  writeFileSync(p, raw.join(""));
  invalidateIndex(root);
}

/**
 * REQ-IDX-004 a write by specctx itself drops the index, so the next command rebuilds it
 * even when the edit lands in the same millisecond as the last build.
 */
export function invalidateIndex(root: string): void {
  rmSync(join(root, ".ctx/index.json"), { force: true });
}

export function evidenceRel(t: { id: string }): string {
  const [num, task] = t.id.split("/");
  return `.ctx/evidence/${num}/${task}.json`;
}

export function hasEvidence(root: string, t: { id: string }): boolean {
  return existsSync(join(root, evidenceRel(t)));
}
