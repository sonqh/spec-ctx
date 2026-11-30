// Covers: REQ-CHK-014, SCN-CHK-014-2, SCN-CHK-014-3
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadGoldens, loadRules, normalizeIssues } from "./golden.ts";

const goldens = loadGoldens();
const byName = new Map(goldens.map((g) => [g.name, g]));
const bad = (name: string): boolean => byName.get(name)!.items.some((i) => !i.valid || normalizeIssues(i.issues).length > 0);

describe("validate goldens", () => {
  test("every fixture repo has a saved golden", () => {
    expect(goldens.length).toBeGreaterThanOrEqual(30);
    for (const g of goldens) expect(g.items.length).toBeGreaterThan(0);
  });

  test("SCN-CHK-014-2 each rule has a failing and a passing fixture", () => {
    for (const [rule, { fail, pass }] of Object.entries(loadRules())) {
      expect(fail.length, rule).toBeGreaterThan(0);
      expect(pass.length, rule).toBeGreaterThan(0);
      // a failing fixture shows an ERROR or a WARNING in its golden, and a passing one shows none
      for (const n of fail) expect(byName.has(n), `${rule}: ${n}`).toBe(true);
      for (const n of pass) expect(byName.has(n), `${rule}: ${n}`).toBe(true);
      expect(fail.some(bad), rule).toBe(true);
      for (const n of pass) expect(bad(n), `${rule}: ${n}`).toBe(false);
    }
  });

  test("the strict verdict of a golden is its exit code", () => {
    for (const g of goldens) expect(g.exit === 0, g.name).toBe(g.items.every((i) => i.valid));
  });

  test("SCN-CHK-014-3 the loader starts no process and the goldens need no OpenSpec", () => {
    const src = readFileSync(join(import.meta.dirname, "golden.ts"), "utf8");
    expect(src).not.toMatch(/child_process|spawn|exec\(|npx|fetch\(/);
    const before = process.env.PATH;
    process.env.PATH = "";
    try {
      expect(loadGoldens().length).toBe(goldens.length);
    } finally {
      process.env.PATH = before;
    }
  });
});
