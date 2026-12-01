// Covers: REQ-CHK-016, REQ-GOV-002, SCN-CHK-016-6, SCN-GOV-002-2
import { afterEach, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { validateDelta } from "../../src/validate/delta.ts";
import { Project } from "../helpers.ts";

const sc = (id: string, title: string): string => `#### Scenario: ${id} ${title}\n- **WHEN** a\n- **THEN** b\n`;
const req = (scs: string[]): string => `### Requirement: REQ-AA-001\nThe system SHALL do it.\n\n${scs.join("\n")}`;
const main = (scs: string[]): string => `## Purpose\nx\n\n## Requirements\n${req(scs)}`;
const mod = (scs: string[]): string => `## MODIFIED Requirements\n\n${req(scs)}`;
const run = (delta: string, m: string): string[] =>
  validateDelta(delta, "a/spec.md", m).issues.map((i) => `${i.level} ${i.message.split(". ")[0]}`);
const omits = (...titles: string[]): string =>
  `ERROR MODIFIED "REQ-AA-001" omits scenario(s) the current spec still has: ${titles.map((t) => `"${t}"`).join(", ")}`;

describe("scenario match by full title", () => {
  test("SCN-CHK-016-6 a new title with the same ID is a loss of the old title", () => {
    expect(run(mod([sc("SCN-AA-001-1", "New title")]), main([sc("SCN-AA-001-1", "Old title")]))).toEqual([omits("SCN-AA-001-1 Old title")]);
  });

  test("SCN-CHK-016-6 a scenario omitted from a MODIFIED block is a loss", () => {
    const got = run(mod([sc("SCN-AA-001-1", "A")]), main([sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-2", "B")]));
    expect(got).toEqual([omits("SCN-AA-001-2 B")]);
  });

  test("SCN-CHK-016-6 an identical block is no loss", () => {
    const both = [sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-2", "B")];
    expect(run(mod(both), main(both))).toEqual([]);
  });

  test("SCN-CHK-016-6 a title with no ID matches by the full title", () => {
    const got = run(mod(["#### Scenario: New case\n- **WHEN** a\n- **THEN** b\n"]), main(["#### Scenario: Old case\n- **WHEN** a\n- **THEN** b\n"]));
    expect(got).toEqual([omits("Old case")]);
  });

  test("SCN-CHK-016-6 a duplicate title counts with multiplicity", () => {
    const dup = [sc("SCN-AA-001-1", "A"), sc("SCN-AA-001-1", "A")];
    expect(run(mod(dup), main(dup))).toEqual([]);
    expect(run(mod([sc("SCN-AA-001-1", "A")]), main(dup))).toEqual([omits("SCN-AA-001-1 A")]);
  });

  test("SCN-CHK-016-6 a title that differs only in case is a loss", () => {
    expect(run(mod([sc("SCN-AA-001-1", "a title")]), main([sc("SCN-AA-001-1", "A title")]))).toEqual([omits("SCN-AA-001-1 A title")]);
  });

  test("SCN-CHK-016-6 doubled interior whitespace is a loss", () => {
    expect(run(mod([sc("SCN-AA-001-1", "A  title")]), main([sc("SCN-AA-001-1", "A title")]))).toEqual([omits("SCN-AA-001-1 A title")]);
  });

  test("SCN-CHK-016-6 a bracketed ID is another title", () => {
    expect(run(mod([sc("[SCN-AA-001-1]", "New")]), main([sc("SCN-AA-001-1", "Old")]))).toEqual([omits("SCN-AA-001-1 Old")]);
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
  test("SCN-CHK-016-6 both refuse an omitted retired scenario", async () => {
    p = project(true);
    const c = await p.run("check", "--strict");
    expect(c.code).toBe(1);
    expect(c.out + c.err).toContain("invalid-spec");
    expect(c.out + c.err).toContain("SCN-XX-001-2 Two");
    const r = await p.run("archive", "chg", "-y");
    expect(r.code).toBe(1);
    expect(r.out + r.err).toContain("SCN-XX-001-2 Two");
    expect(existsSync(p.path("openspec/changes/chg"))).toBe(true);
  });

  test("SCN-CHK-016-6 both refuse a retitled scenario", async () => {
    p = project(false);
    p.write("openspec/changes/chg/specs/alpha/spec.md", DELTA.replace(sc("SCN-XX-001-1", "One"), `${sc("SCN-XX-001-1", "Uno")}\n${sc("SCN-XX-001-2", "Two")}`));
    const c = await p.run("check", "--strict");
    expect(c.code).toBe(1);
    expect(c.out + c.err).toContain("SCN-XX-001-1 One");
    const r = await p.run("archive", "chg", "-y");
    expect(r.code).toBe(1);
    expect(r.out + r.err).toContain("SCN-XX-001-1 One");
  });

  test("SCN-CHK-016-6 both refuse a duplicate title that the main spec holds twice", async () => {
    p = project(false);
    p.write("openspec/specs/alpha/spec.md", `${SPEC}\n${sc("SCN-XX-001-2", "Two")}`);
    p.write("openspec/changes/chg/specs/alpha/spec.md", DELTA.replace(sc("SCN-XX-001-1", "One"), `${sc("SCN-XX-001-1", "One")}\n${sc("SCN-XX-001-2", "Two")}`));
    const c = await p.run("check", "--strict");
    expect(c.code).toBe(1);
    expect(c.out + c.err).toContain("omits scenario(s)");
    expect(c.out + c.err).toContain("SCN-XX-001-2 Two");
    const r = await p.run("archive", "chg", "-y");
    expect(r.code).toBe(1);
    expect(r.out + r.err).toContain("SCN-XX-001-2 Two");
  });

  test("SCN-GOV-002-2 check reports a retired scenario ID in an active delta", async () => {
    p = project(true);
    p.write("openspec/changes/chg/specs/alpha/spec.md", DELTA.replace(sc("SCN-XX-001-1", "One"), `${sc("SCN-XX-001-1", "One")}\n${sc("SCN-XX-001-2", "Two")}`));
    const c = await p.run("check");
    expect(c.out + c.err).toContain("reused-id");
    expect(c.out + c.err).toContain("SCN-XX-001-2");
  });

  test("SCN-GOV-002-2 check reports no reused ID for the main spec or an archived delta", async () => {
    p = project(true);
    p.write("openspec/changes/archive/2026-01-01-old/specs/alpha/spec.md", SPEC);
    p.write("openspec/changes/archive/2026-01-01-old/.openspec.yaml", "schema: spec-driven\ncreated: 2026-01-01\n");
    p.write("openspec/changes/chg/specs/alpha/spec.md", DELTA.replace(sc("SCN-XX-001-1", "One"), `${sc("SCN-XX-001-1", "One")}\n${sc("SCN-XX-001-2", "Two")}`));
    const c = await p.run("check");
    expect(c.out + c.err).toContain("reused-id");
    expect(c.out + c.err).not.toContain("openspec/specs/");
    expect(c.out + c.err).not.toContain("archive/");
  });
});
