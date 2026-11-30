// Covers: REQ-CHK-020, REQ-CHK-021, SCN-CHK-020-1, SCN-CHK-020-2, SCN-CHK-020-3, SCN-CHK-021-1, SCN-CHK-021-2, SCN-CHK-021-3, SCN-CHK-021-4, SCN-CHK-021-5
import { afterEach, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { validateDelta } from "../../src/validate/delta.ts";
import { Project } from "../helpers.ts";

const sc = (id: string, title: string): string => `#### Scenario: ${id} ${title}\n- **WHEN** a\n- **THEN** b\n`;
const req = (scs: string[]): string => `### Requirement: REQ-AA-001\nThe system SHALL do it.\n\n${scs.join("\n")}`;
const main = (scs: string[]): string => `## Purpose\nx\n\n## Requirements\n${req(scs)}`;
const mod = (scs: string[]): string => `## MODIFIED Requirements\n\n${req(scs)}`;
const run = (delta: string, m: string, retired: string[] = []): string[] =>
  validateDelta(delta, "a/spec.md", m, new Set(retired)).issues.map((i) => `${i.level} ${i.message.split(". ")[0]}`);

describe("scenario match by whole ID", () => {
  test("SCN-CHK-020-1 a new title with the same ID is no loss", () => {
    expect(run(mod([sc("SCN-AA-001-1", "New title")]), main([sc("SCN-AA-001-1", "Old title")]))).toEqual([]);
  });

  test("SCN-CHK-020-2 a title with no ID matches by the full title", () => {
    const got = run(mod(["#### Scenario: New case\n- **WHEN** a\n- **THEN** b\n"]), main(["#### Scenario: Old case\n- **WHEN** a\n- **THEN** b\n"]));
    expect(got.length).toBe(1);
    expect(got[0]).toContain('ERROR MODIFIED "REQ-AA-001" omits scenario(s) the current spec still has: "Old case"');
  });

  test("SCN-CHK-020-3 the ID -10 does not stand for -1", () => {
    const got = run(mod([sc("SCN-AA-001-10", "C")]), main([sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-10", "B")]));
    expect(got.length).toBe(1);
    expect(got[0]).toContain('"SCN-AA-001-1 A"');
    expect(got[0]).not.toContain('"SCN-AA-001-10');
  });

  test("SCN-CHK-020-3 a shared ID matches by the full title", () => {
    const both = [sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-1", "B")];
    expect(run(mod(both), main(both))).toEqual([]);
    const got = run(mod([sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-1", "C")]), main(both));
    expect(got.length).toBe(1);
    expect(got[0]).toContain('"SCN-AA-001-1 B"');
  });

  test("SCN-CHK-020-1 a bracketed ID matches the bare ID", () => {
    expect(run(mod([sc("[SCN-AA-001-1]", "New")]), main([sc("SCN-AA-001-1", "Old")]))).toEqual([]);
  });
});

describe("retired scenarios", () => {
  const m = main([sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-2", "B")]);
  const d = mod([sc("SCN-AA-001-1", "A")]);

  test("SCN-CHK-021-1 SCN-CHK-021-3 a retired scenario may go, with one warning", () => {
    expect(run(d, m, ["SCN-AA-001-2"])).toEqual(['WARNING MODIFIED "REQ-AA-001" drops retired SCN-AA-001-2']);
  });

  test("SCN-CHK-021-2 a scenario that is not retired still fails", () => {
    const got = run(d, m, ["SCN-AA-001-3"]);
    expect(got.length).toBe(1);
    expect(got[0]).toContain("ERROR MODIFIED");
  });
});

const SPEC = `## Purpose\nThe alpha capability of this fixture project holds one requirement for the tests.\n\n## Requirements\n\n### Requirement: REQ-XX-001 Alpha\nThe system SHALL do alpha.\n\n${sc("SCN-XX-001-1", "One")}\n${sc("SCN-XX-001-2", "Two")}`;
const DELTA = `## MODIFIED Requirements\n\n### Requirement: REQ-XX-001 Alpha\nThe system SHALL do alpha.\n\n${sc("SCN-XX-001-1", "One")}`;
const RETIRED = "# Retired IDs\n\n| ID | Date | Reason |\n| --- | --- | --- |\n| SCN-XX-001-2 | 2026-11-30 | test |\n";

function project(retired: boolean): Project {
  const p = new Project(null);
  p.write("spec-ctx.toml", '[ids]\ncaps = ["XX"]\n');
  p.write("openspec/specs/alpha/spec.md", SPEC);
  p.write("openspec/changes/chg/.openspec.yaml", "schema: spec-driven\ncreated: 2026-11-30\n");
  p.write("openspec/changes/chg/proposal.md", "## Why\nBecause the test needs a reason of some length.\n\n## What Changes\n- one change\n");
  p.write("openspec/changes/chg/specs/alpha/spec.md", DELTA);
  p.write("openspec/changes/chg/tasks.md", "## 1. A\n\n- [x] 1.1 Do it. [REQ-XX-001] Verify: `true`\n");
  if (retired) p.write("decisions/retired-ids.md", RETIRED);
  return p;
}

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

describe("check and archive", () => {
  test("SCN-CHK-021-5 both accept an omitted retired scenario, and archive prints the warning", async () => {
    p = project(true);
    const c = await p.run("check", "--strict");
    expect(c.out + c.err).not.toContain("invalid-spec");
    const r = await p.run("archive", "chg", "-y");
    expect(r.code, r.err).toBe(0);
    expect(r.out + r.err).toContain('MODIFIED "REQ-XX-001 Alpha" drops retired SCN-XX-001-2');
    expect(p.read("openspec/specs/alpha/spec.md")).not.toContain("SCN-XX-001-2");
  });

  test("SCN-CHK-021-5 both refuse an omitted scenario that is not retired", async () => {
    p = project(false);
    const c = await p.run("check", "--strict");
    expect(c.code).toBe(1);
    expect(c.out + c.err).toContain("invalid-spec");
    const r = await p.run("archive", "chg", "-y");
    expect(r.code).toBe(1);
    expect(existsSync(p.path("openspec/changes/chg"))).toBe(true);
  });

  test("SCN-CHK-021-4 check reports a retired scenario ID in an active delta", async () => {
    p = project(true);
    p.write("openspec/changes/chg/specs/alpha/spec.md", DELTA.replace(sc("SCN-XX-001-1", "One"), `${sc("SCN-XX-001-1", "One")}\n${sc("SCN-XX-001-2", "Two")}`));
    const c = await p.run("check");
    expect(c.out + c.err).toMatch(/reused-id\s+1?\s*.*SCN-XX-001-2|SCN-XX-001-2/);
    expect(c.out + c.err).toContain("reused-id");
  });

  test("SCN-CHK-021-4 check reports no reused ID for the main spec or an archived delta", async () => {
    p = project(true);
    p.write("openspec/changes/archive/2026-01-01-old/specs/alpha/spec.md", SPEC);
    p.write("openspec/changes/archive/2026-01-01-old/.openspec.yaml", "schema: spec-driven\ncreated: 2026-01-01\n");
    // the main spec holds SCN-XX-001-2 as well, and the active delta omits it
    const c = await p.run("check");
    expect(c.out + c.err).not.toContain("reused-id");
  });
});
