// REQ-IDS-001 REQ-TASK-001 REQ-TASK-002 REQ-TASK-007 REQ-TASK-003 REQ-TASK-005 REQ-VER-002 REQ-HND-001 REQ-LOOP-002 write commands.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import type { StoredQuestion } from "../handoff/questions.ts";
import type { Index } from "../index/types.ts";
import type { Stop } from "../lanes/state.ts";
import type { Io } from "../main.ts";
import { dumps } from "../util/json.ts";
import type { Parsed } from "./args.ts";
import { paint } from "./color.ts";
import { UsageExit } from "./errors.ts";
import { runCommand } from "../runcmd.ts";

/** REQ-CLI-010 a command to print, with the run prefix of the config (043/D1). */
const rc = (c: Ctx, args: string): string => runCommand(c.cfg.cli.run, args);

/** REQ-TASK-011 the full output of the last Verify run of task done */
const VERIFY_LOG_NAME = "verify.log";
const VERIFY_LOG = `.ctx/local/${VERIFY_LOG_NAME}`;

export interface Ctx {
  root: string;
  cfg: Config;
  data: Index;
  p: Parsed;
  io: Io;
  json: boolean;
}

const arg = (c: Ctx, n: number, what: string): string => {
  const v = c.p.positional[n];
  if (v === undefined) throw new UsageExit(`${c.p.command} needs ${what}`);
  return v;
};
const noMore = (c: Ctx, n: number): void => {
  if (c.p.positional.length > n) throw new UsageExit(`${c.p.command} takes ${n} argument(s)`);
};
const print = (c: Ctx, v: unknown): void => c.io.out(dumps(v) + "\n");

export async function runWorkflow(c: Ctx): Promise<number> {
  const entries = c.data.entries;
  const f = c.p.flags;
  switch (c.p.command) {
    case "id new": {
      const { newIds } = await import("../ids/ids.ts");
      const kind = arg(c, 0, "a kind: REQ, SCN, ADR, or DEC");
      noMore(c, 2);
      const ids = newIds(c.root, c.cfg, entries, {
        kind, cap: c.p.positional[1], forReq: f.for as string | undefined, count: (f.count as number | undefined) ?? 1,
        warn: (line) => c.io.err(line + "\n"), // REQ-IDS-008
      });
      if (c.json) print(c, ids);
      else c.io.out(ids.map((i) => i + "\n").join(""));
      return 0;
    }
    case "id retire": {
      const { retire } = await import("../ids/ids.ts");
      const id = arg(c, 0, "an ID");
      const reason = c.p.positional.slice(1).join(" ");
      const row = retire(c.root, entries, id, reason);
      if (c.json) print(c, { retired: id, row });
      else c.io.out(`retired ${id} in decisions/retired-ids.md\n`);
      return 0;
    }
    case "task next": {
      noMore(c, 0);
      const { activeChanges, pickTask } = await import("../tasks/tasks.ts");
      const { approved, changeOrder, decideNext } = await import("../loop/next.ts");
      const { matchesChange } = await import("../index/scan.ts");
      const { cloneQuestions } = await import("../lanes/questions.ts");
      const told = new Set<string>();
      const warn = (line: string): void => {
        if (!told.has(line)) c.io.err(line + "\n");
        told.add(line);
      };
      const questions = cloneQuestions(c.root, warn);
      const want = f.change as string | undefined;
      // REQ-TASK-001 the pick of next. A change with no free lane gives way to a later one with an approved plan.
      const withTasks = new Set(activeChanges(entries).filter((x) => !want || matchesChange(x, want)));
      let t: import("../tasks/tasks.ts").Task | null = null;
      let busy: string | null = null;
      for (const folder of changeOrder(c.root, [...withTasks])) {
        if (busy !== null && !approved(c.root, c.data, folder, questions)) continue;
        const pick = pickTask(c.root, c.cfg, entries, folder, questions, warn);
        if (!pick) continue;
        if ("task" in pick) {
          t = pick.task;
          break;
        }
        busy ??= pick.busy;
      }
      if (!t && busy !== null) {
        const d = decideNext(c.root, c.cfg, c.data, want);
        if (c.json) print(c, null);
        else c.io.out(`${d.state === "lanes_busy" ? d.reason : busy}\n`);
        return 1;
      }
      if (!t) {
        if (c.json) print(c, null);
        else {
          // REQ-TASK-001 name the next step. The exit code stays 1.
          const ready = activeChanges(entries).filter((x) => !want || matchesChange(x, want));
          c.io.out(ready.length
            ? `no open task. Every task in the active changes is done. Next: archive ${ready.join(", ")}.\n`
            : "no open task. No active change has a task.\n");
        }
        return 1;
      }
      // REQ-TASK-007 the command names the answer that task start prints
      const bundleCommand = rc(c, `context ${t.id} --budget ${c.cfg.bundle.budget}`);
      if (c.json) {
        print(c, { bundle_command: bundleCommand, change: t.change, id: t.id, reqs: t.reqs, text: t.text, verify: t.verify.command });
      } else {
        c.io.out(`${t.id}  ${t.text}\nreqs: ${t.reqs.join(", ") || "none"}\nverify: ${t.verify.command ?? "manual"}\n`);
      }
      return 0;
    }
    case "task start": {
      const { findTask } = await import("../tasks/tasks.ts");
      const t = findTask(c.root, entries, arg(c, 0, "a task ID"));
      noMore(c, 1);
      if (t.done) throw new UsageExit(`task ${t.id} is done`);
      if (t.archived) throw new UsageExit(`task ${t.id} is in an archived change`);
      const { canon } = await import("../index/canonical.ts");
      const { withNames } = await import("../index/names.ts");
      const { bundle } = await import("../graph/bundle.ts");
      const { changeRules } = await import("../index/changepath.ts");
      const ids = canon(entries);
      // REQ-QRY-042 the bundle also reads the requirements with no ID
      const all = withNames(c.data);
      for (const r of t.reqs.filter((x) => !ids.has(x))) c.io.err(`warning: task ${t.id} cites ${r}, which the index does not hold\n`);
      // 047/D5 the entry that findTask found goes in, so an active task wins over an archived one with its number
      const b = bundle(c.root, all, [t.id], c.cfg.bundle.budget, c.cfg.bundle.depth, { task: t.entry, rules: changeRules(c.cfg.scan.changes) });
      const { isoNow } = await import("../util/time.ts");
      const { CURRENT_PATH } = await import("../handoff/handoff.ts");
      mkdirSync(join(c.root, ".ctx"), { recursive: true });
      const { cpLen } = await import("../util/pystr.ts");
      // REQ-STAT-002 the bundle size goes next to the current task, and task done copies it into the evidence
      // REQ-TASK-002 the Verify command is frozen here, so task done can refuse a changed one (019/D3)
      // REQ-TASK-009 the diff base: the HEAD commit and the digest of each changed file. A project with no git has none.
      const { carryBase, snapshotBase } = await import("../tasks/files.ts");
      const snap = snapshotBase(c.root);
      // REQ-TASK-022 a second start of the current task keeps the files that changed since the first one (093/D3)
      const prev = readCurrent(c.root);
      const base = snap && prev?.task === t.id && prev.base?.files ? carryBase(prev.base, snap) : snap;
      // REQ-LOOP-033 write current.json first, then read the other places. Of two starts, the later write sees the earlier one (095/D7).
      // A refused start writes nothing, so the lane that this worktree holds stays held. The check after the write closes the race.
      const pass = f.here === true || prev?.task === t.id;
      if (await refuseStart(c, t.id, pass, false)) return 1;
      const before = readText(join(c.root, CURRENT_PATH));
      await replaceFile(c.root, CURRENT_PATH, dumps({ ...(base ? { base } : {}), bundle_chars: cpLen(b.text), started_at: isoNow(), task: t.id, verify: t.verify.command }) + "\n");
      // REQ-LOOP-033 a second start of the current task here passes, as before. --here takes a lane over (095/D8).
      if (await refuseStart(c, t.id, pass, true)) {
        if (before === null) rmSync(join(c.root, CURRENT_PATH), { force: true });
        else await replaceFile(c.root, CURRENT_PATH, before);
        return 1;
      }
      // REQ-JRN-009 REQ-JRN-015 task start prints context <task>, so it records the same q
      if (c.io.journal) {
        const { buildQuery, safeNote } = await import("../journal/query.ts");
        safeNote(c.io, () => buildQuery(ids, [t.id], b));
      }
      // REQ-TASK-002 a task that cites no REQ gets one hint line, so the agent knows what to add. With no ID in the change there is none to add yet.
      const list = rc(c, `query --change ${t.change} --kind req`);
      const ofChange = (e: { kind: string; change: string }): boolean => e.kind === "req" && e.change === t.change;
      const bare = c.data.names?.some(ofChange) && !entries.some(ofChange);
      const hint = t.reqs.length ? null : bare
        ? `task ${t.id} cites no REQ, and no requirement of ${t.change} has an ID. Run ${rc(c, "adopt")} to write the IDs. Then run ${list} and add the ID to the task line.`
        : `task ${t.id} cites no REQ. Run ${list} to list its requirements, then add [REQ-<CAP>-NNN] to the task line.`;
      if (c.json) print(c, { bundle: b, hint, task: t.id });
      else c.io.out(b.text + (hint ? hint + "\n" : "") + footer(cpLen(b.text), (await import("../graph/size.ts")).specCharsOf(all)));
      return 0;
    }
    case "task verify":
    case "task done": {
      const { findTask, setBox, hasEvidence } = await import("../tasks/tasks.ts");
      const t = findTask(c.root, entries, arg(c, 0, "a task ID"));
      noMore(c, 1);
      const dry = c.p.command === "task verify";
      // REQ-LOOP-039 an open task that is not the current task here closes only when no other place has it (103/D3)
      const elsewhere = async (): Promise<boolean> => !dry && !t.done && readCurrent(c.root)?.task !== t.id && await refuseDone(c, t.id);
      const manual = f.manual as string | undefined;
      if (!dry && manual !== undefined) {
        if (!manual.trim()) throw new UsageExit("--manual needs a note");
        // REQ-TASK-003 a task with a Verify command gets no manual note (019/D1, ADR-004)
        if (t.verify.command !== null) throw new UsageExit(`task ${t.id} has a Verify command. Run it with ${rc(c, `task done ${t.id}`)}.`);
        if (t.done && hasEvidence(c.root, t)) throw new UsageExit(`task ${t.id} is done`);
        if (await elsewhere()) return 1;
        const { writeEvidence } = await import("../tasks/evidence.ts");
        const { taskFiles } = await import("../tasks/files.ts");
        const tf = taskFiles(c.root, t, c.root, readCurrent(c.root), c.cfg.verify.junit);
        if (tf.note) c.io.err(tf.note + "\n");
        const rel = writeEvidence(c.root, t, tf, { command: null, exit: null, stdout_sha256: null, stderr_tail: "" }, "manual", manual.trim());
        if (!t.done) setBox(c.root, t, true);
        clearCurrent(c.root, t.id);
        const commit = await taskCommit(c, t, rel, tf);
        if (c.json) print(c, { ...(commit ? { commit: commit.sha } : {}), evidence: rel, kind: "manual", task: t.id });
        else c.io.out(paint("ok", `done ${t.id} (manual). Evidence: ${rel}\n`, c.io.tty) + (commit?.line ?? ""));
        return 0;
      }
      // REQ-TASK-003 a ticked task with evidence is done. One without evidence gets the repair run (019/D2).
      if (!dry && t.done && hasEvidence(c.root, t)) throw new UsageExit(`task ${t.id} is done`);
      if (t.verify.command === null) {
        throw new UsageExit(`task ${t.id} has no Verify command. ${dry ? "Nothing to run" : 'A --manual "<note>" is required'}`);
      }
      // REQ-TASK-003 the Verify command that task start froze must still be the one on the task line (019/D3)
      if (!dry) {
        const frozen = readCurrent(c.root);
        if (frozen && frozen.task === t.id && typeof frozen.verify === "string" && frozen.verify !== t.verify.command) {
          throw new UsageExit(`task ${t.id}: the Verify command changed since task start. Run ${rc(c, `task start ${t.id}`)} again.`);
        }
      }
      // REQ-HND-006 a damaged question file stops the command before it runs or writes anything
      if (!dry) (await import("../handoff/questions.ts")).readQuestions(c.root);
      // REQ-TASK-014 a Verify that runs no test of a cited REQ never runs and never closes the task. The box stays as it was.
      // The index of this run is fresh, so a new Covers line counts.
      if (!dry) {
        const { coversByFile, oracleFinding } = await import("../check/oracle.ts");
        const { applyBaseline } = await import("../baseline/baseline.ts");
        const found = oracleFinding(t.entry, coversByFile(c.data.entries));
        const miss = found && applyBaseline(c.root, [found], []).findings[0];
        if (miss) {
          const { hintOf } = await import("../check/hints.ts");
          const hint = hintOf(miss.rule, c.cfg.cli.run);
          if (c.json) print(c, { hint, reqs: miss.detail!.split(", "), rule: miss.rule, task: t.id });
          c.io.err(`specctx: ${miss.rule} ${t.id} cites ${miss.detail}, and no test file in its Verify covers it. ${hint} The command did not run.\n`);
          return 1;
        }
      }
      if (await elsewhere()) return 1;
      const { tail } = await import("../verify/run.ts");
      const { runTested, withCause } = await import("../verify/tested.ts");
      const { resolve: resolvePath, relative, isAbsolute } = await import("node:path");
      let dir = c.root;
      if (t.verify.cwd !== undefined) {
        // REQ-VER-004 the cwd prefix must stay inside the project root
        dir = resolvePath(c.root, t.verify.cwd);
        const rel = relative(c.root, dir);
        if (rel.startsWith("..") || isAbsolute(rel)) throw new UsageExit(`the Verify cwd ${t.verify.cwd} is outside the project root`);
        const { existsSync: exists } = await import("node:fs");
        if (!exists(dir)) throw new UsageExit(`the Verify cwd ${t.verify.cwd} does not exist`);
      }
      // REQ-TASK-024 a run whose reports show no executed test counts as a failed Verify
      const r = await runTested(c.root, c.cfg, t.verify.command, dir);
      // REQ-TASK-024 a runner that cannot write its report can still exit 0, so the user sees that nothing was read
      if (r.unreported) c.io.err("note: this run wrote no report that [verify] junit names, so only its exit code counts.\n");
      const outTail = withCause(tail(r.output), r.refused);
      // REQ-TASK-011 task done keeps the full output of the last run in .ctx/local/, which git never sees. task verify writes nothing.
      let log: string | null = null;
      if (!dry) {
        const { ensureLocalDir } = await import("../journal/journal.ts");
        try {
          writeFileSync(join(ensureLocalDir(c.root), VERIFY_LOG_NAME), r.output);
          log = VERIFY_LOG;
        } catch {
          // like the journal, a log that cannot be written never stops task done
        }
      }
      if (dry) {
        if (c.json) print(c, { command: t.verify.command, exit: r.exit, ...(r.refused ? { refused: r.refused } : {}), tail: outTail, timed_out: r.timedOut });
        else c.io.out(`${outTail ? outTail + "\n" : ""}exit ${r.timedOut ? "timeout" : r.exit}\n`);
        return r.exit === 0 && r.refused === null ? 0 : 1;
      }
      if (r.timedOut || r.exit !== 0 || r.refused !== null) {
        const msg = r.timedOut ? `verify timed out after ${c.cfg.verify.timeout_s}s` : r.refused ? `verify failed: ${r.refused}` : `verify failed with exit ${r.exit}`;
        // REQ-LOOP-002 the fail file is the retry record. At the cap, one question stops the loop (024/D4, 024/D5).
        const { writeFail, capQuestion, blockedLine } = await import("../loop/fails.ts");
        const { addQuestion, printName, readQuestions } = await import("../handoff/questions.ts");
        const { questionsHere } = await import("../lanes/questions.ts");
        // REQ-HND-002 an old handoff.md keeps its questions when the cap question is the first write (069/D4)
        (await import("../handoff/handoff.ts")).ensureMigrated(c.root);
        // REQ-TASK-008 the fail file and the cap question hold no machine path. The printed tail stays as it is (056/D5).
        const { redactPaths } = await import("../util/redact.ts");
        const kept = redactPaths(outTail, c.root);
        const questions = questionsHere(c.root, (line) => c.io.err(line + "\n"));
        const fail = writeFail(c.root, t.id, { command: t.verify.command, exit: r.timedOut ? null : r.exit }, kept, questions);
        let asked: StoredQuestion | null = questions.find((q) => q.status === "open" && q.task === t.id) ?? null;
        if (asked === null && fail.file.attempt >= c.cfg.loop.max_attempts) {
          asked = addQuestion(c.root, t.id, capQuestion(t.id, fail.file.attempt, kept), "cap");
        }
        const question = asked?.n ?? null;
        if (c.json) print(c, { attempt: fail.file.attempt, command: t.verify.command, error: msg, exit: r.exit, fail: fail.rel, log, question, tail: outTail, task: t.id });
        else c.io.out((outTail ? outTail + "\n" : "") + (log ? `full output: ${log}\n` : ""));
        // REQ-VER-003 a timeout keeps its own line on stderr
        if (r.timedOut) c.io.err(`specctx: ${msg}. Task ${t.id} stays open.\n`);
        // REQ-TASK-003 the refusal is the last line of the output. REQ-CLI-008 it is red on a TTY.
        else if (!c.json) c.io.out(paint("fail", `Verify failed (${r.refused ?? `exit ${r.exit}`}). The task stays open.\n`, c.io.tty));
        // REQ-LOOP-002 the blocked line comes after the failure text, so the last line names the way out
        // REQ-HND-005 a command for a double number names the question by its key
        if (!c.json && asked !== null) c.io.out(blockedLine(printName(asked, readQuestions(c.root)), c.cfg.cli.run) + "\n");
        return 1;
      }
      // REQ-LOOP-039 another worktree can start the task while Verify runs
      if (await elsewhere()) return 1;
      const { sha256 } = await import("../util/hash.ts");
      const { writeEvidence } = await import("../tasks/evidence.ts");
      // REQ-TASK-004 the digests come from the tree after the run, because Verify can change files
      const { taskFiles } = await import("../tasks/files.ts");
      const tf = taskFiles(c.root, t, dir, readCurrent(c.root), c.cfg.verify.junit);
      // REQ-TASK-009 one note on stderr when no diff base matches
      if (tf.note) c.io.err(tf.note + "\n");
      // REQ-TASK-008 the stderr tail holds no machine path. verify.command stays as the task line has it (056/D5, 056/D6).
      const { redactPaths } = await import("../util/redact.ts");
      const rel = writeEvidence(c.root, t, tf, {
        command: t.verify.command, exit: 0, stdout_sha256: sha256(r.stdout), stderr_tail: redactPaths(tail(r.stderr.toString("utf8")), c.root),
      }, "command", undefined, t.verify.cwd);
      setBox(c.root, t, true);
      clearCurrent(c.root, t.id);
      // REQ-LOOP-014 a pass closes the attempt-cap question of the task. Plan, design, and archive questions stay (044/D3).
      const { isCapQuestion } = await import("../loop/fails.ts");
      const { fullName, resolveQuestion } = await import("../handoff/questions.ts");
      const { questionsHere } = await import("../lanes/questions.ts");
      // REQ-LOOP-041 one with an answer in another worktree stays as it is. A second answer gives a conflict in the merge.
      for (const q of questionsHere(c.root, (line) => c.io.err(line + "\n"))) {
        if (isCapQuestion(q, t.id)) resolveQuestion(c.root, fullName(q), "Verify passed. Resolved by task done.");
      }
      const commit = await taskCommit(c, t, rel, tf);
      if (c.json) print(c, { ...(commit ? { commit: commit.sha } : {}), evidence: rel, kind: "command", task: t.id });
      else c.io.out(paint("ok", `done ${t.id}. Evidence: ${rel}\n`, c.io.tty) + (commit?.line ?? "")); // REQ-CLI-008
      return 0;
    }
    case "task reverify": {
      // REQ-TASK-020 REQ-TASK-021 never reopens a task, ticks a box, or commits (089/D5)
      const { groupFailed, reverify, reverifyChange, summary } = await import("../tasks/reverify.ts");
      const folder = reverifyChange(entries, arg(c, 0, "a change"));
      noMore(c, 1);
      const r = await reverify(c.root, c.cfg, entries, folder);
      if (r.outcome === "ok" || r.outcome === "nothing") {
        if (c.json) print(c, summary(r));
        else c.io.out(reverifyText(r));
        return 0;
      }
      (await import("../handoff/handoff.ts")).ensureMigrated(c.root);
      const questions = (await import("../lanes/questions.ts")).questionsHere(c.root, (line) => c.io.err(line + "\n"));
      // REQ-LOOP-025 a failed batch is one attempt of the change. An integrity stop writes no fail file (089/D7).
      if (r.outcome !== "integrity") {
        const { writeReverifyFail, reverifyCapQuestion, blockedLine } = await import("../loop/fails.ts");
        const { addQuestion, printName, readQuestions } = await import("../handoff/questions.ts");
        const { changeKey } = await import("../index/scan.ts");
        const bad = r.groups.filter(groupFailed);
        const last = bad.at(-1)?.tail ?? r.paths.map((p) => `${r.outcome} ${p}`).join("\n");
        const written = writeReverifyFail(c.root, changeKey(folder), folder, {
          groups: bad.map((g) => ({ command: g.command, cwd: g.cwd, exit: g.exit, tasks: g.tasks, timed_out: g.timed_out })),
          reason: r.paths.length ? `${r.outcome} ${r.paths.join(" ")}` : r.outcome,
          stderr_tail: last,
          tasks: r.selected,
        }, questions);
        const fail = written.rel;
        const attempt = written.file.attempt;
        let asked: StoredQuestion | null = questions.find((q) => q.status === "open" && q.task === folder) ?? null;
        if (asked === null && attempt >= c.cfg.loop.max_attempts) {
          asked = addQuestion(c.root, folder, reverifyCapQuestion(folder, attempt, last), "reverify");
        }
        const question = asked?.n ?? null;
        if (c.json) print(c, { ...summary(r), attempt, fail, question });
        else {
          c.io.out(reverifyText(r));
          if (asked !== null) c.io.out(blockedLine(printName(asked, readQuestions(c.root)), c.cfg.cli.run) + "\n");
        }
        return 1;
      }
      // REQ-LOOP-028 a drift keeps the evidence and asks a human, once per task (089/D13)
      const { driftQuestions } = await import("../tasks/reverify.ts");
      const drift = driftQuestions(c.root, r, questions);
      if (c.json) print(c, { ...summary(r), attempt: null, fail: null, question: drift[0]?.n ?? null, questions: drift.map((q) => q.n) });
      else {
        c.io.out(reverifyText(r));
        const { blockedLine } = await import("../loop/fails.ts");
        const { printName, readQuestions } = await import("../handoff/questions.ts");
        const all = readQuestions(c.root);
        for (const q of drift) c.io.out(blockedLine(printName(q, all), c.cfg.cli.run) + "\n");
      }
      return 1;
    }
    case "task reopen": {
      const { findTask, setBox } = await import("../tasks/tasks.ts");
      const t = findTask(c.root, entries, arg(c, 0, "a task ID"));
      const reason = c.p.positional.slice(1).join(" ").trim();
      if (!reason) throw new UsageExit("task reopen needs a reason");
      if (!t.done) throw new UsageExit(`task ${t.id} is open`);
      if (t.archived) throw new UsageExit(`task ${t.id} is in an archived change`);
      const { reopenEvidence } = await import("../tasks/evidence.ts");
      const { renderReopened } = await import("../handoff/handoff.ts");
      // REQ-HND-006 a damaged question file stops the command before it writes anything
      (await import("../handoff/questions.ts")).readQuestions(c.root);
      setBox(c.root, t, false);
      // REQ-TASK-005 no reopened-<n> copy. Git history keeps the old evidence, the local record keeps the reason (071/D1).
      // REQ-TASK-019 the record keeps a diff base, so a repair with no task start keeps its diff. current.json stays (086/D3).
      const { snapshotBase } = await import("../tasks/files.ts");
      reopenEvidence(c.root, t, reason, snapshotBase(c.root));
      renderReopened(c.root, entries);
      if (c.json) print(c, { evidence: null, task: t.id });
      else c.io.out(`reopened ${t.id}.\n`);
      return 0;
    }
    case "handoff write": {
      noMore(c, 0);
      const { writeHandoff, HANDOFF_PATH } = await import("../handoff/handoff.ts");
      const h = writeHandoff(c.root, entries);
      if (c.json) print(c, h);
      else {
        // REQ-HND-002 the one time move of old questions into questions.json (022/D8)
        if (h.migrated) c.io.out(`migrated ${h.migrated} question(s) to .ctx/questions.json\n`);
        c.io.out(`wrote ${HANDOFF_PATH}\n`);
      }
      return 0;
    }
    case "handoff ask": {
      const { ask } = await import("../handoff/handoff.ts");
      const plan = c.p.flags.plan === true;
      if (plan && c.p.flags.change === undefined) throw new UsageExit("--plan needs --change");
      // REQ-HND-009 a question on a task that did not start yet
      const on = c.p.flags.task as string | undefined;
      let task: string | undefined;
      if (on !== undefined) {
        if (c.p.flags.change !== undefined) throw new UsageExit("--task and --change do not go together");
        const { findTask } = await import("../tasks/tasks.ts");
        const t = findTask(c.root, entries, on);
        if (t.done || t.archived) throw new UsageExit(`task ${t.id} is closed`);
        task = t.id;
      }
      const h = ask(c.root, c.cfg, c.data, c.p.positional.join(" "), c.p.flags.change as string | undefined, plan, task);
      if (c.json) print(c, { open_questions: h.open_questions });
      else c.io.out(`${h.migrated ? `migrated ${h.migrated} question(s) to .ctx/questions.json\n` : ""}open question ${h.asked ?? h.open_questions.length} added\n`);
      return 0;
    }
    case "handoff resolve": {
      const { resolve } = await import("../handoff/handoff.ts");
      // REQ-HND-005 `<n>`, or `<n>-<key>` when two open questions have one n
      const n = arg(c, 0, "a question number");
      if (!/^\d+(-[0-9a-f]{6})?$/.test(n)) throw new UsageExit("handoff resolve needs a question number");
      const approve = c.p.flags.approve === true;
      const reject = c.p.flags.reject === true;
      const verdict = approve && reject ? "both" : approve ? "approved" : reject ? "rejected" : undefined;
      const h = resolve(c.root, entries, n, c.p.positional.slice(1).join(" "), verdict);
      if (c.json) print(c, { open_questions: h.open_questions, resolved: h.resolved });
      else c.io.out(`resolved question ${n}\n`);
      return 0;
    }
    case "commit task":
    case "commit plan":
    case "commit archive":
      return commitCommand(c);
  }
  throw new UsageExit(`unknown command: ${c.p.command}`);
}

const readText = (path: string): string | null => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
};

/** Replace one file by a rename, so no reader in another worktree sees half of it (095/D7). */
async function replaceFile(root: string, rel: string, text: string): Promise<void> {
  const { ensureLocalDir } = await import("../journal/journal.ts");
  let tmp = join(root, `${rel}.${process.pid}.tmp`);
  try {
    tmp = join(ensureLocalDir(root), `current.${process.pid}.tmp`);
  } catch {
    // with no local folder the temp file sits next to the file
  }
  writeFileSync(tmp, text);
  renameSync(tmp, join(root, rel));
}

/**
 * REQ-LOOP-033 true when another place holds the lane of the task, or an overlap stops it. It prints why.
 * With `report`, a start that passes prints one line for each other running lane. The order and the approval refuse nothing.
 */
async function refuseStart(c: Ctx, task: string, pass: boolean, report: boolean): Promise<boolean> {
  const { heldBy, holdersOf, holdsFiles, laneIdOf, readLanes, stateOf, stopsOf } = await import("../lanes/state.ts");
  try {
    const facts = readLanes(c.root, c.cfg, (line) => report && c.io.err(line + "\n"));
    const id = laneIdOf(task);
    const own = facts.get(id);
    if (!pass) {
      const places = holdersOf(facts, id).map((h) => h.label).join(", ");
      const holding = (s: Stop): string => heldBy(facts, id, s).flatMap((l) => [...l.holders.map((h) => h.label), ...(l.current === null ? [] : ["this worktree"])]).join(", ");
      const why = places
        ? [`Lane ${id} has another holder: ${places}.`]
        : stopsOf(facts, id).filter((s) => s.kind === "overlap").map((s) => `Lane ${id} ${s.why}.${s.lane === null ? "" : ` Lane ${s.lane} has this holder: ${holding(s)}.`}`);
      if (why.length) {
        c.io.err(`specctx: task ${task} does not start. ${why.join(" ")}\nRun ${rc(c, "next")} for a free lane. If the agent in that place stopped for good, run ${rc(c, `task start ${task} --here`)}.\n`);
        return true;
      }
    }
    if (!report) return false;
    const line = (lane: string, where: string, files: string[]): void => c.io.err(`specctx: lane ${lane} runs in ${where}. Files: ${[...new Set(files)].sort().join(", ") || "none named"}.\n`);
    for (const lane of facts.lanes) {
      const s = lane === own || !holdsFiles(lane) ? null : stateOf(facts, lane);
      // REQ-LOOP-038 the files of each plan of the lane
      if (s?.state === "running") line(lane.id, s.where.join(", "), facts.holds.filter((h) => h.lane === lane).flatMap((h) => h.files));
    }
    for (const h of facts.holds) if (h.lane === null) line(h.id, h.place!, h.files);
  } catch (e) {
    // REQ-HND-006 a damaged question file stops the start, as it stops next
    if (e instanceof UsageExit) throw e;
    // the start goes on as before, and it says what it did not check
    if (report) c.io.err(`specctx: cannot read the lanes: ${(e as Error).message}. task start did not check the other places.\n`);
  }
  return false;
}

/**
 * REQ-LOOP-039 true when another place runs the task or closed it. It prints why. An overlap stops nothing here, because
 * the edits exist, and the repair of REQ-LOOP-027 opens the task and closes it in one command (103/D4).
 */
async function refuseDone(c: Ctx, task: string): Promise<boolean> {
  const { holdersOf, laneIdOf, readLanes } = await import("../lanes/state.ts");
  try {
    const places = holdersOf(readLanes(c.root, c.cfg, (line) => c.io.err(line + "\n")), laneIdOf(task))
      .filter((h) => h.running === task || h.closed.includes(task)).map((h) => h.label);
    if (!places.length) return false;
    c.io.err(`specctx: task ${task} does not close here. This place has it: ${places.join(", ")}.\nRun ${rc(c, "next")} for a free lane. If the agent in that place stopped for good, run ${rc(c, `task start ${task} --here`)}, then ${rc(c, `task done ${task}`)}.\n`);
    return true;
  } catch (e) {
    if (e instanceof UsageExit) throw e;
    c.io.err(`specctx: cannot read the lanes: ${(e as Error).message}. task done did not check the other places.\n`);
    return false;
  }
}

/**
 * REQ-TASK-013 REQ-TASK-016 REQ-TASK-023 with [loop] commit = "task", commit the paths of a closed task (070/D5, ADR-012).
 * Null when the key is off. A failed commit goes to stderr and never undoes the task.
 */
async function taskCommit(c: Ctx, t: { id: string; text: string; reqs: string[]; verify: { command: string | null }; entry: { file: string } }, rel: string, ev: { files: Record<string, string>; diff: string[] }): Promise<{ sha: string | null; line: string } | null> {
  if (c.cfg.loop.commit !== "task") return null;
  const { changedLeft, commitPaths, failText, taskCommitPaths, taskMessage, untrackedLeft } = await import("../git/commit.ts");
  const r = commitPaths(c.root, taskCommitPaths(c.root, ev, rel, t.entry.file), taskMessage(t.id, t.text, t.reqs, t.verify.command));
  // REQ-TASK-016 REQ-TASK-023 one line for the untracked files and one for the changed files that no commit holds.
  // They add nothing and keep the exit code (077/D3, 093/D4).
  if ((r.kind === "committed" || r.kind === "nothing") && !c.json) {
    const warn = (what: string, left: string[]): void => {
      if (left.length === 0) return;
      const list = left.slice(0, 5).join(", ") + (left.length > 5 ? ` and ${left.length - 5} more` : "");
      c.io.err(`warning: ${what} files left out of the commit: ${list}. Name each in the task line, then run task reopen ${t.id} "<why>" and task done ${t.id}.\n`);
    };
    // REQ-TASK-025 no task line can add a report to the commit
    const { reportMatcher } = await import("../verify/junit.ts");
    const isReport = reportMatcher(c.cfg.verify.junit);
    warn("untracked", untrackedLeft(c.root).filter((p) => !isReport(p)));
    warn("changed", changedLeft(c.root).filter((p) => !isReport(p)));
  }
  if (r.kind === "committed") return { sha: r.sha, line: `commit: ${r.sha.slice(0, 7)}\n` };
  if (r.kind === "nothing") return { sha: null, line: "commit: nothing to commit\n" };
  if (r.kind === "no-git") return { sha: null, line: "commit: skipped (no git repository)\n" };
  // REQ-TASK-018 the cause, then the tail of the git output (086/D2)
  c.io.err(failText(r, rc(c, `commit task ${t.id}`)));
  return { sha: null, line: "" };
}

/** REQ-LOOP-020 `commit task <id>`, `commit plan <c>`, and `commit archive <c>` (070/D6, 070/D7, ADR-012). */
async function commitCommand(c: Ctx): Promise<number> {
  const what = (c.p.command ?? "").split(" ")[1]!;
  const input = arg(c, 0, what === "task" ? "a task ID" : "a change");
  noMore(c, 1);
  if (c.cfg.loop.commit !== "task") {
    if (c.json) print(c, { commit: null, off: true });
    else c.io.out("commit: off\n");
    return 0;
  }
  const g = await import("../git/commit.ts");
  let paths: string[];
  let message: string;
  const leftOut: string[] = [];
  if (what === "task") {
    const { findTask, evidenceRel } = await import("../tasks/tasks.ts");
    const t = findTask(c.root, c.data.entries, input);
    const rel = evidenceRel(t);
    if (!t.done || !existsSync(join(c.root, rel))) throw new UsageExit(`task ${t.id} has no evidence. Run ${rc(c, `task done ${t.id}`)} first.`);
    const ev = JSON.parse(readFileSync(join(c.root, rel), "utf8")) as { files?: Record<string, string>; diff?: string[] };
    paths = g.taskCommitPaths(c.root, ev, rel, t.entry.file);
    message = g.taskMessage(t.id, t.text, t.reqs, t.verify.command);
  } else {
    const { matchesChange } = await import("../index/scan.ts");
    const { readdirSync } = await import("node:fs");
    const dirOf = (base: string): string[] => (existsSync(join(c.root, base)) ? readdirSync(join(c.root, base)) : []);
    const changed = g.changedPaths(c.root);
    if (what === "plan") {
      const folder = dirOf("openspec/changes").find((f) => f !== "archive" && matchesChange(f, input));
      if (folder === undefined) throw new UsageExit(`no active change ${input}`);
      const keep = (p: string): boolean => p.startsWith(`openspec/changes/${folder}/`) || p.startsWith("decisions/") || p === ".ctx/handoff.md" || p === ".ctx/questions.json" || [".ctx/questions/", ".ctx/ran/"].some((d) => p.startsWith(d)); // REQ-LEARN-013
      paths = changed.filter(keep);
      // REQ-LOOP-020 the plan form names what it leaves out, like the archive form (086/D6)
      leftOut.push(...changed.filter((p) => !keep(p)));
      message = `plan: ${folder}\n`;
    } else {
      const strip = (f: string): string => f.replace(/^\d{4}-\d{2}-\d{2}-/, "");
      const archived = dirOf("openspec/changes/archive").find((f) => matchesChange(strip(f), input));
      if (archived === undefined) throw new UsageExit(`no archived change ${input}`);
      const keep = (p: string): boolean => ["openspec/", "decisions/", "docs/", ".ctx/"].some((d) => p.startsWith(d)) || p === "CHANGELOG.md" || p === "README.md";
      paths = changed.filter(keep);
      leftOut.push(...changed.filter((p) => !keep(p)));
      message = `archive: ${strip(archived)}\n`;
    }
  }
  const r = g.commitPaths(c.root, paths, message);
  // REQ-HND-008 a path that stays out of git is named like every other path that the commit does not hold
  leftOut.push(...(r.left ?? []));
  const sha = r.kind === "committed" ? r.sha : null;
  if (c.json) print(c, { commit: sha, left_out: leftOut });
  else {
    if (r.kind === "committed") c.io.out(`commit: ${r.sha.slice(0, 7)}\n`);
    else if (r.kind === "nothing") c.io.out("commit: nothing to commit\n");
    else if (r.kind === "no-git") c.io.out("commit: skipped (no git repository)\n");
    for (const p of leftOut) c.io.out(`left out: ${p}\n`);
  }
  if (r.kind === "failed") {
    c.io.err(g.failText(r, null)); // REQ-TASK-018
    return 1;
  }
  return 0;
}

/** The current task file, or null when it is absent or damaged. */
function readCurrent(root: string): { task?: string; verify?: unknown; base?: { head: string; files: Record<string, string> } } | null {
  const p = join(root, ".ctx/current.json");
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8")) as { task?: string; verify?: unknown; base?: { head: string; files: Record<string, string> } };
  } catch {
    return null;
  }
}

function clearCurrent(root: string, task: string): void {
  const p = join(root, ".ctx/current.json");
  if (!existsSync(p)) return;
  try {
    const cur = JSON.parse(readFileSync(p, "utf8")) as { task?: string };
    if (cur.task === task) rmSync(p);
  } catch {
    // a damaged current.json stays for the user to read
  }
}

// REQ-TASK-002 the footer of task start: the bundle size and its share of the spec text. bundle never prints it.
export function footer(n: number, m: number): string {
  const p = m > 0 ? Math.round((n / m) * 1000) / 10 : 0;
  return `-- bundle ${n} chars, ${p}% of ${m} chars of spec text\n`;
}

/** REQ-TASK-020 the text form of a reverify run. Strict mode: one fact per line. */
function reverifyText(r: import("../tasks/reverify.ts").ReverifyResult): string {
  const out: string[] = [];
  for (const i of r.integrity) out.push(`${i.finding.rule} ${i.finding.detail}`);
  if (r.outcome === "integrity") out.push("reverify: the evidence of a task is not valid. No Verify runs.");
  if (r.outcome === "input-unreadable") out.push(...r.paths.map((p) => `input-unreadable ${p}`), "reverify: a recorded file cannot be read. No Verify runs.");
  if (r.outcome === "nothing") out.push(r.selected.length ? "" : "reverify: nothing to run");
  for (const g of r.groups) {
    const ok = !g.timed_out && g.exit === 0 && g.refused === null;
    out.push(`${ok ? "pass" : "fail"} ${g.command}${g.cwd !== "." ? ` (cwd ${g.cwd})` : ""}: ${g.tasks.join(", ")}`);
    if (!ok) {
      if (g.tail) out.push(g.tail);
      out.push(g.timed_out ? "verify timed out" : g.refused ?? `exit ${g.exit ?? "none"}`);
    }
  }
  if (r.outcome === "verify-mutated") out.push(...r.paths.map((p) => `verify-mutated ${p}`), "reverify: a Verify changed a recorded file. No evidence changes.");
  if (r.outcome === "group-failed") out.push("reverify: a Verify failed. No evidence changes.");
  if (r.outcome === "ok") out.push(`reverify: ${r.groups.length} run(s), evidence written for ${r.written.length} task(s)`);
  return out.filter((l) => l !== "").map((l) => l + "\n").join("");
}
