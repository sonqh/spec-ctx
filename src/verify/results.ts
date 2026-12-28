// REQ-VER-020 the table of `specctx results`: each requirement, its scenarios, and their states from the JUnit reports.
import { statSync } from "node:fs";
import { join } from "node:path";
import type { Config } from "../config.ts";
import { changeRules } from "../index/changepath.ts";
import { canon, ownChangeFirst, tier } from "../index/canonical.ts";
import { changeKey, resolveChange, scanner, walk } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { cmpStr } from "../util/pystr.ts";
import { readReport, reportFiles, reportMatcher, worst, type TestState } from "./junit.ts";

export interface ScenarioTest {
  name: string;
  report: string;
  state: TestState;
}

export interface ScenarioRow {
  id: string;
  title: string;
  state: TestState | "no result";
  /** a report that gave a result is older than the code or the tests */
  old: boolean;
  tests: ScenarioTest[];
}

export interface Results {
  requirements: { id: string; title: string; scenarios: ScenarioRow[] }[];
  /** `newer`: a code or test file that changed after the report, or null */
  reports: { file: string; tests: number; error: string | null; newer: string | null }[];
  totals: Record<TestState | "no result", number>;
  /** requirements of the change that the specs no longer hold */
  gone: string[];
}

/** The requirements that the input names, and the entries as its change sees them. Null when nothing has that name. */
function select(cfg: Config, entries: Entry[], input: string | undefined): { reqs: Entry[]; ids: Map<string, Entry>; gone: string[] } | null {
  // an archived version is history, so only a main spec or an active change gives a row
  const live = (m: Map<string, Entry>): Entry[] => [...m.values()].filter((e) => e.kind === "req" && tier(e) !== 2);
  const ids = canon(entries);
  if (input === undefined) return { reqs: live(ids), ids, gone: [] };
  const id = input.replace(/^SCN-(.+)-\d+$/, "REQ-$1");
  if (ids.has(input) && ids.get(id)?.kind === "req") return { reqs: live(ids).filter((e) => e.id === id), ids, gone: live(ids).some((e) => e.id === id) ? [] : [id] };
  const folder = resolveChange(entries, input);
  if (folder === undefined) return null;
  const view = canon(ownChangeFirst(entries, [`change/${changeKey(folder)}`], changeRules(cfg.scan.changes)));
  const own = new Set(entries.filter((e) => e.kind === "req" && e.change === folder).map((e) => e.id));
  const reqs = live(view).filter((e) => own.has(e.id));
  const have = new Set(reqs.map((e) => e.id));
  return { reqs, ids: view, gone: [...own].filter((r) => !have.has(r)).sort(cmpStr) };
}

const mtime = (root: string, file: string): number => {
  try {
    return statSync(join(root, file)).mtimeMs;
  } catch {
    // a file that is gone has no time
    return 0;
  }
};

/** REQ-VER-020 the whole table, or null for an unknown input. It reads files only. */
export function resultsOf(root: string, cfg: Config, entries: Entry[], input?: string): Results | null {
  const sel = select(cfg, entries, input);
  if (!sel) return null;
  const isReport = reportMatcher(cfg.verify.junit);
  let newest = { file: "", ms: 0 };
  for (const f of walk(scanner(root, cfg))) {
    if (f.kind !== "src" || isReport(f.path)) continue;
    const ms = mtime(root, f.path);
    if (ms > newest.ms) newest = { file: f.path, ms };
  }
  const byScenario = new Map<string, ScenarioTest[]>();
  const old = new Set<string>();
  const reports = reportFiles(root, cfg.verify.junit).map((file) => {
    // the time comes first, so a report that a run rewrites now never looks newer than what we read
    const newer = newest.ms > mtime(root, file) ? newest.file : null;
    const r = readReport(root, file);
    if (newer) old.add(file);
    for (const t of r.tests) {
      for (const id of t.scenarios) {
        if (!byScenario.has(id)) byScenario.set(id, []);
        byScenario.get(id)!.push({ name: t.name, report: file, state: t.state });
      }
    }
    return { file, tests: r.tests.length, error: r.error, newer };
  });
  const totals: Results["totals"] = { passed: 0, failed: 0, skipped: 0, "no result": 0 };
  const requirements = sel.reqs.sort((a, b) => cmpStr(a.id, b.id)).map((e) => ({
    id: e.id,
    title: e.title,
    scenarios: (e.scenarios ?? []).map((id): ScenarioRow => {
      const tests = byScenario.get(id) ?? [];
      const state = worst(tests.map((t) => t.state)) ?? "no result";
      totals[state]++;
      return { id, title: sel.ids.get(id)?.title ?? "", state, old: tests.some((t) => old.has(t.report)), tests };
    }),
  }));
  return { requirements, reports, totals, gone: sel.gone };
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** REQ-VER-020 the text form */
export function resultsLines(r: Results, globs: readonly string[]): string[] {
  const out: string[] = [];
  const rows = r.requirements.flatMap((q) => q.scenarios);
  const width = Math.max(0, ...rows.map((s) => s.id.length));
  for (const q of r.requirements) {
    out.push(`${q.id}  ${q.title}`);
    if (!q.scenarios.length) out.push("  no scenario");
    for (const s of q.scenarios) out.push(`  ${s.id.padEnd(width)}  ${s.state.padEnd(9)}  ${s.title}${s.old ? "  (old report)" : ""}`);
  }
  for (const id of r.gone) out.push(`${id}  no longer in the specs`);
  const t = r.totals;
  out.push(`${plural(rows.length, "scenario")}: ${t.passed} passed, ${t.failed} failed, ${t.skipped} skipped, ${t["no result"]} with no result`);
  for (const p of r.reports) {
    if (p.error !== null) out.push(`report: ${p.file}  cannot be read: ${p.error}`);
    else out.push(`report: ${p.file}  ${plural(p.tests, "test")}${p.newer ? `  old, ${p.newer} is newer` : ""}`);
  }
  if (!r.reports.length) out.push(`no report matches ${globs.join(", ")}. Run the tests first.`);
  return out;
}
