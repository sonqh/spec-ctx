// Covers: REQ-CLI-013, REQ-CLI-015, SCN-CLI-013-1, SCN-CLI-015-4
import { describe, expect, test } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyArchive, realOps, type Ops } from "../../src/archive/apply.ts";
import { localDate, planArchive } from "../../src/archive/plan.ts";
import { loadGoldens } from "./golden.ts";

const goldens = loadGoldens();
const REQ = (n: string): string => `### Requirement: ${n}\nThe system SHALL do ${n.toLowerCase()}.\n\n#### Scenario: ${n} works\n- **WHEN** a\n- **THEN** b\n`;
const MAIN = `# a Specification\n\n## Purpose\n\nThis capability holds the fixture requirements for the apply tests of this project.\n\n## Requirements\n\n${REQ("Alpha")}`;

function project(): string {
  const tmp = mkdtempSync(join(tmpdir(), "apply-test-"));
  const w = (p: string, c: string): void => {
    mkdirSync(join(tmp, p, ".."), { recursive: true });
    writeFileSync(join(tmp, p), c);
  };
  w("openspec/specs/a/spec.md", MAIN);
  w("openspec/changes/chg/.openspec.yaml", "schema: spec-driven\n");
  w("openspec/changes/chg/proposal.md", "## Why\n\nThe apply test needs a proposal with a Why section of fifty characters.\n\n## What Changes\n\n- One.\n");
  w("openspec/changes/chg/specs/a/spec.md", `## ADDED Requirements\n\n${REQ("Beta")}`);
  w("openspec/changes/chg/specs/b/spec.md", `## Purpose\n\nThe new capability b holds requirements for the apply tests of this project.\n\n## ADDED Requirements\n\n${REQ("Gamma")}`);
  return tmp;
}

function tree(dir: string, base = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? [`${p.slice(base.length)}/`, ...tree(p, base)] : [`${p.slice(base.length)}:${readFileSync(p, "utf8").length}`];
  }).sort();
}

describe("archive apply", () => {
  test("SCN-CLI-013-1 the specs merge and the change moves with every file", () => {
    const g = goldens.find((x) => x.name === "ok-added")!;
    const tmp = mkdtempSync(join(tmpdir(), "apply-test-"));
    try {
      cpSync(g.dir, tmp, { recursive: true, filter: (s) => !/(expected|case)\.json$/.test(s) });
      const plan = planArchive(tmp, "chg", { yes: true });
      const lines = applyArchive(plan);
      expect(readFileSync(join(tmp, "openspec/specs/cap/spec.md"), "utf8")).toBe(g.specs["cap/spec.md"]);
      const dest = join(tmp, "openspec/changes/archive", `${localDate(new Date())}-chg`);
      expect(existsSync(join(dest, ".openspec.yaml"))).toBe(true);
      expect(existsSync(join(dest, "proposal.md"))).toBe(true);
      expect(existsSync(join(dest, "specs/cap/spec.md"))).toBe(true);
      expect(existsSync(join(tmp, "openspec/changes/chg"))).toBe(false);
      expect(lines).toContain("Applying changes to openspec/specs/cap/spec.md:");
      expect(lines).toContain("  + 1 added");
      expect(lines[lines.length - 1]).toContain("archived as");
      expect(tree(join(tmp, "openspec/specs")).some((p) => p.endsWith(".archive-tmp"))).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("SCN-CLI-015-4 a failed write restores the old bytes and removes the new folders", () => {
    const tmp = project();
    try {
      const before = tree(tmp);
      const plan = planArchive(tmp, "chg", { yes: true });
      expect(plan.specs.map((s) => s.cap)).toEqual(["a", "b"]);
      const failing: Ops = { ...realOps, rename: (a, b) => { if (b.endsWith("/b/spec.md")) throw new Error("disk full"); realOps.rename(a, b); } };
      expect(() => applyArchive(plan, failing)).toThrow("disk full");
      expect(tree(tmp)).toEqual(before);
      expect(readFileSync(join(tmp, "openspec/specs/a/spec.md"), "utf8")).toBe(MAIN);
      expect(existsSync(join(tmp, "openspec/specs/b"))).toBe(false);
      expect(existsSync(join(tmp, "openspec/changes/archive"))).toBe(false);
      expect(existsSync(join(tmp, "openspec/changes/chg"))).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("SCN-CLI-015-4 a failed move of the folder restores both specs and the archive parent", () => {
    const tmp = project();
    try {
      const before = tree(tmp);
      const plan = planArchive(tmp, "chg", { yes: true });
      const failing: Ops = { ...realOps, rename: (a, b) => { if (a.endsWith("openspec/changes/chg")) throw new Error("no move"); realOps.rename(a, b); } };
      expect(() => applyArchive(plan, failing)).toThrow("no move");
      expect(tree(tmp)).toEqual(before);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("SCN-CLI-015-4 a failed undo adds Rollback also failed to the message", () => {
    const tmp = project();
    try {
      const plan = planArchive(tmp, "chg", { yes: true });
      const failing: Ops = {
        ...realOps,
        rename: (a, b) => { if (a.endsWith("openspec/changes/chg")) throw new Error("no move"); realOps.rename(a, b); },
        remove: () => { throw new Error("no remove"); },
      };
      expect(() => applyArchive(plan, failing)).toThrow(/no move\nRollback also failed: .*no remove/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("a spec that the merge leaves as it is is not written", () => {
    const g = goldens.find((x) => x.name === "ok-synced")!;
    const tmp = mkdtempSync(join(tmpdir(), "apply-test-"));
    try {
      cpSync(g.dir, tmp, { recursive: true, filter: (s) => !/(expected|case)\.json$/.test(s) });
      const mtime = statSync(join(tmp, "openspec/specs/cap/spec.md")).mtimeMs;
      const lines = applyArchive(planArchive(tmp, "chg", { yes: true }));
      expect(lines[0]).toBe("Specs already in sync; no files were changed.");
      expect(statSync(join(tmp, "openspec/specs/cap/spec.md")).mtimeMs).toBe(mtime);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
