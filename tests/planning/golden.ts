// REQ-CLI-017 REQ-LOOP-023 the loader of the planning goldens. It reads saved files and starts no process.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const FIXTURES = join(import.meta.dirname, "..", "fixtures", "planning");

export interface PlanGolden {
  name: string;
  dir: string;
  kind: "new" | "status";
  change: string;
  exit: number;
  error: string;
  /** new: every file (text) and folder (null) under openspec/ after the run, with the date as DATE. */
  tree?: Record<string, string | null>;
  isPlanningComplete?: boolean;
  nextSteps?: string[];
  artifacts?: { id: string; status: string; missingDeps?: string[] }[];
}

/** Every case with a saved expected.json, in name order. */
export function loadPlanGoldens(kind?: "new" | "status"): PlanGolden[] {
  const cases = JSON.parse(readFileSync(join(FIXTURES, "cases.json"), "utf8")) as Record<string, { kind: "new" | "status"; name: string }>;
  return Object.keys(cases)
    .sort()
    .filter((n) => (kind === undefined || cases[n]!.kind === kind) && existsSync(join(FIXTURES, n, "expected.json")))
    .map((name) => {
      const dir = join(FIXTURES, name);
      const e = JSON.parse(readFileSync(join(dir, "expected.json"), "utf8")) as Omit<PlanGolden, "name" | "dir" | "change"> & { name: string };
      return { ...e, name, dir, change: e.name };
    });
}
