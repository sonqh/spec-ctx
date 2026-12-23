// REQ-HND-001 REQ-HND-002 the generated session handoff in .ctx/handoff.md.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UsageExit } from "../cli/errors.ts";
import { changeKey, matchesChange } from "../index/scan.ts";
import { activeFolders, gatePassed } from "../loop/next.ts";
import type { Entry } from "../index/types.ts";
import { readLessons, type Warn } from "../learn/records.ts";
import { listEvidence, readRecord, type Reopen } from "../tasks/evidence.ts";
import { activeChanges, nextTask } from "../tasks/tasks.ts";
import { cmpStr, splitLines } from "../util/pystr.ts";
import { addQuestion, type QuestionStage, fromHandoffItems, hasQuestions, readQuestions, renderQuestions, resolveQuestion, writeQuestions, type Verdict } from "./questions.ts";

export const HANDOFF_PATH = ".ctx/handoff.md";
export const CURRENT_PATH = ".ctx/current.json";

const SCALARS = ["change", "current", "base", "as_of"] as const;
const LISTS = ["done", "reopened", "open_questions", "resolved"] as const;

export interface Handoff {
  change: string;
  current: string;
  base: string;
  as_of: string;
  done: string[];
  reopened: string[];
  open_questions: string[];
  resolved: string[];
  next: string;
  evidence: string;
  /** REQ-HND-002 the n of the question that `ask` added (022/D9). Not rendered. */
  asked?: number;
  /** REQ-HND-002 the count of questions that `write` moved into questions.json (022/D8). Not rendered. */
  migrated?: number;
}

function empty(): Handoff {
  return { change: "none", current: "none", base: "none", as_of: "none", done: [], reopened: [], open_questions: [], resolved: [], next: "", evidence: "" };
}

/** Parse a handoff file. A list item keeps its indented continuation lines. */
export function parseHandoff(text: string): Handoff {
  const h = empty();
  let list: string[] | null = null;
  for (const line of splitLines(text)) {
    if (list && line.startsWith("- ")) {
      list.push(line.slice(2));
      continue;
    }
    if (list && /^[ \t]/.test(line) && line.trim() && list.length) {
      list[list.length - 1] += "\n" + line;
      continue;
    }
    list = null;
    const m = /^([a-z_]+):(?: (.*))?$/.exec(line);
    if (!m) continue;
    const key = m[1]!;
    if ((LISTS as readonly string[]).includes(key)) list = h[key as (typeof LISTS)[number]];
    else if ((SCALARS as readonly string[]).includes(key) || key === "next" || key === "evidence") {
      (h as unknown as Record<string, string>)[key] = (m[2] ?? "").trim();
    }
  }
  return h;
}

export function renderHandoff(h: Handoff): string {
  const out = ["# Handoff"];
  for (const k of SCALARS) out.push(`${k}: ${h[k]}`);
  for (const k of LISTS) {
    out.push(`${k}:`);
    for (const item of h[k]) out.push(`- ${item}`);
  }
  out.push(`next: ${h.next}`, `evidence: ${h.evidence}`);
  return out.join("\n") + "\n";
}

export function readHandoff(root: string): Handoff | null {
  const p = join(root, HANDOFF_PATH);
  return existsSync(p) ? parseHandoff(readFileSync(p).toString("utf8")) : null;
}

function save(root: string, h: Handoff): void {
  mkdirSync(join(root, ".ctx"), { recursive: true });
  writeFileSync(join(root, HANDOFF_PATH), renderHandoff(h));
}

export function currentTask(root: string): string {
  try {
    const c = JSON.parse(readFileSync(join(root, CURRENT_PATH), "utf8")) as { task?: string };
    return c.task ?? "none";
  } catch {
    return "none";
  }
}

interface EvidenceRow {
  task: string;
  at: string;
  kind: string;
  reopens?: unknown;
}

function evidenceRows(root: string, active: string[]): EvidenceRow[] {
  // REQ-IDX-005 evidence files name the change by its key
  const nums = new Set(active.map(changeKey));
  const rows: EvidenceRow[] = [];
  for (const rel of listEvidence(root)) {
    try {
      const ev = JSON.parse(readFileSync(join(root, rel), "utf8")) as EvidenceRow;
      if (typeof ev.task === "string" && nums.has(ev.task.split("/")[0]!)) rows.push({ task: ev.task, at: String(ev.at), kind: String(ev.kind), reopens: ev.reopens });
    } catch {
      // a damaged evidence file is a check finding, not a handoff error
    }
  }
  return rows;
}

/**
 * REQ-HND-001 the reopen lines of the active tasks, oldest first (094/D8). The evidence holds the reopens of a task that
 * closed again. The local record holds those of a task that is still open. `after` keeps the window of `done`.
 */
function reopenedItems(root: string, active: string[], rows: EvidenceRow[], after: (at: string) => boolean): string[] {
  const all: (Reopen & { task: string })[] = [];
  const add = (task: string, list: unknown): void => {
    for (const r of Array.isArray(list) ? (list as Partial<Reopen>[]) : []) if (typeof r?.at === "string" && typeof r.reason === "string") all.push({ task, at: r.at, reason: r.reason });
  };
  for (const r of rows) add(r.task, r.reopens);
  for (const key of new Set(active.map(changeKey))) {
    const dir = join(root, ".ctx/local/reopen", key);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
      const task = `${key}/${name.slice(0, -".json".length)}`;
      const rec = readRecord(root, { id: task });
      if (rec) add(task, [...rec.reopens, { at: rec.at, reason: rec.reason }]);
    }
  }
  all.sort((a, b) => cmpStr(a.at, b.at) || cmpStr(a.task, b.task) || cmpStr(a.reason, b.reason));
  return [...new Set(all.filter((r) => after(r.at)).map((r) => `${r.task} ${r.reason.replace(/\s*\n\s*/g, " ").trim()} (at ${r.at})`))];
}

/** REQ-HND-001 the start of the window: true for a time after `base`. */
const since = (base: string): ((at: string) => boolean) => (at) => base === "none" || cmpStr(at, base) > 0;

/** An item that `renderQuestions` wrote: a question, or the line that counts the rest. */
const RENDERED = /^(?:Q\d+ |and \d+ more (?:in|under) )/;

/**
 * REQ-HND-002 move the questions of an old handoff.md into questions.json once (022/D8).
 * Returns the count, 0 when the file exists or the handoff has no question.
 */
function migrateQuestions(root: string, prev: Handoff | null): number {
  if (!prev || hasQuestions(root)) return 0;
  // REQ-HND-002 git ignores handoff.md, so it stays on disk after a switch. Only a newer spec-ctx writes `Q<n>` items (094/D7).
  const old = (items: string[]): string[] => items.filter((x) => !RENDERED.test(x));
  const open = old(prev.open_questions);
  const resolved = old(prev.resolved);
  if (!open.length && !resolved.length) return 0;
  const qs = fromHandoffItems(open, resolved);
  writeQuestions(root, qs);
  return qs.length;
}

/** REQ-HND-002 migrate before the first question, from any command (069/D4). Returns the count. */
export function ensureMigrated(root: string): number {
  return hasQuestions(root) ? 0 : migrateQuestions(root, readHandoff(root));
}

/** Generate the handoff. Two runs with no change in between write the same bytes. */
export function writeHandoff(root: string, entries: Entry[]): Handoff {
  const prev = readHandoff(root);
  const migrated = migrateQuestions(root, prev);
  const lists = renderQuestions(readQuestions(root));
  const active = activeChanges(entries);
  const next = nextTask(root, entries);
  const rows = evidenceRows(root, active);
  const asOf = rows.length ? rows.map((r) => r.at).sort(cmpStr).pop()! : "none";
  // the done window starts where the previous handoff ended, unless no new evidence came since
  let base = "none";
  if (prev) base = prev.as_of === asOf ? prev.base : prev.as_of;
  const after = since(base);
  const h: Handoff = {
    change: next ? next.change : active[0] ?? "none",
    current: currentTask(root),
    base,
    as_of: asOf,
    done: rows.filter((r) => after(r.at)).map((r) => r.task).sort(cmpStr),
    reopened: reopenedItems(root, active, rows, after),
    // REQ-HND-001 both lists come from the question files, never from the previous file (022/D7)
    open_questions: lists.open_questions,
    resolved: lists.resolved,
    next: next ? `${next.id}  ${next.text}` : "no open task",
    evidence: `${rows.length} task(s), ${rows.filter((r) => r.kind === "command").length} command, ${rows.filter((r) => r.kind === "manual").length} manual`,
  };
  save(root, h);
  if (migrated) h.migrated = migrated;
  return h;
}

/** The handoff with its two question lists rendered again from the question files. The other sections stay. */
function refresh(root: string, entries: Entry[]): Handoff {
  const h = readHandoff(root) ?? writeHandoff(root, entries);
  const lists = renderQuestions(readQuestions(root));
  h.open_questions = lists.open_questions;
  h.resolved = lists.resolved;
  save(root, h);
  return h;
}

/**
 * REQ-HND-002 write an open question and render the handoff again (022/D6).
 * REQ-LOOP-005 with a change, the question carries the active change folder, so next blocks the change (029/D1).
 * REQ-LEARN-009 an archive question names each lesson of the change (096/D10).
 */
export function ask(root: string, entries: Entry[], text: string, change?: string, plan = false, warn: Warn = () => {}): Handoff {
  let task = currentTask(root);
  let stage: QuestionStage | undefined;
  if (change !== undefined) {
    const folder = activeFolders(root).find((f) => matchesChange(f, change));
    if (folder === undefined) throw new UsageExit(`no active change ${change}`);
    task = folder;
    stage = stageOf(root, entries, folder, plan);
    if (stage === "archive" && text.trim()) text += learned(root, folder, warn);
  }
  const migrated = ensureMigrated(root);
  const q = addQuestion(root, task, text, stage);
  const h = refresh(root, entries);
  h.asked = q.n;
  if (migrated) h.migrated = migrated;
  return h;
}

/** REQ-LEARN-009 ` | learned: <lesson>` for each test and each proposal of the change, oldest first. Empty with none. */
function learned(root: string, folder: string, warn: Warn): string {
  return readLessons(root, warn)
    .filter((l) => l.change === folder)
    .map((l) => (l.kind === "test" ? ` | learned: test ${l.file} (${l.text})` : l.kind === "propose" ? ` | learned: propose ${l.key} "${l.text}"` : ""))
    .join("");
}

/** REQ-LOOP-007 plan with the flag, whatever the task state. Else archive when every task of the change is [x] and the gate passed after them, so an answer to an earlier question approves no archive. Else design. The text plays no part (041/D2). */
export function stageOf(root: string, entries: Entry[], folder: string, plan = false): QuestionStage {
  if (plan) return "plan";
  const tasks = entries.filter((e) => e.kind === "task" && e.change === folder && !e.file.includes("/archive/"));
  if (tasks.length > 0 && tasks.every((t) => t.status === "done") && gatePassed(root, folder)) return "archive";
  return "design";
}

/** REQ-HND-002 REQ-HND-005 resolve question `<n>` or `<n>-<key>` and render the handoff again (022/D6). */
export function resolve(root: string, entries: Entry[], name: string, answer: string, verdict?: Verdict | "both"): Handoff {
  ensureMigrated(root);
  resolveQuestion(root, name, answer, verdict);
  return refresh(root, entries);
}

/** REQ-HND-001 render the reopened list of the handoff again, after `task reopen`. A project with no handoff gets one. */
export function renderReopened(root: string, entries: Entry[]): void {
  const h = readHandoff(root);
  if (!h) {
    writeHandoff(root, entries);
    return;
  }
  const active = activeChanges(entries);
  h.reopened = reopenedItems(root, active, evidenceRows(root, active), since(h.base));
  save(root, h);
}
