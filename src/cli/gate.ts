// REQ-LOOP-011 REQ-STAT-005 REQ-CLI-009 REQ-CLI-004 specctx gate: check, the baseline against the merge base, both linters, the opt in upstream validate, spec length. Stops at the first failure.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import type { Io } from "../main.ts";

// REQ-CHK-012 the walk and the length rule moved out, so check reads them with no import of the gate (069/D6)
export { markdownFiles } from "../util/markdown.ts";
export { MAX_REQUIREMENT_CHARS, longRequirements, requirementText } from "../check/length.ts";
import { longRequirements } from "../check/length.ts";

export interface GateOpts {
  strict: boolean;
  markdown: string;
  /** With --json the lint detail is not cut at LINT_DETAIL_CAP. */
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

/** REQ-STAT-005 the gate steps in order. The log names the step that failed. */
/** REQ-CLI-004 the lint detail stops here unless --json asks for every line. */
export const LINT_DETAIL_CAP = 50;

export const GATE_STEPS = ["check", "baseline", "lint tells", "lint ste", "validate", "spec-length"] as const;
/** REQ-DIST-022 `upstream` joins the log only when it runs, so GATE_STEPS keeps its six names. */
type Step = (typeof GATE_STEPS)[number] | "upstream";

/** REQ-STAT-005 one JSON line per gate run, after the last step or at the first failure. */
export function appendGateLog(root: string, line: { at: string; ok: boolean; failed_step: string | null; duration_s: number; steps: string[]; strict: boolean }): void {
  mkdirSync(join(root, ".ctx"), { recursive: true });
  const sorted = { at: line.at, duration_s: line.duration_s, failed_step: line.failed_step, ok: line.ok, steps: line.steps, strict: line.strict };
  appendFileSync(join(root, GATE_LOG), JSON.stringify(sorted) + "\n");
}

export async function runGate(root: string, o: GateOpts, io: Io): Promise<number> {
  const start = Date.now();
  const ran: Step[] = [];
  const r = await gateSteps(root, o, io, ran);
  const { isoNow } = await import("../util/time.ts");
  appendGateLog(root, { at: isoNow(), ok: r === null, failed_step: r, duration_s: Math.round((Date.now() - start) / 1000), steps: [...ran], strict: o.strict });
  return r === null ? 0 : 1;
}

/** The gate steps. Returns null when every step passed, else the name of the failed step. */
async function gateSteps(root: string, o: GateOpts, io: Io, ran: Step[]): Promise<Step | null> {
  // gate 1: build and check
  ran.push("check");
  const c = await o.check();
  if (c.code !== 0) {
    io.out("check: fail\n" + c.out);
    return "check";
  }
  io.out(`check: ok${o.strict ? " (strict)" : ""}\n`);

  // gate 2: REQ-ADOPT-008 the baseline may not gain entries against the merge base (020/D1 to D4)
  ran.push("baseline");
  const b = await baselineStep(root, o);
  io.out(b.text);
  if (!b.ok) return "baseline";

  // gate 3: REQ-LINT-003 both linters of this package on the markdown globs. No python3.
  // REQ-ADOPT-007 the step fails only on a count above its baseline line.
  const { lintCounts, lintRises } = await import("../lint/counts.ts");
  const { readBaseline } = await import("../baseline/baseline.ts");
  ran.push("lint tells", "lint ste");
  const { counts, files } = lintCounts(root, o.markdown);
  const base = readBaseline(root);
  const rises = lintRises(counts, base);
  const baselined = [...base ?? []].filter((l) => l.startsWith("lint ")).length;
  if (rises.length) {
    const newFindings = rises.reduce((a, r) => a + r.current - r.baseline, 0);
    const inFiles = new Set(rises.map((r) => r.key.split(" ")[1])).size;
    const lines = rises.map((r) => `${r.key.slice(5).replace(" ", "  ")}  ${r.current} (baseline ${r.baseline})`);
    const shown = o.json ? lines : lines.slice(0, LINT_DETAIL_CAP);
    const more = lines.length - shown.length;
    io.out(`linters: fail, ${newFindings} new finding(s) in ${inFiles} file(s)\n` + shown.map((l) => l + "\n").join("") + (more ? `... ${more} more line(s)\n` : ""));
    return rises.some((r) => r.key.includes(" tells:")) ? "lint tells" : "lint ste";
  }
  io.out(`linters: ok (${files} file(s)${baselined ? `, ${baselined} baselined` : ""})\n`);

  ran.push("validate");
  // gate 4: REQ-CLI-004 the native validator. It starts no OpenSpec process. The opt in upstream step follows it (082/D2).
  // In strict mode the check step ran it already and failed on any finding, so this step runs no second pass.
  if (!o.strict) {
    const bad = await validateErrors(root);
    if (bad.length) {
      io.out("validate: fail\n" + bad.map((f) => `${f.file}:${f.line}  ${f.rule}  ${f.id}  ${f.detail}\n`).join(""));
      return "validate";
    }
  }
  io.out(`validate: ok${o.strict ? " (strict)" : ""}\n`);

  // gate 4b: REQ-DIST-022 REQ-DIST-023 the opt in upstream validate. It runs only when every native step before it passed (082/D2).
  if (o.upstream) {
    ran.push("upstream");
    const { upstreamStep } = await import("./upstream.ts");
    const u = upstreamStep(root, o.upstream, o.strict);
    io.out(u.text);
    if (!u.ok) return "upstream";
  }

  ran.push("spec-length");
  // gate 5: the length of every requirement in the deltas of active changes
  const long = longRequirements(root);
  if (long.length) {
    io.out(long.map((l) => `spec-length: fail ${l.id} ${l.chars} chars\n`).join(""));
    return "spec-length";
  }
  io.out("spec-length: ok\n");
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
async function baselineStep(root: string, o: GateOpts): Promise<{ ok: boolean; text: string }> {
  const { baseAtMergeBase, headSubjects, isBaselineSubject, newEntries } = await import("../baseline/ratchet.ts");
  const { readBaseline } = await import("../baseline/baseline.ts");
  const subjects = o.baselineSubject !== undefined ? [o.baselineSubject] : headSubjects(root);
  if (subjects.some(isBaselineSubject)) return { ok: true, text: "baseline: ok (baseline: commit)\n" };
  const base = baseAtMergeBase(root, o.base);
  if ("skip" in base) return { ok: true, text: `baseline: skipped (${base.skip})\n` };
  const current = [...readBaseline(root) ?? []];
  const fresh = newEntries(current, base.lines);
  if (!fresh.length) return { ok: true, text: "baseline: ok\n" };
  const shown = o.json ? fresh : fresh.slice(0, LINT_DETAIL_CAP);
  const more = fresh.length - shown.length;
  return {
    ok: false,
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
  const finish = (ok: boolean): number => {
    appendGateLog(root, { at: isoNow(), ok, failed_step: ok ? null : "rerun", duration_s: Math.round((Date.now() - start) / 1000), steps: ["rerun"], strict: o.strict });
    return ok ? 0 : 1;
  };
  // REQ-VER-013 a zero base passes and a base that this clone lacks fails, before any merge base (042/D3)
  const { baseProblem } = await import("../gate/rerun.ts");
  const bp = baseProblem(root, o.base);
  if (bp) {
    io.out(o.json ? dumps({ base: o.base, ...(bp.ok ? { warning: bp.line } : { error: bp.line }), merge_base: null, ok: bp.ok, tasks: [] }) + "\n" : bp.line + "\n");
    return finish(bp.ok);
  }
  const { data } = loadIndex(root, cfg);
  const closed = closedTasks(root, o.base, data.entries, scanner(root, cfg).taskRe);
  if (!closed.ok) {
    io.out(o.json ? dumps({ base: o.base, error: closed.line, merge_base: null, ok: false, tasks: [] }) + "\n" : closed.line + "\n");
    return finish(false);
  }
  // REQ-VER-010 a merge base at HEAD compares nothing. Say so and pass (041/D4).
  const { headSha, HEAD_BASE_LINE } = await import("../gate/rerun.ts");
  if (closed.mergeBase === headSha(root)) {
    io.out(o.json ? dumps({ base: o.base, merge_base: closed.mergeBase, ok: true, tasks: [], warning: HEAD_BASE_LINE }) + "\n" : HEAD_BASE_LINE + "\n");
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
    io.out(dumps({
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
    if (!lines.length) io.out("rerun: no closed tasks\n");
    for (const l of lines) {
      if (l.report) io.out(l.report);
      else io.out(`${l.id}: ${l.status}${l.detail ? ` (${l.detail})` : ""}\n`);
    }
    if (lines.length) io.out(`rerun: ${lines.length} task(s), ${failed.length} failure(s)\n`);
  }
  return finish(ok);
}
