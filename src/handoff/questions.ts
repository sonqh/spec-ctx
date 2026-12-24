// REQ-HND-002 REQ-HND-006 the questions: one file each under .ctx/questions/, and the old .ctx/questions.json (094/D5, 094/D7).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UsageExit } from "../cli/errors.ts";
import { sha256 } from "../util/hash.ts";
import { cmpStr } from "../util/pystr.ts";
import { isoNow } from "../util/time.ts";

export const QUESTIONS_PATH = ".ctx/questions.json";
export const QUESTIONS_DIR = ".ctx/questions";

export interface Question {
  n: number;
  asked_at: string;
  task: string;
  text: string;
  status: "open" | "resolved";
  answer?: string;
  resolved_at?: string;
  /** REQ-LOOP-007 the stage when handoff ask --change ran: plan with --plan, design without it, archive with every task done (041/D2). */
  stage?: QuestionStage;
  /** REQ-LOOP-028 the digest of the old and new command and cwd that a drift question shows. An approval covers only that change. */
  drift_key?: string;
  /** REQ-HND-004 the verdict of a human on a plan, archive, or drift question. Other stages store none (048/D3). */
  verdict?: Verdict;
}

/** REQ-HND-004 handoff resolve --approve or --reject. */
export type Verdict = "approved" | "rejected";

/** REQ-LOOP-014 cap marks the question that task done writes at the attempt cap (044/D3). */
export type QuestionStage = "plan" | "archive" | "design" | "cap" | "reverify" | "drift";

/** A question as read. `key` and `file` say where it is. Neither goes into a file. */
export interface StoredQuestion extends Question {
  key: string;
  file: string;
}

/** REQ-HND-002 the first 6 hex digits of the sha256 of the time, the task, and the text (094/D5). */
export function questionKey(q: Pick<Question, "asked_at" | "task" | "text">): string {
  return sha256(`${q.asked_at}\n${q.task}\n${q.text}`).slice(0, 6);
}

/** REQ-HND-005 the name that a printed command uses: `n`, or `<n>-<key>` when two open questions have that n (094/D6). */
export function printName(q: StoredQuestion, all: StoredQuestion[]): string {
  return all.some((x) => x.status === "open" && x.n === q.n && x.key !== q.key) ? fullName(q) : String(q.n);
}

/**
 * REQ-LOOP-015 the newest question, or undefined: the latest asked_at, then the highest n, then a rejection (094/D10).
 * The order of the files plays no part. A time that is no date, as a migration can leave it, is the oldest.
 */
export function newestQuestion(qs: StoredQuestion[]): StoredQuestion | undefined {
  const at = (q: StoredQuestion): string => (/^\d/.test(q.asked_at) ? q.asked_at : "");
  const rank = (q: StoredQuestion): number => (q.verdict === "rejected" ? 2 : q.verdict === "approved" ? 0 : 1);
  return qs.slice().sort((a, b) => cmpStr(at(a), at(b)) || a.n - b.n || rank(a) - rank(b) || cmpStr(a.key, b.key)).at(-1);
}

/** REQ-HND-005 `<n>-<key>`. Engine code resolves by this name, so it changes only the question it means. */
export function fullName(q: StoredQuestion): string {
  return `${q.n}-${q.key}`;
}

function isQuestion(v: unknown): v is Question {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const q = v as Record<string, unknown>;
  return Number.isInteger(q.n) && [q.asked_at, q.task, q.text].every((x) => typeof x === "string") && (q.status === "open" || q.status === "resolved");
}

/** REQ-HND-006 a damaged file exits 2 and names the file. A skipped file could hide an open question or a rejection. */
function readJsonFile(root: string, rel: string): unknown {
  try {
    return JSON.parse(readFileSync(join(root, rel), "utf8"));
  } catch {
    throw new UsageExit(`${rel} is not valid JSON`);
  }
}

/** The entries of the old file, in file order. An absent file is an empty list. */
function readOld(root: string): Question[] {
  if (!existsSync(join(root, QUESTIONS_PATH))) return [];
  const raw = readJsonFile(root, QUESTIONS_PATH);
  if (!Array.isArray(raw)) throw new UsageExit(`${QUESTIONS_PATH} must hold a JSON list`);
  if (!raw.every(isQuestion)) throw new UsageExit(`${QUESTIONS_PATH} holds an entry that is not a question`);
  return raw as Question[];
}

function questionFiles(root: string): string[] {
  const dir = join(root, QUESTIONS_DIR);
  return existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith(".json")).sort(cmpStr) : [];
}

/** REQ-HND-006 both forms together, sorted by n, then by the time, then by the key. */
export function readQuestions(root: string): StoredQuestion[] {
  const out: StoredQuestion[] = readOld(root).map((q) => ({ ...q, key: questionKey(q), file: QUESTIONS_PATH }));
  for (const name of questionFiles(root)) {
    const file = `${QUESTIONS_DIR}/${name}`;
    const q = readJsonFile(root, file);
    if (!isQuestion(q)) throw new UsageExit(`${file} does not hold a question`);
    out.push({ ...q, key: /^\d+-([0-9a-f]{6})\.json$/.exec(name)?.[1] ?? questionKey(q), file });
  }
  return out.sort((a, b) => a.n - b.n || cmpStr(a.asked_at, b.asked_at) || cmpStr(a.key, b.key));
}

export function hasQuestions(root: string): boolean {
  return existsSync(join(root, QUESTIONS_PATH)) || questionFiles(root).length > 0;
}

function writeJson(root: string, rel: string, value: unknown): void {
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), JSON.stringify(value, null, 2) + "\n");
}

/** REQ-HND-002 write the old file. Only the migration of an old handoff.md calls this (094/D7). */
export function writeQuestions(root: string, qs: Question[]): void {
  writeJson(root, QUESTIONS_PATH, qs.slice().sort((a, b) => a.n - b.n));
}

/** One line of text. A question or an answer never spans lines in the file. */
export function oneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, " ").trim();
}

/** REQ-HND-002 write an open question to a new file, with the next n. Returns the new question. */
export function addQuestion(root: string, task: string, text: string, stage?: QuestionStage, drift_key?: string): StoredQuestion {
  const q = oneLine(text);
  if (!q) throw new UsageExit("handoff ask needs a question");
  const n = readQuestions(root).reduce((m, x) => Math.max(m, x.n), 0) + 1;
  const item: Question = { n, asked_at: isoNow(), task, text: q, status: "open" };
  if (stage !== undefined) item.stage = stage;
  if (drift_key !== undefined) item.drift_key = drift_key;
  const key = questionKey(item);
  const file = `${QUESTIONS_DIR}/${n}-${key}.json`;
  writeJson(root, file, item);
  return { ...item, key, file };
}

/** REQ-HND-002 REQ-HND-005 REQ-HND-006 resolve the open question `<n>` or `<n>-<key>` in the file that holds it. Exit 2 when none or two are open. */
export function resolveQuestion(root: string, name: string, answer: string, verdict?: Verdict | "both"): StoredQuestion {
  const qs = readQuestions(root);
  const m = /^(\d+)(?:-([0-9a-f]{6}))?$/.exec(name);
  const hits = m ? qs.filter((x) => x.status === "open" && x.n === Number(m[1]) && (m[2] === undefined || x.key === m[2])) : [];
  const found = hits[0];
  if (!found) {
    const open = qs.filter((x) => x.status === "open").length;
    throw new UsageExit(`no open question ${name}. There are ${open} open question(s)`);
  }
  if (new Set(hits.map((x) => x.key)).size > 1) {
    const names = hits.map((x) => `${fullName(x)} (task ${x.task})`).join(" or ");
    throw new UsageExit(`${hits.length} open questions have the number ${found.n}. Use ${names}`);
  }
  const a = oneLine(answer);
  if (!a) throw new UsageExit("handoff resolve needs an answer");
  // REQ-HND-004 a plan, archive, or drift question needs one verdict. Other stages take none (048/D3, 089/D13).
  const needs = found.stage === "plan" || found.stage === "archive" || found.stage === "drift";
  if (needs && (verdict === undefined || verdict === "both")) throw new UsageExit("handoff resolve needs --approve or --reject for a plan, archive, or drift question");
  if (!needs && verdict !== undefined) throw new UsageExit("--approve and --reject apply to plan, archive, and drift questions");
  const patch: Partial<Question> = { ...(needs ? { verdict: verdict as Verdict } : {}), status: "resolved", answer: a, resolved_at: isoNow() };
  if (found.file === QUESTIONS_PATH) {
    const list = readOld(root);
    const item = list.find((x) => x.n === found.n && x.status === "open" && questionKey(x) === found.key)!;
    Object.assign(item, patch);
    writeJson(root, QUESTIONS_PATH, list);
  } else {
    writeJson(root, found.file, { ...(readJsonFile(root, found.file) as Question), ...patch });
  }
  return { ...found, ...patch };
}

const ITEM = /^(.*) \(task (\S+), (\d{4}-\d{2}-\d{2})\)(?: answer: (.*))?$/s;

/**
 * REQ-HND-002 the questions of an old handoff.md as objects (022/D8). Resolved items come first, then open ones,
 * with n from 1 in that order. An item that does not match the old pattern keeps its whole text and task none.
 */
export function fromHandoffItems(open: string[], resolved: string[]): Question[] {
  const out: Question[] = [];
  const push = (item: string, status: Question["status"]): void => {
    const m = ITEM.exec(item);
    const q: Question = m
      ? { n: out.length + 1, asked_at: m[3]!, task: m[2]!, text: oneLine(m[1]!), status }
      : { n: out.length + 1, asked_at: "none", task: "none", text: oneLine(item), status };
    if (status === "resolved") q.answer = m?.[4] !== undefined ? oneLine(m[4]) : "";
    out.push(q);
  };
  for (const item of resolved) push(item, "resolved");
  for (const item of open) push(item, "open");
  return out;
}

/** The last 10 resolved entries render. The rest stay in the file. */
export const RESOLVED_SHOWN = 10;

/** REQ-HND-001 the two lists of handoff.md as rendered item text (022/D7). */
export function renderQuestions(qs: Question[]): { open_questions: string[]; resolved: string[] } {
  const date = (q: Question): string => q.asked_at.slice(0, 10);
  const head = (q: Question): string => `Q${q.n} ${q.text} (task ${q.task}, ${date(q)})`;
  const open = qs.filter((q) => q.status === "open").map(head);
  const done = qs.filter((q) => q.status === "resolved");
  const shown = done.slice(-RESOLVED_SHOWN).map((q) => `${head(q)} answer: ${q.answer ?? ""}`);
  const more = done.length - Math.min(done.length, RESOLVED_SHOWN);
  if (more > 0) shown.push(`and ${more} more under .ctx/`);
  return { open_questions: open, resolved: shown };
}
