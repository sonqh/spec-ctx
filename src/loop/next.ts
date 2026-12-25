// REQ-LOOP-001 specctx next: the next action from the files on disk, with a closed enum (024/D1, 024/D2, ADR-006 item 2).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { applyBaseline } from "../baseline/baseline.ts";
import { check, type Finding } from "../check/check.ts";
import { deltaPurposeFindings } from "../check/purpose.ts";
import { hintOf } from "../check/hints.ts";
import { coversByFile, oracleFinding, oracleFindings } from "../check/oracle.ts";
import { staleOf } from "../check/evidence.ts";
import type { Config } from "../config.ts";
import { newestQuestion, type StoredQuestion } from "../handoff/questions.ts";
import { changeKey, matchesChange } from "../index/scan.ts";
import { type Moment, readRan } from "./ran.ts";
import type { Entry, Index } from "../index/types.ts";
import { newestVerifiedAt } from "../tasks/evidence.ts";
import { integrityOf } from "../check/integrity.ts";
import { currentWork, evidenceRel, hasEvidence, pickTask, tasksOf } from "../tasks/tasks.ts";
import { cmpStr, cmpTuple } from "../util/pystr.ts";
import { capQuestion, failLine, failsInWindow, reverifyFailsInWindow } from "./fails.ts";
import { parsePlan } from "../lanes/plan.ts";
import { cloneQuestions, inPlace, type CloneQuestion } from "../lanes/questions.ts";
import { scorePlan, scoreText } from "../lanes/score.ts";
import { mergeFirst, readLanes, type MergeFirst } from "../lanes/state.ts";
import { runCommand } from "../runcmd.ts";
import { parseVerify } from "../verify/parse.ts";
import { planningState, stepText } from "../planning/state.ts";

/** The closed action list. A skill stops on any value outside it. */
export const ACTIONS = ["plan", "cite", "start", "work", "fix", "repair", "gate", "archive", "ask", "stop", "skill"] as const;
export type Action = (typeof ACTIONS)[number];

/** The keys of the object, sorted. Every state prints all of them. */
export const KEYS = ["action", "attempt", "change", "command", "human", "max_attempts", "reason", "state", "task", "tasks"] as const;

export interface Decision {
  action: Action;
  attempt: number;
  change: string | null;
  command: string | null;
  human: boolean;
  max_attempts: number;
  reason: string | null;
  state: string;
  task: string | null;
  /** REQ-LOOP-001 every task the action names. `task` is the first one (033/D1). */
  tasks: string[];
}

/** The rules of check whose finding means a task or a header lacks its citation (024/D2 step 4). */
// REQ-LOOP-004 a weak Verify command is a citation gap too (028/D7)
const CITE_RULES = new Set(["missing-id", "task-without-req", "task-without-verify", "unknown-task-req", "weak-verify"]);
const TASK_RULES = new Set(["task-without-req", "task-without-verify", "unknown-task-req", "weak-verify"]);

/** The active change folders under openspec/changes/, sorted. The file system decides, so a change with no tasks.md counts. */
export function activeFolders(root: string): string[] {
  const dir = join(root, "openspec", "changes");
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    if (n === "archive" || n.startsWith(".")) continue;
    try {
      if (statSync(join(dir, n)).isDirectory()) out.push(n);
    } catch {
      // a vanished entry is not a change
    }
  }
  return out.sort(cmpStr);
}

/** REQ-LOOP-011 the last line of the gate log that is not a rerun line, or null. A line with steps exactly ["rerun"] never counts (041/D1). Only `ok` with `strict: true` passes (042/D2). */
function lastGate(root: string): { at: string; ok: boolean } | null {
  const p = join(root, ".ctx/gate-log.jsonl");
  if (!existsSync(p)) return null;
  const lines = readFileSync(p, "utf8").split("\n").filter((l) => l.trim());
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const o = JSON.parse(lines[i]!) as { at?: unknown; ok?: unknown; steps?: unknown; strict?: unknown };
      const rerun = Array.isArray(o.steps) && o.steps.length === 1 && o.steps[0] === "rerun";
      if (rerun) continue;
      return { at: typeof o.at === "string" ? o.at : "", ok: o.ok === true && o.strict === true };
    } catch {
      return null;
    }
  }
  return null;
}

/** REQ-LOOP-008 the `kind` of the evidence of a task. Manual evidence has no command to run again (089/D8). */
function readKind(root: string, t: { id: string }): unknown {
  try {
    return (JSON.parse(readFileSync(join(root, evidenceRel(t)), "utf8")) as { kind?: unknown }).kind;
  } catch {
    return undefined;
  }
}

/** REQ-LOOP-028 the time of the evidence of one task: `verified_at`, or `at`. Empty when it cannot be read. */
function taskEvidenceAt(root: string, t: { id: string }): string {
  try {
    const ev = JSON.parse(readFileSync(join(root, evidenceRel(t)), "utf8")) as { at?: unknown; verified_at?: unknown };
    const v = typeof ev.verified_at === "string" ? ev.verified_at : ev.at;
    return typeof v === "string" ? v : "";
  } catch {
    return "";
  }
}

function readCurrent(root: string): { task?: string } | null {
  try {
    return JSON.parse(readFileSync(join(root, ".ctx/current.json"), "utf8")) as { task?: string };
  } catch {
    return null;
  }
}

/** REQ-LOOP-021 REQ-TASK-014 the repair of one `verify-misses-req` finding: the task opens again. */
function oracleRepair(cfg: Config, miss: Finding): Partial<Decision> {
  return {
    action: "repair",
    command: runCommand(cfg.cli.run, `task reopen ${miss.id} "verify-misses-req: ${miss.detail}"`),
    reason: `verify-misses-req ${miss.id} cites ${miss.detail}, and no test file in its Verify covers it. ${hintOf("verify-misses-req", cfg.cli.run)}`,
    state: "oracle_missing",
    task: miss.id,
  };
}

/** REQ-LEARN-002 the command that closes the skill step. `ran` compares it with the command of `next` (096/D2). */
export function ranCommand(cfg: Config, folder: string, name: string): string {
  return runCommand(cfg.cli.run, `ran ${name} "<result>" --change ${folder}`);
}

/** REQ-LEARN-002 an older skill file does not know the action. It stops and prints the reason, so the reason holds the way out (096/D3). */
function refreshText(cfg: Config): string {
  return `Unknown action? Run ${runCommand(cfg.cli.run, "init --skills --force")}, then ${runCommand(cfg.cli.run, "next")}.`;
}

/** The newest rejection of the plan or the archive of one change, by the time of the answer. */
function newestRejection(qs: StoredQuestion[], folder: string, stage: "plan" | "archive"): StoredQuestion | undefined {
  return qs
    .filter((q) => q.stage === stage && q.task === folder && q.verdict === "rejected")
    .sort((a, b) => cmpStr(a.resolved_at ?? "", b.resolved_at ?? ""))
    .at(-1);
}

/** `<stage> rejected in question <n>: <answer>. <what to repair first> `, or an empty text with no rejection (096/D5). */
function rejectionText(q: StoredQuestion | undefined, first: string): string {
  return q ? `${q.stage} rejected in question ${q.n}: ${(q.answer ?? "").replace(/\.$/, "")}. ${first} ` : "";
}

/**
 * REQ-LEARN-002 the first skill of the moment with no record. A record counts when it is newer than the newest rejection
 * of the stage, and an equal time counts as before. Null when each skill has its record.
 */
function skillStep(root: string, cfg: Config, qs: StoredQuestion[], folder: string, moment: Moment): Partial<Decision> | null {
  if (!cfg.skills[moment].length) return null;
  const rejected = newestRejection(qs, folder, moment === "plan" ? "plan" : "archive");
  const damaged: string[] = [];
  const ran = new Set(
    readRan(root, folder, (line) => damaged.push(`${line}. `))
      .filter((r) => r.moment === moment && cmpStr(r.at, rejected?.resolved_at ?? "") > 0)
      .map((r) => r.name),
  );
  const name = cfg.skills[moment].find((n) => !ran.has(n));
  if (name === undefined) return null;
  const first = rejectionText(rejected, moment === "plan" ? "Change the plan first." : "Repair the work first.");
  const what = moment === "plan" ? "plan" : "work";
  return {
    action: "skill",
    command: ranCommand(cfg, folder, name),
    reason: `${first}Run the skill ${name} on the ${what} of ${folder} and fix what it finds. Then run the command with the result. ${damaged.join("")}${refreshText(cfg)}`,
    state: `skill_${moment}`,
  };
}

/** REQ-LOOP-026 the newest time of the evidence and the records of the skills of a change. */
function newestOf(root: string, folder: string): string {
  const times = readRan(root, folder, () => {}).map((r) => r.at);
  return [newestVerifiedAt(root, changeKey(folder)), ...times].sort(cmpStr).at(-1)!;
}

/** REQ-LOOP-009 REQ-LOOP-015 a change may start when its newest plan question approved it, or when a task of it started and none rejected it. */
export function approved(root: string, data: Index, folder: string, qs: StoredQuestion[]): boolean {
  const newest = newestQuestion(qs.filter((q) => q.stage === "plan" && q.task === folder && q.status === "resolved"));
  if (newest?.verdict === "rejected") return false;
  if (newest?.verdict === "approved") return true;
  const cur = readCurrent(root)?.task?.split("/")[0];
  return cur === changeKey(folder) || tasksOf(data.entries).some((t) => t.change === folder && t.status === "done" && !t.file.includes("/archive/"));
}

/** REQ-LOOP-034 the change of the current task, then the others by name (095/D10). */
export function changeOrder(root: string, folders: string[] = activeFolders(root)): string[] {
  const key = readCurrent(root)?.task?.split("/")[0];
  return folders.sort((a, b) => Number(changeKey(b) === key) - Number(changeKey(a) === key) || cmpStr(a, b));
}

/** REQ-LOOP-034 the worktrees that have a change which is not here, so no agent plans it again. Null with none. */
function elsewhere(root: string, cfg: Config, qs: CloneQuestion[], want?: string): string | null {
  const at = new Map<string, string>();
  try {
    for (const [change, place] of readLanes(root, cfg, () => {}, qs).foreign) {
      if (place.startsWith("worktree ") && (want === undefined || matchesChange(change, want))) at.set(change, place);
    }
  } catch {
    // with no facts, the plain reason stays
  }
  if (!at.size) return null;
  return `${want === undefined ? "no active change" : `no change ${want}`} here. ${[...at].map(([c, w]) => `${w} has ${c}.`).join(" ")} To build it here, commit it there and merge that branch here.`;
}

/** REQ-LOOP-041 true when plain `next` must stay with the open question of this change, although other work is free. */
function staysWith(root: string, data: Index, qs: CloneQuestion[], folder: string | null): boolean {
  // an edit for another change makes the evidence stale, and that voids the approval of the archive
  if (qs.some((q) => q.status === "open" && q.stage === "archive" && q.task === folder)) return true;
  return currentWork(root, data.entries)?.changed() ?? false;
}

/** REQ-LOOP-041 the reason, then one sentence for each open question of a change here. */
function withQuestions(root: string, qs: CloneQuestion[], d: Decision): Decision {
  const folders = activeFolders(root);
  const open = qs.filter((q) => q.status === "open" && folders.some((f) => q.task === f || q.task.split("/")[0] === changeKey(f)));
  if (!open.length) return d;
  const lines = open.map((q) => `Question ${q.name} on ${q.task} is open${inPlace(q)}: ${q.text}`);
  return { ...d, reason: [...(d.reason ? [d.reason] : []), ...lines].join(" ") };
}

/** REQ-LOOP-041 the answers for this change that no file here has yet. Without the text, the agent goes on and guesses. */
const answersThere = (qs: CloneQuestion[], folder: string): string[] =>
  qs.filter((q) => q.status === "resolved" && q.place !== null && (q.task === folder || q.task.split("/")[0] === changeKey(folder)))
    .map((q) => `Question ${q.name} on ${q.task} has an answer${inPlace(q)}: ${(q.answer ?? "").replace(/\.$/, "")}.`);

/** REQ-LOOP-041 where to answer a question of another worktree. Its file is not here, so `handoff resolve` cannot take it here. */
const answerThere = (q: CloneQuestion): string =>
  `Question ${q.name} is open${inPlace(q)}: ${q.text} Answer it there and merge that work here. When nobody works there any more, git worktree remove ends this stop.`;

/** REQ-LOOP-001 the next action. It reads the files and git, and it writes nothing. The reason names each place that it cannot read. */
export function decideNext(root: string, cfg: Config, data: Index, want?: string): Decision {
  const unread: string[] = [];
  const warn = (line: string): void => {
    if (!unread.includes(line)) unread.push(line);
  };
  // REQ-LOOP-041 one list for all steps. A step that reads only the files here misses the question of another worktree.
  const qs = cloneQuestions(root, warn);
  const d = decide(root, cfg, data, qs, warn, want);
  const lines = [...(d.change === null ? [] : answersThere(qs, d.change)), ...unread];
  return lines.length ? { ...d, reason: [...(d.reason ? [d.reason] : []), ...lines].join(" ") } : d;
}

/**
 * REQ-LOOP-034 the decision of 024/D2 for one change.
 * Plain `next` leaves a change with no free lane or with an open question for the next one with an approved plan
 * (095/D10, REQ-LOOP-041). With no other work, the first question comes before the reason of the busy lanes.
 */
function decide(root: string, cfg: Config, data: Index, qs: CloneQuestion[], warn: (line: string) => void, want?: string): Decision {
  const first = decideChange(root, cfg, data, qs, warn, want);
  const leaves = want === undefined && (first.state === "lanes_busy" || first.state === "question_open") && !staysWith(root, data, qs, first.change);
  if (!leaves) return first.action === "start" ? withQuestions(root, qs, first) : first;
  let question = first.state === "question_open" ? first : null;
  const waiting: string[] = [];
  for (const folder of changeOrder(root).filter((f) => f !== first.change)) {
    if (!approved(root, data, folder, qs)) {
      const asks = qs.some((q) => q.status === "open" && q.task === folder);
      if (asks) question ??= decideChange(root, cfg, data, qs, warn, folder);
      else waiting.push(`${changeKey(folder)} waits for its plan approval.`);
      continue;
    }
    const d = decideChange(root, cfg, data, qs, warn, folder);
    if (d.state === "question_open" && !staysWith(root, data, qs, folder)) question ??= d;
    else if (d.state !== "lanes_busy") return d.state === "question_open" ? d : withQuestions(root, qs, d);
  }
  const last = question ?? first;
  return waiting.length ? { ...last, reason: `${last.reason} ${waiting.join(" ")}` } : last;
}

/** REQ-LOOP-036 the merge for each agent that waits, and the way out with no merge. */
function mergeReason(cfg: Config, m: MergeFirst): string {
  const word = (s: string): string => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
  return [
    ...(m.uncommitted ? ["Commit the work here first."] : []),
    `Lanes ${m.lanes.map((l) => l.id).join(", ")} can start, and another agent waits for them.`,
    ...m.waiters.map((w) => `${w.label} waits since ${w.since}. ${w.uncommitted ? "Commit the work there first. Then run" : "Run"} git -C ${word(w.dir)} merge ${word(m.merge)}. Then run the agent there again.`),
    `Then run ${runCommand(cfg.cli.run, "next")} here again. It goes on, also with no merge.`,
    "When nobody works in a worktree any more, the merge or git worktree remove ends this stop.",
  ].join(" ");
}

/** REQ-LOOP-009 the plan question. With two or more lanes it holds the score of the plan as it is now (098/D5). */
function planQuestion(root: string, cfg: Config, folder: string): string {
  const plan = parsePlan(readFileSync(join(root, "openspec/changes", folder, "tasks.md"), "utf8"), cfg.ids.task_pattern);
  const score = plan.lanes.length > 1 ? scorePlan(plan, folder) : null;
  return `plan ready for ${folder}. ${score ? `${scoreText(score)} ` : ""}Approve to start the tasks?`;
}

function decideChange(root: string, cfg: Config, data: Index, qs: CloneQuestion[], warn: (line: string) => void, want?: string): Decision {
  // REQ-CLI-010 every printed command goes through the run prefix (043/D1)
  const rc = (args: string): string => runCommand(cfg.cli.run, args);
  const d: Decision = { action: "stop", attempt: 0, change: null, command: null, human: false, max_attempts: cfg.loop.max_attempts, reason: null, state: "unknown", task: null, tasks: [] };
  const done = (o: Partial<Decision>): Decision => {
    const r = { ...d, ...o };
    if (!o.tasks) r.tasks = r.task === null ? [] : [r.task];
    return r;
  };

  // step 0 and step 1: the change under consideration, or the plan stop with no change
  const folders = changeOrder(root);
  const folder = want === undefined ? folders[0] : folders.find((f) => matchesChange(f, want));
  if (folder === undefined) {
    const name = want ?? "<name>";
    const none: Partial<Decision> = { action: "plan", change: want ?? null, command: rc(`new change ${name}`), human: true, reason: `no change ${name}`, state: "no_change" };
    const place = elsewhere(root, cfg, qs, want);
    if (place !== null) return done({ ...none, reason: place });
    return done(want === undefined ? { ...none, reason: "no active change" } : none);
  }
  d.change = folder;
  const key = changeKey(folder);
  const entries = data.entries;
  const ofChange = (t: Entry): boolean => t.change === folder && !t.file.includes("/archive/");

  // step 2: an open question on the change blocks it. One on a task holds only what waits for it (REQ-LOOP-041).
  const asking = (q: CloneQuestion): Decision => {
    if (q.place !== null) return done({ action: "stop", reason: answerThere(q), state: "lanes_busy" });
    const task = q.task.includes("/") ? q.task : null;
    const attempt = task ? failsInWindow(root, task, qs).length : 0;
    // REQ-LOOP-015 REQ-LOOP-028 a plan, archive, or drift question shows the verdict form (048/D6)
    const form = q.stage === "plan" || q.stage === "archive" || q.stage === "drift" ? "<--approve|--reject> " : "";
    return done({ action: "ask", attempt, command: rc(`handoff resolve ${q.name} ${form}"<answer>"`), human: true, reason: q.text, state: "question_open", task });
  };
  const blocking = qs.find((q) => q.status === "open" && (q.task === folder || q.task === key));
  if (blocking) return asking(blocking);
  const asked = qs.filter((q) => q.status === "open" && q.task.startsWith(`${key}/`));
  const waits = (t: { id: string }): boolean => asked.some((q) => q.task === t.id);
  // a start of another task loses the changed files of the current one, so its answer comes first
  const work = currentWork(root, entries);
  const current = work?.task.change === folder ? work.task : undefined;
  if (current && waits(current) && work!.changed()) return asking(asked.find((q) => q.task === current.id)!);

  // step 3: REQ-LOOP-023 REQ-LOOP-024 planning state from the files of the change. No OpenSpec process starts (075/D8).
  const st = planningState(root, folder);
  if (!st.ok) return done({ action: "stop", reason: `schema ${st.schema} is not supported. Planning needs schema spec-driven.`, state: "planning_unsupported" });
  const tasks = tasksOf(entries).filter(ofChange).sort((a, b) => cmpTuple([a.file, a.line], [b.file, b.line]));
  // REQ-LOOP-009 the stop needs no [x] task, no current task, and no approval. Only --plan sets that stage (034/D1, 041/D2).
  const started = tasks.some((t) => t.status === "done") || readCurrent(root)?.task?.split("/")[0] === key;
  // REQ-LOOP-015 REQ-LOOP-016 the newest plan question decides (newestQuestion). A rejection holds the stop before the started guard. Only an approval ends it. No verdict is no approval (048/D4).
  const newestPlan = newestQuestion(qs.filter((q) => q.stage === "plan" && q.task === folder && q.status === "resolved"));
  const rejectedPlan = newestPlan?.verdict === "rejected";
  /** the plan stop with this question, or null when the change may go on */
  const planStop = (question: () => string): Decision | null => {
    if (!rejectedPlan && (started || newestPlan?.verdict === "approved")) return null;
    // REQ-LEARN-002 the plan skills come before each form of the plan question
    const skill = skillStep(root, cfg, qs, folder, "plan");
    if (skill) return done(skill);
    const text = question();
    const reason = rejectedPlan ? `plan rejected in question ${newestPlan!.n}: ${newestPlan!.answer ?? ""}` : text;
    return done({ action: "ask", command: rc(`handoff ask --change ${folder} --plan "${text}"`), human: true, reason, state: "plan_stop" });
  };
  if (!st.complete) {
    // REQ-LOOP-042 the owner decides on the proposal alone. The agent writes the other files after the approval.
    const proposal = st.next === null || st.next.id === "proposal";
    const stop = proposal ? null : planStop(() => `proposal ready for ${folder}. Approve to write the spec and the tasks, and to build?`);
    if (stop) return stop;
    return done({ action: "plan", command: st.next === null ? null : stepText(folder, st.next), human: proposal, reason: "planning is not complete", state: "planning" });
  }

  // step 4: a citation gap in the files of the change. The line of a task with an open question is for its answer (REQ-LOOP-041).
  const prefix = `openspec/changes/${folder}/`;
  const found = applyBaseline(root, check(root, cfg, data, true), []).findings
    .filter((f) => CITE_RULES.has(f.rule) && f.file.startsWith(prefix) && !waits(f))
    .sort((a, b) => cmpTuple([a.file, a.line, a.rule], [b.file, b.line, b.rule]));
  if (found.length) {
    const first = found[0]!;
    const task = found.find((f) => TASK_RULES.has(f.rule))?.id ?? null;
    return done({ action: "cite", command: rc(`query --change ${folder} --kind req`), reason: `${first.rule} ${first.id} at ${first.file}:${first.line}`, state: "citation_missing", task });
  }

  // REQ-LOOP-009 step 4b: the plan stop of a complete plan with no answer yet
  const stop = planStop(() => planQuestion(root, cfg, folder));
  if (stop) return stop;
  // step 5: a hand tick without evidence gets the repair run
  // REQ-LOOP-013 repair runs Verify, so a ticked task with no Verify command never gets it (044/D2)
  // REQ-LOOP-041 a task with an open question waits for its answer, so no repair of it starts here or in step 6a
  const ticked = tasks.find((t) => t.status === "done" && !waits(t) && parseVerify(t.title).command !== null && !hasEvidence(root, t));
  if (ticked) {
    // REQ-TASK-014 task done refuses a weak oracle, so the repair of such a box is the reopen (095/D11)
    const weak = applyBaseline(root, oracleFindings(entries, folder), []).findings.find((f) => f.id === ticked.id);
    if (weak) return done(oracleRepair(cfg, weak));
    return done({ action: "repair", command: rc(`task done ${ticked.id}`), state: "done_without_evidence", task: ticked.id });
  }

  // step 6: the current task of this change
  if (current && !waits(current)) {
    const fails = failsInWindow(root, current.id, qs);
    const last = fails.at(-1);
    // REQ-LOOP-006 the reason names the last fail line of the tail (029/D3)
    const reason = last ? `Verify failed (exit ${last.file.verify.exit ?? "timeout"}): ${failLine(last.file.stderr_tail)}` : null;
    if (fails.length >= cfg.loop.max_attempts) {
      const q = capQuestion(current.id, fails.length, last?.file.stderr_tail ?? "");
      return done({ action: "ask", attempt: fails.length, command: rc(`handoff ask "${q}"`), human: true, reason, state: "attempts_exhausted", task: current.id });
    }
    // REQ-TASK-014 task done refuses a weak Verify and leaves no fail file, so the reason says what to change first
    const weak = oracleFinding(current, coversByFile(entries));
    const miss = weak && applyBaseline(root, [weak], []).findings[0];
    const why = miss ? `task done refuses until a test file in the Verify covers ${miss.detail}. ${hintOf(miss.rule, cfg.cli.run)}` : null;
    if (fails.length) return done({ action: "fix", attempt: fails.length, command: rc(`task done ${current.id}`), reason: why ?? reason, state: "task_failed", task: current.id });
    return done({ action: "work", command: rc(`task done ${current.id}`), reason: why, state: "task_started", task: current.id });
  }

  // REQ-LOOP-027 step 6a: broken evidence. It comes before a lane, because a lane of another change can wait for this proof,
  // and after the current task, because a failed repair takes its place and its diff base (103/D7).
  const broken = tasks.find((t) => t.status === "done" && !waits(t) && parseVerify(t.title).command !== null && hasEvidence(root, t) && integrityOf(root, t, evidenceRel(t))?.rule === "evidence-invalid");
  if (broken) {
    // REQ-TASK-014 task done refuses a weak oracle, so its repair is the reopen alone
    const weak = applyBaseline(root, oracleFindings(entries, folder), []).findings.find((f) => f.id === broken.id);
    if (weak) return done(oracleRepair(cfg, weak));
    return done({ action: "repair", command: `${rc(`task reopen ${broken.id} "evidence-invalid"`)} && ${rc(`task done ${broken.id}`)}`, reason: `evidence-invalid ${broken.id}`, state: "evidence_invalid", task: broken.id });
  }

  // step 7: the first task of a free lane (095/D9)
  const open = pickTask(root, cfg, entries, folder, qs, warn);
  // REQ-LOOP-041 with no other work the first question comes, also before the review, the gate, and the archive. One of
  // another worktree comes after the reason of each busy lane, because a merge can free a lane before the answer.
  const question = asked[0];
  if (question && (!open || ("busy" in open && question.place === null))) return asking(question);
  if (open && "busy" in open) return done({ action: "stop", reason: question ? `${open.busy} ${answerThere(question)}` : open.busy, state: "lanes_busy" });
  // REQ-LOOP-036 step 7 with an agent that waits for this work: one stop before the new lane (097/D1)
  const first = open?.free ? mergeFirst(root, cfg, open.free.facts, open.free.lane) : null;
  if (first) return done({ action: "stop", reason: mergeReason(cfg, first), state: "merge_first" });
  if (open) return done({ action: "start", command: rc(`task start ${open.task.id}`), state: "task_open", task: open.task.id });

  // REQ-LOOP-021 step 7a: a ticked task whose Verify runs no test of a cited REQ opens again before the gate (072/D6)
  const miss = applyBaseline(root, oracleFindings(entries, folder), []).findings[0];
  if (miss) return done(oracleRepair(cfg, miss));

  // REQ-LOOP-019 step 7b: no archive while a new capability delta has no Purpose. The rule is the one of check (067/D3).
  const noPurpose = applyBaseline(root, deltaPurposeFindings(root, folder), []).findings[0];
  if (noPurpose) {
    return done({
      action: "gate",
      command: rc("check --strict"),
      reason: `delta-without-purpose ${noPurpose.id} at ${noPurpose.file}. Add a ## Purpose section before ## ADDED Requirements. Archive copies it into the new main spec.`,
      state: "purpose_missing",
    });
  }

  // REQ-LOOP-028 the integrity step: a done task whose Verify changed, or whose evidence is not valid with no Verify command (089/D13)
  const newest = newestOf(root, folder);
  for (const t of tasks) {
    if (t.status !== "done" || !hasEvidence(root, t)) continue;
    const bad = integrityOf(root, t, evidenceRel(t));
    if (!bad) continue;
    const runs = parseVerify(t.title).command !== null;
    // REQ-LOOP-028 a drift goes to a human. The newest drift question resolved after the evidence of this task decides,
    // so the repair of one task does not void the verdict on another.
    const since = taskEvidenceAt(root, t);
    const verdict = newestQuestion(qs.filter((q) => q.stage === "drift" && q.task === t.id && q.status === "resolved" && typeof q.resolved_at === "string" && cmpStr(q.resolved_at, since) > 0));
    if (verdict?.verdict === "approved" && verdict.drift_key === bad.drift_key) {
      const reopen = rc(`task reopen ${t.id} "${bad.rule}"`);
      return done({ action: "repair", command: runs ? `${reopen} && ${rc(`task done ${t.id}`)}` : reopen, reason: `${bad.rule} approved in question ${verdict.n}`, state: "verify_drift", task: t.id });
    }
    if (verdict?.verdict === "rejected") {
      return done({ action: "ask", command: null, human: true, reason: `drift rejected in question ${verdict.n}: ${verdict.answer ?? ""}. Restore the Verify of ${t.id} in tasks.md.`, state: "verify_drift", task: t.id });
    }
    return done({ action: "repair", command: rc(`task reverify ${folder}`), reason: `${bad.rule} ${bad.detail}`, state: "verify_drift", task: t.id });
  }

  // REQ-LEARN-002 step 7c1: the review skills, before the reverify and the gate, because they lead to edits (096/D4). A repair of a broken task comes first, as an open task does. An approved archive
  // question ends the step, so a skill that the project adds later does not void the approval.
  const newestArchive = newestQuestion(qs.filter((q) => q.stage === "archive" && q.task === folder && q.status === "resolved"));
  if (newestArchive?.verdict !== "approved") {
    const step = skillStep(root, cfg, qs, folder, "review");
    if (step) return done(step);
  }

  // REQ-LOOP-008 step 7c: the done command tasks whose evidence went stale run again in one reverify (089/D8)
  const stale: { id: string; path: string }[] = [];
  for (const t of tasks) {
    if (t.status !== "done" || readKind(root, t) !== "command") continue;
    const path = staleOf(root, t.id);
    if (path !== null) stale.push({ id: t.id, path });
  }
  if (stale.length) {
    return done({
      action: "repair",
      attempt: reverifyFailsInWindow(root, key, folder, qs).length,
      command: rc(`task reverify ${folder}`),
      reason: stale.map((s) => `stale-evidence ${s.id} ${s.path}`).join(", "),
      state: "evidence_stale",
      task: stale[0]!.id,
      tasks: stale.map((s) => s.id),
    });
  }

  // step 8: the gate must pass after the newest evidence
  const gate = lastGate(root);
  // REQ-LOOP-026 an equal time counts as before, so the gate runs again
  if (!gate || !gate.ok || cmpStr(gate.at, newest) <= 0) {
    return done({ action: "gate", command: rc("gate --strict"), state: "gate_due" });
  }

  // step 9: archive, with the human stop from [loop] archive
  // REQ-LOOP-022 the native archive command, through the run prefix (074/D11)
  const archive = rc(`archive ${folder} -y`);
  if (cfg.loop.archive !== "ask") return done({ action: "archive", command: archive, human: false, state: "gate_passed" });
  // REQ-LOOP-007 a resolved archive question after the newest evidence is the approval. The stage field decides, not the text (031/D2).
  // REQ-LOOP-015 REQ-LOOP-016 the newest archive question decides. Only an approval counts (048/D5), and a rejection holds
  // after the edits that it led to.
  if (newestArchive?.verdict === "approved" && cmpStr(newestArchive.resolved_at ?? "", newest) > 0) {
    return done({ action: "archive", command: archive, human: false, reason: `archive approved in question ${newestArchive.n}`, state: "gate_passed" });
  }
  const askArchive = rc(`handoff ask --change ${folder} "archive ${folder}?"`);
  if (newestArchive?.verdict === "rejected") {
    return done({ action: "archive", command: askArchive, human: true, reason: `archive rejected in question ${newestArchive.n}: ${newestArchive.answer ?? ""}`, state: "gate_passed" });
  }
  return done({ action: "archive", command: askArchive, human: true, state: "gate_passed" });
}

/** REQ-LOOP-001 REQ-CLI-007 the human form: action first, one line per key, next last (024/D1). Strict mode. */
export function renderNext(d: Decision): string {
  // REQ-LOOP-012 an empty list prints none, a list joins with a comma and a space
  const show = (v: unknown): string => (v === null ? "none" : Array.isArray(v) ? (v.length ? v.join(", ") : "none") : String(v));
  const lines = [`action: ${d.action}`];
  for (const k of KEYS) {
    if (k === "action" || k === "command") continue;
    lines.push(`${k}: ${show(d[k])}`);
  }
  lines.push(`next: ${show(d.command)}`);
  return lines.join("\n") + "\n";
}
