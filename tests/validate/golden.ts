// REQ-CHK-014 the loader and the compare of the validate goldens. It reads saved files and starts no process.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const FIXTURES = join(import.meta.dirname, "..", "fixtures", "validate");

export interface Issue {
  level: "ERROR" | "WARNING" | "INFO";
  path: string;
  message: string;
  line?: number;
}
export interface Item {
  id: string;
  type: "spec" | "change";
  valid: boolean;
  issues: Issue[];
}
export interface Golden {
  name: string;
  dir: string;
  exit: number;
  items: Item[];
}

/** Every fixture repo that has a saved expected.json, in name order. */
export function loadGoldens(): Golden[] {
  return readdirSync(FIXTURES)
    .filter((n) => statSync(join(FIXTURES, n)).isDirectory() && existsSync(join(FIXTURES, n, "expected.json")))
    .sort()
    .map((name) => {
      const j = JSON.parse(readFileSync(join(FIXTURES, name, "expected.json"), "utf8")) as { exit: number; items: Item[] };
      return { name, dir: join(FIXTURES, name), exit: j.exit, items: j.items };
    });
}

export function loadRules(): Record<string, { fail: string[]; pass: string[] }> {
  return JSON.parse(readFileSync(join(FIXTURES, "rules.json"), "utf8")) as Record<string, { fail: string[]; pass: string[] }>;
}

const LEVELS = { ERROR: 0, WARNING: 1, INFO: 2 } as const;
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** D2 the issues that the compare reads: ERROR and WARNING, as path, level, and message, sorted by path, level, message. */
export function normalizeIssues(issues: Issue[]): { path: string; level: string; message: string }[] {
  return issues
    .filter((i) => i.level !== "INFO")
    .map((i) => ({ path: i.path, level: i.level, message: i.message }))
    .sort((a, b) => cmp(a.path, b.path) || LEVELS[a.level as "ERROR"] - LEVELS[b.level as "ERROR"] || cmp(a.message, b.message));
}

/** D2 the items as the compare reads them: id, type, valid, and the normalized issues. Items sort by type and id. */
export function normalizeItems(items: Item[]): { id: string; type: string; valid: boolean; issues: ReturnType<typeof normalizeIssues> }[] {
  return items
    .map((i) => ({ id: i.id, type: i.type, valid: i.valid, issues: normalizeIssues(i.issues) }))
    .sort((a, b) => cmp(a.type, b.type) || cmp(a.id, b.id));
}
