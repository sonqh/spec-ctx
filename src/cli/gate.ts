// REQ-LOOP-011 REQ-CLI-020 REQ-CLI-021 REQ-CLI-009 REQ-CLI-004 specctx gate: check, the baseline against the merge base, the native validate, the opt in upstream validate, spec length. Stops at the first failure.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import type { Io } from "../main.ts";

// REQ-CHK-012 the walk and the length rule moved out, so check reads them with no import of the gate (069/D6)
export { markdownFiles } from "../util/markdown.ts";
export { MAX_REQUIREMENT_CHARS, longRequirements, requirementText } from "../check/length.ts";
import { longRequirements } from "../check/length.ts";

export interface GateOpts {
  strict: boolean;
  /** REQ-CLI-021 one JSON object in place of the text. The detail of the baseline step is not cut at DETAIL_CAP then. */
  json?: boolean;
  /** REQ-ADOPT-008 the ref whose merge base with HEAD holds the baseline to compare with, from [gate] base (020/D2). */
  base: string;
  /** REQ-ADOPT-008 the commit subject to test for `baseline:`. Absent, the step reads git (020/D4). */
  baselineSubject?: string;
  /** REQ-DIST-022 the opt in upstream validate, or null when it is off. */
  upstream?: import("./upstream.ts").Upstream | null;
  check: () => Promise<{ code: number; out: string }>;
}

export const GATE_LOG = ".ctx/gate-log.jsonl";

/** REQ-ADOPT-008 the detail of the baseline step stops here unless --json asks for every line. */
export const DETAIL_CAP = 50;

/** REQ-CLI-020 the gate steps in order. The log names the step that failed. */
export const GATE_STEPS = ["check", "baseline", "validate", "spec-length"] as const;
/** REQ-DIST-022 `upstream` joins the log only when it runs, so GATE_STEPS keeps its four names. */
type Step = (typeof GATE_STEPS)[number] | "upstream";

/** REQ-CLI-020 one JSON line per gate run, after the last step or at the first failure. */
export function appendGateLog(root: string, line: { at: string; ok: boolean; failed_step: string | null; duration_s: number; steps: string[]; strict: boolean }): void {
  mkdirSync(join(root, ".ctx"), { recursive: true });
  const sorted = { at: line.at, duration_s: line.duration_s, failed_step: line.failed_step, ok: line.ok, steps: line.steps, strict: line.strict };
  appendFileSync(join(root, GATE_LOG), JSON.stringify(sorted) + "\n");
}

/** REQ-CLI-021 one step of `gate --json`. `lines` holds the text of the step without --json. */
interface StepReport {
  name: Step;
  state: "ok" | "skipped" | "fail";
  lines: string[];
}

export async function runGate(root: string, o: GateOpts, io: Io): Promise<number> {
  const start = Date.now();
  const ran: Step[] = [];
  const steps: StepReport[] = [];
  const report: Report = (name, state, text) => {
    if (o.json) steps.push({ name, state, lines: text.replace(/\x1b\[\d+m/g, "").replace(/\n$/, "").split("\n") });
    else io.out(text);
  };
  const r = await gateSteps(root, o, report, ran);
  const { isoNow } = await import("../util/time.ts");
  appendGateLog(root, { at: isoNow(), ok: r === null, failed_step: r, duration_s: Math.round((Date.now() - start) / 1000), steps: [...ran], strict: o.strict });
  // the document comes after the log line, so a failed write leaves stdout empty
  if (o.json) io.out((await import("../util/json.ts")).dumps({ failed_step: r, ok: r === null, steps, strict: o.strict }) + "\n");
  return r === null ? 0 : 1;
}

type Report = (name: Step, state: StepReport["state"], text: string) => void;

/** The gate steps. Returns null when every step passed, else the name of the failed step. */
async function gateSteps(root: string, o: GateOpts, report: Report, ran: Step[]): Promise<Step | null> {
  // gate 1: build and check
  ran.push("check");
  const c = await o.check();
  if (c.code !== 0) {
    report("check", "fail", "check: fail\n" + c.out);
    return "check";
  }
  report("check", "ok", `check: ok${o.strict ? " (strict)" : ""}\n`);

  // gate 2: REQ-ADOPT-008 the baseline may not gain entries against the merge base (020/D1 to D4)
  ran.push("baseline");
  const b = await baselineStep(root, o);
  report("baseline", b.state, b.text);
  if (b.state === "fail") return "baseline";

  ran.push("validate");
  // gate 3: REQ-CLI-004 the native validator. It starts no OpenSpec process. The opt in upstream step follows it (082/D2).
  // In strict mode the check step ran it already and failed on any finding, so this step runs no second pass.
  if (!o.strict) {
    const bad = await validateErrors(root);
    if (bad.length) {
      report("validate", "fail", "validate: fail\n" + bad.map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.id}  ${f.detail}\n`).join(""));
      return "validate";
    }
  }
  report("validate", "ok", `validate: ok${o.strict ? " (strict)" : ""}\n`);

  // gate 3b: REQ-DIST-022 REQ-DIST-023 the opt in upstream validate. It runs only when every native step before it passed (082/D2).
  if (o.upstream) {
    ran.push("upstream");
    const { upstreamStep } = await import("./upstream.ts");
    const u = upstreamStep(root, o.upstream, o.strict);
    report("upstream", u.ok ? "ok" : "fail", u.text);
    if (!u.ok) return "upstream";
  }

  ran.push("spec-length");
  // gate 4: the length of every requirement in the deltas of active changes
  const long = longRequirements(root);
  if (long.length) {
    report("spec-length", "fail", long.map((l) => `spec-length: fail ${l.id} ${l.chars} chars\n`).join(""));
    return "spec-length";
  }
  report("spec-length", "ok", "spec-length: ok\n");
  return null;
}

/** REQ-CLI-004 the ERROR findings of the native validator that the baseline does not hold, for the gate without --strict. */
async function validateErrors(root: string): Promise<import("../check/check.ts").Finding[]> {
  const { validatorFindings } = await import("../validate/findings.ts");
  const { applyBaseline } = await import("../baseline/baseline.ts");
  const errors = validatorFindings(root).filter((l) => l.level === "ERROR").map((l) => l.finding);
  return applyBaseline(root, errors, []).findings;
}

/** REQ-ADOPT-008 the baseline step: skipped, ok, or fail with the new entries (020/D3). */
async function baselineStep(root: string, o: GateOpts): Promise<Pick<StepReport, "state"> & { text: string }> {
  const { baseAtMergeBase, headSubjects, isBaselineSubject, newEntries } = await import("../baseline/ratchet.ts");
  const { readBaseline } = await import("../baseline/baseline.ts");
  const subjects = o.baselineSubject !== undefined ? [o.baselineSubject] : headSubjects(root);
  if (subjects.some(isBaselineSubject)) return { state: "ok", text: "baseline: ok (baseline: commit)\n" };
  const base = baseAtMergeBase(root, o.base);
  if ("skip" in base) return { state: "skipped", text: `baseline: skipped (${base.skip})\n` };
  const current = [...readBaseline(root) ?? []];
  const fresh = newEntries(current, base.lines);
  if (!fresh.length) return { state: "ok", text: "baseline: ok\n" };
  const shown = o.json ? fresh : fresh.slice(0, DETAIL_CAP);
  const more = fresh.length - shown.length;
  return {
    state: "fail",
    text: `baseline: fail, ${fresh.length} new entr${fresh.length === 1 ? "y" : "ies"}\n` + shown.map((l) => l + "\n").join("") + (more ? `... ${more} more line(s)\n` : ""),
  };
}

export interface RerunOpts {
  strict: boolean;
  base: string;
  json: boolean;
}

/** REQ-CLI-009 the recursion guard: a rerun that a rerun started stops at once. */
export const RERUN_GUARD = "SPECCTX_RERUN";

interface RerunLine {
  id: string;
  status: string;
  kind: "ok" | "warn" | "fail";
  file: string;
  line: number;
  evidence: string;
  expected_exit?: number | null;
  actual_exit?: number | null;
  timed_out?: boolean;
  detail?: string;
  report?: string;
}

/**
 * REQ-CLI-009 REQ-VER-005 REQ-VER-006 REQ-VER-007 `gate --rerun`. It runs the Verify command of each task that the range
 * closed, one group at a time, and compares the exit code with the evidence. It writes no evidence.
 */
export async function runRerun(root: string, cfg: import("../config.ts").Config, o: RerunOpts, io: Io): Promise<number> {
  if (process.env[RERUN_GUARD]) {
    io.out(o.json ? JSON.stringify({ ok: true, skipped: `${RERUN_GUARD} is set` }) + "\n" : `rerun: skipped, ${RERUN_GUARD} is set\n`);
    return 0;
  }
  const start = Date.now();
  const { dumps } = await import("../util/json.ts");
  const { loadIndex } = await import("../index/build.ts");
  const { scanner } = await import("../index/scan.ts");
  const { closedTasks, compare, groupRuns, judge, formatMismatch } = await import("../gate/rerun.ts");
  const { isWeakVerify, parseVerify } = await import("../verify/parse.ts");
  const { evidenceRel } = await import("../tasks/tasks.ts");
  const { runVerify } = await import("../verify/run.ts");
  const { isoNow } = await import("../util/time.ts");
  // REQ-CLI-021 the document comes after the log line, so a failed write leaves stdout empty
  let doc = "";
  const say = (text: string): void => {
    if (o.json) doc += text;
    else io.out(text);
  };
  const finish = (ok: boolean): number => {
    appendGateLog(root, { at: isoNow(), ok, failed_step: ok ? null : "rerun", duration_s: Math.round((Date.now() - start) / 1000), steps: ["rerun"], strict: o.strict });
    if (doc) io.out(doc);
    return ok ? 0 : 1;
  };
  // REQ-VER-013 a zero base passes and a base that this clone lacks fails, before any merge base (042/D3)
  const { baseProblem } = await import("../gate/rerun.ts");
  const bp = baseProblem(root, o.base);
  if (bp) {
    say(o.json ? dumps({ base: o.base, ...(bp.ok ? { warning: bp.line } : { error: bp.line }), merge_base: null, ok: bp.ok, tasks: [] }) + "\n" : bp.line + "\n");
    return finish(bp.ok);
  }
  const { data } = loadIndex(root, cfg);
  const closed = closedTasks(root, o.base, data.entries, scanner(root, cfg).taskRe);
  if (!closed.ok) {
    say(o.json ? dumps({ base: o.base, error: closed.line, merge_base: null, ok: false, tasks: [] }) + "\n" : closed.line + "\n");
    return finish(false);
  }
  // REQ-VER-010 a merge base at HEAD compares nothing. Say so and pass (041/D4).
  const { headSha, HEAD_BASE_LINE } = await import("../gate/rerun.ts");
  if (closed.mergeBase === headSha(root)) {
    say(o.json ? dumps({ base: o.base, merge_base: closed.mergeBase, ok: true, tasks: [], warning: HEAD_BASE_LINE }) + "\n" : HEAD_BASE_LINE + "\n");
    return finish(true);
  }
  const lines: RerunLine[] = [];
  const pending: { id: string; command: string; cwd: string; expected: number | null; line: RerunLine }[] = [];
  for (const e of closed.tasks) {
    const evPath = evidenceRel(e);
    let ev: import("../gate/rerun.ts").EvidenceView | null = null;
    try {
      const j = JSON.parse(readFileSync(join(root, evPath), "utf8")) as { kind: "command" | "manual"; verify?: { command?: string | null; exit?: number | null }; cwd?: string };
      ev = { kind: j.kind, command: j.verify?.command ?? null, exit: j.verify?.exit ?? null, ...(j.cwd !== undefined ? { cwd: j.cwd } : {}) };
    } catch {
      ev = null;
    }
    const tl = readFileSync(join(root, e.file), "utf8").split(/\r?\n/)[e.line - 1] ?? "";
    const spec = parseVerify(tl);
    const v = compare({ command: spec.command, ...(spec.cwd !== undefined ? { cwd: spec.cwd } : {}) }, ev, o.strict, isWeakVerify);
    const base: RerunLine = { id: e.id, status: "", kind: "ok", file: e.file, line: e.line, evidence: evPath };
    if (v.act === "warn") lines.push({ ...base, status: "warn manual", kind: "warn" });
    else if (v.act === "fail") lines.push({ ...base, status: v.kind, kind: "fail", ...(v.detail ? { detail: v.detail } : {}) });
    else {
      const l = { ...base, status: "ok" };
      lines.push(l);
      pending.push({ id: e.id, command: v.command, cwd: v.cwd, expected: v.expected, line: l });
    }
  }
  // REQ-VER-007 one run per frozen command and cwd. Groups run one at a time.
  const env = { ...process.env, CI: "1", [RERUN_GUARD]: "1" };
  for (const g of groupRuns(pending)) {
    const dir = resolve(root, g.cwd);
    let out: { exit: number | null; timedOut: boolean; output: string };
    if (dir !== resolve(root) && !dir.startsWith(resolve(root) + sep)) out = { exit: null, timedOut: false, output: `cwd ${g.cwd} is outside the project root\n` };
    // REQ-VER-009 a missing cwd and a spawn error are a mismatch of the group, not a crash (041/D3)
    else if (!existsSync(dir)) out = { exit: null, timedOut: false, output: `cwd does not exist: ${g.cwd}\n` };
    else {
      try {
        const r = await runVerify(g.command, dir, cfg.verify.timeout_s, env);
        out = { exit: r.exit, timedOut: r.timedOut, output: r.output };
      } catch (e) {
        out = { exit: null, timedOut: false, output: `spawn failed: ${e instanceof Error ? e.message : String(e)}\n` };
      }
    }
    for (const m of g.members) {
      if (judge(m.expected, out) === "ok") continue;
      m.line.status = "mismatch";
      m.line.kind = "fail";
      m.line.expected_exit = m.expected;
      m.line.actual_exit = out.exit;
      m.line.timed_out = out.timedOut;
      if (out.exit === null && !out.timedOut) m.line.detail = out.output.trim().split("\n")[0] ?? "";
      m.line.report = formatMismatch({ id: m.id, file: m.line.file, line: m.line.line, evidence: m.line.evidence, expected: m.expected, outcome: out, command: g.command, cwd: g.cwd, timeoutS: cfg.verify.timeout_s });
    }
  }
  const failed = lines.filter((l) => l.kind === "fail");
  const ok = failed.length === 0;
  if (o.json) {
    say(dumps({
      base: o.base,
      merge_base: closed.mergeBase,
      ok,
      tasks: lines.map((l) => {
        const { report, ...rest } = l;
        void report;
        return rest;
      }),
    }) + "\n");
  } else {
    if (!lines.length) say("rerun: no closed tasks\n");
    for (const l of lines) {
      if (l.report) say(l.report);
      else say(`${l.id}: ${l.status}${l.detail ? ` (${l.detail})` : ""}\n`);
    }
    if (lines.length) say(`rerun: ${lines.length} task(s), ${failed.length} failure(s)\n`);
  }
  return finish(ok);
}
