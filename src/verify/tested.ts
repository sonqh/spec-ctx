// REQ-TASK-024 one Verify run, and whether the JUnit reports that it wrote show a test that ran (112/D2, 112/D3, 112/D4).
import { statSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import { readReport, reportFiles } from "./junit.ts";
import { runVerify, type RunResult } from "./run.ts";

export interface TestedRun extends RunResult {
  /** why a run with exit 0 still counts as a failed Verify, or null */
  refused: string | null;
  /** the project names reports, the run passed, and it wrote none of them */
  unreported: boolean;
}

/** 112/D3 what a write to a file changes, with no clock of our own */
function stamps(root: string, globs: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of reportFiles(root, globs)) {
    try {
      const st = statSync(join(root, f), { bigint: true });
      out.set(f, `${st.ino} ${st.size} ${st.mtimeNs} ${st.ctimeNs}`);
    } catch {
      // a report that goes away during the look is no report
    }
  }
  return out;
}

const names = (files: string[]): string => (files.length > 3 ? `${files.slice(0, 3).join(", ")} and ${files.length - 3} more` : files.join(", "));

/** REQ-TASK-024 the cause for the reports of one run, or null. No report gives null, so the exit code decides alone. */
export function refusal(root: string, files: string[]): string | null {
  if (!files.length) return null;
  const reports = files.map((f) => readReport(root, f));
  const bad = reports.find((r) => r.error !== null);
  if (bad) return `the report ${bad.file} cannot be read: ${bad.error}`;
  const tests = reports.flatMap((r) => r.tests);
  if (tests.some((t) => t.state !== "skipped")) return null;
  if (!tests.length) return `no test ran, see ${names(files)}`;
  return `${tests.length === 1 ? "the only test" : `all ${tests.length} tests`} skipped, see ${names(files)}`;
}

/** Run a Verify command. With `[verify] junit`, look at the reports before and after it. */
export async function runTested(root: string, cfg: Config, command: string, dir: string): Promise<TestedRun> {
  const globs = cfg.verify.junit;
  const before = stamps(root, globs);
  const r = await runVerify(command, dir, cfg.verify.timeout_s);
  if (!globs.length || r.exit !== 0) return { ...r, refused: null, unreported: false };
  const written = [...stamps(root, globs)].filter(([f, s]) => before.get(f) !== s).map(([f]) => f);
  return { ...r, refused: refusal(root, written), unreported: !written.length };
}

/** The tail of a refused run ends with a line that `next` quotes as the reason (REQ-LOOP-006). */
export const withCause = (tail: string, refused: string | null): string => (refused === null ? tail : `${tail ? `${tail}\n` : ""}fail: ${refused}`);
