// REQ-ADOPT-005 REQ-CHK-002 the baseline ratchet in .ctx/baseline.json: sorted "rule id" pairs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Finding } from "../check/check.ts";
import { cmpStr } from "../util/pystr.ts";

export const BASELINE_PATH = ".ctx/baseline.json";
export const BASELINE_RULES = ["uncovered", "scenario-untested", "done-without-evidence", "manual-evidence", "task-without-req", "task-without-verify", "weak-verify", "verify-misses-req", "missing-id", "invalid-spec", "placeholder-purpose", "duplicate-task-id"];

/**
 * REQ-ADOPT-005 a missing-id finding has no ID. Its key carries the file and the header title.
 * REQ-CHK-018 an invalid-spec finding has no own ID. Its key carries the file and the detail (073/D5).
 */
export const findingKey = (f: Pick<Finding, "rule" | "id" | "file" | "detail">): string =>
  f.rule === "missing-id" ? `${f.rule} ${f.file} ${f.id}` : f.rule === "invalid-spec" ? `${f.rule} ${f.file} ${f.detail ?? ""}` : `${f.rule} ${f.id}`;
const key = findingKey;
/**
 * A warning line reads "manual-evidence <task>" or "weak-verify <task> <file>:<line>".
 * REQ-ADOPT-005 the key keeps the rule and the task, so a weak-verify warning matches its strict finding (028/D10).
 */
const warningKey = (w: string): string => w.split(" ").slice(0, 2).join(" ");

/** REQ-ADOPT-005 a `lint <file> <rule> <count>` line of an older release. It is no debt, and only prune reads it (113/D3). */
export const isLintLine = (line: string): boolean => line.startsWith("lint ");

/** The entries that count as debt, or null with no file. */
export function readBaseline(root: string): Set<string> | null {
  const lines = readLines(root);
  return lines && new Set([...lines].filter((l) => !isLintLine(l)));
}

function readLines(root: string): Set<string> | null {
  const p = join(root, BASELINE_PATH);
  if (!existsSync(p)) return null;
  const v = JSON.parse(readFileSync(p, "utf8")) as unknown;
  if (!Array.isArray(v) || !v.every((x) => typeof x === "string")) throw new Error(`${BASELINE_PATH} must be a JSON list of "rule id" strings`);
  return new Set(v as string[]);
}

function save(root: string, entries: Iterable<string>): string[] {
  const list = [...new Set(entries)].sort(cmpStr);
  mkdirSync(join(root, ".ctx"), { recursive: true });
  writeFileSync(join(root, BASELINE_PATH), JSON.stringify(list, null, 2) + "\n");
  return list;
}

/** The current debt that the baseline may hold: strict findings and warnings of the listed rules. */
export function debt(findings: Finding[], warnings: string[]): string[] {
  const out = findings.filter((f) => BASELINE_RULES.includes(f.rule)).map((f) => key(f));
  for (const w of warnings) if (BASELINE_RULES.includes(w.split(" ")[0]!)) out.push(warningKey(w));
  return out;
}

export function writeBaseline(root: string, findings: Finding[], warnings: string[]): string[] {
  return save(root, debt(findings, warnings));
}

/** REQ-ADOPT-005 drop entries that no longer fire, and old lint lines. Returns the number dropped. */
export function pruneBaseline(root: string, findings: Finding[], warnings: string[]): number {
  const cur = readLines(root);
  if (!cur) return 0;
  const live = new Set(debt(findings, warnings));
  const kept = [...cur].filter((e) => live.has(e));
  save(root, kept);
  return cur.size - kept.length;
}

export interface Filtered {
  findings: Finding[];
  warnings: string[];
  baselined: number;
}

/** REQ-CHK-002 a finding or warning in the baseline leaves the output and counts as baselined. */
export function applyBaseline(root: string, findings: Finding[], warnings: string[]): Filtered {
  const base = readBaseline(root);
  if (!base) return { findings, warnings, baselined: 0 };
  let n = 0;
  const f2 = findings.filter((f) => {
    const hit = base.has(key(f));
    if (hit) n++;
    return !hit;
  });
  const w2 = warnings.filter((w) => {
    const hit = base.has(warningKey(w));
    if (hit) n++;
    return !hit;
  });
  return { findings: f2, warnings: w2, baselined: n };
}
