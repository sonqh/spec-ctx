// REQ-LEARN-003 REQ-LEARN-004 REQ-LEARN-005 the records of the skills and the lessons, one file each (ADR-017, 096/D1).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UsageExit } from "../cli/errors.ts";
import { oneLine, readQuestions, type StoredQuestion } from "../handoff/questions.ts";
import { changeKey } from "../index/scan.ts";
import { listEvidence, readRecord, type Reopen } from "../tasks/evidence.ts";
import { sha256 } from "../util/hash.ts";
import { dumps } from "../util/json.ts";
import { cmpStr } from "../util/pystr.ts";
import { isoNow } from "../util/time.ts";

export const RAN_DIR = ".ctx/ran";
export const LESSONS_DIR = ".ctx/lessons";

/** REQ-LEARN-005 the most older experiences that one step shows. */
export const BEFORE_MAX = 40;

/** Takes one line for each file that no reader understands. The command prints it to stderr. */
export type Warn = (line: string) => void;

export type Moment = "plan" | "review";

/** REQ-LEARN-003 the record of one run of a skill. */
export interface Ran {
  at: string;
  /** the change folder. The folder of the file holds only the number, which a later change can take again. */
  change: string;
  moment: Moment;
  name: string;
  result: string;
}

/**
 * REQ-LEARN-004 REQ-LEARN-007 a note, one of the three answers, or the drop of a proposal.
 * `change` is the change folder, or null with no active change. `text` is what was wrong, why not, the fault, or the fix.
 */
export type Lesson = { at: string; change: string | null; text: string } & (
  | { kind: "note" }
  /** `notes` are the keys of the notes that the learn step showed (096/D7) */
  | { kind: "none"; notes: string[] }
  | { kind: "test"; notes: string[]; file: string; run: string }
  | { kind: "propose"; notes: string[] }
  | { kind: "drop"; proposal: string }
);

/** A record as read. `key` and `path` say where it is. Neither goes into a file. */
export type Stored<T> = T & { key: string; path: string };

type NoTime<T> = T extends unknown ? Omit<T, "at"> : never;

/** Write one new file and never replace one. The key is the first 6 hex digits of the sha256 of the parts (096/D1). */
function writeNew<T>(root: string, dir: string, prefix: string, parts: (string | null)[], value: T): Stored<T> {
  mkdirSync(join(root, dir), { recursive: true });
  for (let salt = 0; ; salt++) {
    // two equal calls in one millisecond get two keys
    const key = sha256([...parts.map((p) => p ?? ""), ...(salt ? [String(salt)] : [])].join("\n")).slice(0, 6);
    const path = `${dir}/${prefix}${key}.json`;
    try {
      writeFileSync(join(root, path), dumps(value) + "\n", { flag: "wx" });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw e;
    }
    return { ...value, key, path };
  }
}

function needText(text: string, what: string): string {
  const t = oneLine(text);
  if (!t) throw new UsageExit(`${what} must not be empty`);
  return t;
}

/** REQ-LEARN-003 write the record of a skill for one change. An empty result exits 2. */
export function writeRan(root: string, change: string, r: Omit<Ran, "at" | "change">): Stored<Ran> {
  const v: Ran = { at: isoNow(), change, moment: r.moment, name: r.name, result: needText(r.result, "the result") };
  return writeNew(root, `${RAN_DIR}/${changeKey(change)}`, `${v.moment}-`, [v.at, change, `${v.moment} ${v.name}`, v.result], v);
}

/** REQ-LEARN-004 REQ-LEARN-007 write a lesson of any kind. An empty text exits 2. */
export function writeLesson(root: string, l: NoTime<Lesson>): Stored<Lesson> {
  const v = { ...l, at: isoNow(), text: needText(l.text, "the text") } as Lesson;
  return writeNew(root, LESSONS_DIR, "", [v.at, v.change, v.kind, v.text], v);
}

/** The JSON files of a folder in the order of their names, each with its content. A damaged one gives one line. */
function readDir<T>(root: string, dir: string, name: RegExp, valid: (v: Record<string, unknown>) => boolean, what: string, warn: Warn): Stored<T>[] {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  const out: Stored<T>[] = [];
  for (const n of readdirSync(abs).filter((x) => x.endsWith(".json")).sort(cmpStr)) {
    const path = `${dir}/${n}`;
    const key = name.exec(n)?.[1];
    const v = readObject(root, path);
    if (key === undefined || !v || !valid(v)) warn(`${path} does not hold ${what}`);
    else out.push({ ...(v as T), key, path });
  }
  return out;
}

function readObject(root: string, path: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(readFileSync(join(root, path), "utf8"));
    return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isKeys = (v: unknown): boolean => Array.isArray(v) && v.every((x) => typeof x === "string");

const isRan = (v: Record<string, unknown>): boolean => isText(v.at) && isText(v.change) && (v.moment === "plan" || v.moment === "review") && isText(v.name) && isText(v.result);

function isLesson(v: Record<string, unknown>): boolean {
  if (!isText(v.at) || !isText(v.text) || !(v.change === null || isText(v.change))) return false;
  switch (v.kind) {
    case "note":
      return true;
    case "none":
    case "propose":
      return isKeys(v.notes);
    case "test":
      return isKeys(v.notes) && isText(v.file) && isText(v.run);
    case "drop":
      return isText(v.proposal);
    default:
      return false;
  }
}

const byAt = (a: Stored<{ at: string }>, b: Stored<{ at: string }>): number => cmpStr(a.at, b.at) || cmpStr(a.key, b.key);

/** REQ-LEARN-003 the records of the skills of one change, oldest first. */
export function readRan(root: string, change: string, warn: Warn): Stored<Ran>[] {
  return readDir<Ran>(root, `${RAN_DIR}/${changeKey(change)}`, /^(?:plan|review)-([0-9a-f]{6})\.json$/, isRan, "the record of a skill", warn).filter((r) => r.change === change).sort(byAt);
}

/** REQ-LEARN-005 each lesson of each change, oldest first. */
export function readLessons(root: string, warn: Warn): Stored<Lesson>[] {
  return readDir<Lesson>(root, LESSONS_DIR, /^([0-9a-f]{6})\.json$/, isLesson, "a lesson", warn).sort(byAt);
}

/** REQ-LEARN-005 one line of the learn step. `ref` is the task, else the change, else `none`. */
export interface Experience {
  at: string;
  kind: "reopen" | "cap" | "rejected" | "note" | "test" | "propose";
  ref: string;
  text: string;
  /** the key of a note, a test, or a proposal */
  key?: string;
}

/** REQ-LEARN-005 `stale-evidence 001/1.1`, `stale evidence: README.md`, and the same after a quote (096/D6). */
const STALE = /^[\s"'`]*stale[\s_-]*evidence\b/i;

/** The question of the attempt cap. A `handoff ask` that `next` printed at the cap stores no stage. */
const isCap = (q: StoredQuestion): boolean => q.stage === "cap" || (q.stage === undefined && /^task \S+ failed Verify \d+ times\. /.test(q.text));

const keyOf = (task: string): string => task.split("/")[0]!;

/** The reopens in the evidence of the closed tasks and in the local records of the open ones. */
function reopens(root: string, take: (key: string) => boolean, warn: Warn): Experience[] {
  const out: Experience[] = [];
  const add = (ref: string, list: unknown): void => {
    for (const r of Array.isArray(list) ? (list as Partial<Reopen>[]) : []) {
      if (typeof r?.at === "string" && typeof r.reason === "string" && !STALE.test(r.reason)) out.push({ at: r.at, kind: "reopen", ref, text: oneLine(r.reason) });
    }
  };
  for (const path of listEvidence(root)) {
    // `.ctx/evidence/<change key>/<task>.json`
    if (!take(path.split("/")[2]!)) continue;
    const ev = readObject(root, path);
    if (!ev || typeof ev.task !== "string") warn(`${path} does not hold evidence`);
    else add(ev.task, ev.reopens);
  }
  const local = ".ctx/local/reopen";
  const dirs = existsSync(join(root, local)) ? readdirSync(join(root, local), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
  for (const key of dirs.filter(take).sort(cmpStr)) {
    for (const n of readdirSync(join(root, local, key)).filter((x) => x.endsWith(".json")).sort(cmpStr)) {
      const id = `${key}/${n.slice(0, -".json".length)}`;
      const rec = readRecord(root, { id });
      if (!rec) warn(`${local}/${key}/${n} does not hold the record of a reopen`);
      else add(id, [...rec.reopens, { at: rec.at, reason: rec.reason }]);
    }
  }
  return out;
}

/** The attempt caps, and the plan and archive questions that a human rejected. The answer is the reason. */
function fromQuestions(qs: StoredQuestion[], cap: (task: string) => boolean, rejected: (folder: string) => boolean): Experience[] {
  const out: Experience[] = [];
  for (const q of qs) {
    if (isCap(q)) {
      if (cap(q.task)) out.push({ at: q.asked_at, kind: "cap", ref: q.task, text: q.text });
    } else if ((q.stage === "plan" || q.stage === "archive") && q.verdict === "rejected" && rejected(q.task)) {
      out.push({ at: q.resolved_at ?? q.asked_at, kind: "rejected", ref: q.task, text: `${q.stage} rejected: ${q.answer ?? ""}` });
    }
  }
  return out;
}

const fromLesson = (l: Stored<Lesson>, kind: "note" | "test" | "propose"): Experience => ({
  at: l.at,
  kind,
  ref: l.change ?? "none",
  text: l.kind === "test" ? `${l.file} (${l.text})` : l.text,
  key: l.key,
});

/** Newest first. A time that is no date, as an old question can have, is the oldest. One reopen in two files counts once. */
function newestFirst(list: Experience[]): Experience[] {
  const at = (x: Experience): string => (/^\d/.test(x.at) ? x.at : "");
  const id = (x: Experience): string => [x.at, x.kind, x.ref, x.text, x.key ?? ""].join("\n");
  const one = [...new Map(list.map((x) => [id(x), x])).values()];
  return one.sort((a, b) => cmpStr(at(b), at(a)) || cmpStr(id(a), id(b)));
}

/** 096/D7 a note belongs to the change whose answer lists it. A note that no answer lists belongs to each change. */
function noteIsNow(lessons: Stored<Lesson>[], change: string | null): (key: string) => boolean {
  const by = new Map<string, Set<string | null>>();
  for (const l of lessons) if ("notes" in l) for (const k of l.notes) by.set(k, (by.get(k) ?? new Set()).add(l.change));
  return (key) => !by.has(key) || (change !== null && by.get(key)!.has(change));
}

/**
 * REQ-LEARN-005 the experiences of one change folder, newest first. It reads the evidence of this change only, so `next`
 * can call it. `change` is null with no active change. Then only the notes that no answer lists are left.
 */
export function experiencesNow(root: string, change: string | null, warn: Warn, qs = readQuestions(root), lessons = readLessons(root, warn)): Experience[] {
  const key = change === null ? null : changeKey(change);
  const isNow = noteIsNow(lessons, change);
  return newestFirst([
    ...(key === null ? [] : reopens(root, (k) => k === key, warn)),
    ...fromQuestions(qs, (task) => keyOf(task) === key, (folder) => folder === change),
    ...lessons.filter((l) => l.kind === "note" && isNow(l.key)).map((l) => fromLesson(l, "note")),
  ]);
}

/** REQ-LEARN-005 the 40 newest experiences of the other changes, and each `test` and `propose` answer, newest first. */
export function experiencesBefore(root: string, change: string | null, warn: Warn, qs = readQuestions(root), lessons = readLessons(root, warn)): Experience[] {
  const key = change === null ? null : changeKey(change);
  const isNow = noteIsNow(lessons, change);
  const old = newestFirst([
    ...reopens(root, (k) => k !== key, warn),
    ...fromQuestions(qs, (task) => keyOf(task) !== key, (folder) => folder !== change),
    ...lessons.filter((l) => l.kind === "note" && !isNow(l.key)).map((l) => fromLesson(l, "note")),
  ]).slice(0, BEFORE_MAX);
  const answers = lessons.flatMap((l) => (l.kind === "test" || l.kind === "propose" ? [fromLesson(l, l.kind)] : []));
  return newestFirst([...old, ...answers]);
}

/** REQ-LEARN-005 the two lists of `specctx learn`. */
export function experiences(root: string, change: string | null, warn: Warn): { now: Experience[]; before: Experience[] } {
  const qs = readQuestions(root);
  const lessons = readLessons(root, warn);
  return { now: experiencesNow(root, change, warn, qs, lessons), before: experiencesBefore(root, change, warn, qs, lessons) };
}
