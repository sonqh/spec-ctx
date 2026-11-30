// Covers: REQ-CLI-016, SCN-CLI-016-1, SCN-CLI-016-2
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadGoldens, loadKnownDiffs, loadReplay, loadRules } from "./golden.ts";

const goldens = loadGoldens();
const byName = new Map(goldens.map((g) => [g.name, g]));

describe("archive goldens", () => {
  test(`SCN-CLI-016-1 each golden names the pinned release and each check has a failing and a passing fixture`, () => {
    expect(goldens.length).toBeGreaterThanOrEqual(30);
    for (const g of goldens) expect(g.openspec, g.name).toBe("@fission-ai/openspec@2.2.0");
    const rules = loadRules();
    expect(Object.keys(rules.checks).length).toBeGreaterThanOrEqual(15);
    for (const [rule, { fail, pass }] of Object.entries(rules.checks)) {
      expect(fail.length, rule).toBeGreaterThan(0);
      expect(pass.length, rule).toBeGreaterThan(0);
      for (const n of [...fail, ...pass]) expect(byName.has(n), `${rule}: ${n}`).toBe(true);
      // a failing archive fixture is a refusal, except where the rule file records a deviation or a warning-only case
      for (const n of fail) {
        const g = byName.get(n)!;
        if (g.kind === "proposal") expect(g.output, n).toContain("Proposal warnings");
        else if (rules.deviations[n]) expect(g.exit, n).toBe(0);
        else expect(g.exit, n).toBe(1);
      }
      for (const n of pass) expect(byName.get(n)!.exit, n).toBe(0);
    }
    for (const n of loadRules().operations) expect(byName.get(n)!.exit, n).toBe(0);
  });

  test(`SCN-CLI-016-1 a refusal writes nothing and a pass moves the change`, () => {
    for (const g of goldens) {
      if (g.exit === 0) expect(g.active, g.name).toBe(false);
      else expect(g.active, g.name).toBe(true);
    }
  });

  test(`SCN-CLI-016-2 the replay set has 20 changes and every kind, and each known diff has a reason`, () => {
    const replay = loadReplay();
    const singles = replay.filter((r) => !r.meta.chain);
    expect(singles.length).toBeGreaterThanOrEqual(20);
    const kinds = new Set(replay.flatMap((r) => r.meta.kinds));
    for (const k of ["added", "modified", "removed", "renamed", "newcap"]) expect(kinds.has(k), k).toBe(true);
    const diffs = loadKnownDiffs();
    for (const d of diffs) expect(d.reason.trim().length, `${d.change} ${d.cap}`).toBeGreaterThan(0);
    // listed diffs stay under half of the set, or the owner decides
    expect(diffs.length * 2).toBeLessThan(replay.length);
  });

  test(`SCN-CLI-016-1 the loader starts no process`, () => {
    const src = readFileSync(join(import.meta.dirname, "golden.ts"), "utf8");
    expect(src).not.toMatch(/child_process|spawn|exec\(|npx|fetch\(/);
  });
});
