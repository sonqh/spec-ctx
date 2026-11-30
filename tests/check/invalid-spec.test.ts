// Covers: REQ-CHK-018, REQ-CHK-011, REQ-CHK-012, SCN-CHK-018-1, SCN-CHK-018-2, SCN-CHK-018-3, SCN-CHK-018-4, SCN-CHK-011-3
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";
import { validateRepo } from "../../src/validate/run.ts";

let p: Project;
afterEach(() => p?.cleanup());

const SPEC = "openspec/specs/alpha/spec.md";
const NO_SCENARIO = "\n### Requirement: REQ-AAA-003 Bare\nThe tool SHALL do it.\n";
const LONG = `\n### Requirement: REQ-AAA-004 Long\nThe tool SHALL do it. ${"Detail goes here. ".repeat(30)}\n\n#### Scenario: SCN-AAA-004-1 Long\n- **WHEN** a\n- **THEN** b\n`;

async function check(...flags: string[]) {
  await p.build();
  return p.run("check", ...flags);
}
const invalid = (out: string): string[] => out.split("\n").filter((l) => l.includes("  invalid-spec  "));

describe("invalid-spec", () => {
  test("SCN-CHK-018-1 plain check runs no validator rule and strict reports a requirement with no scenario", async () => {
    p = new Project();
    p.append(SPEC, NO_SCENARIO);
    const plain = await check();
    expect(plain.out).not.toContain("invalid-spec");
    const strict = await check("--strict");
    expect(strict.code).toBe(1);
    expect(invalid(strict.out).some((l) => l.startsWith(`${SPEC}:`) && l.includes("spec/alpha  requirements.2.scenarios: Requirement must have at least one scenario"))).toBe(true);
  });

  test("SCN-CHK-018-2 a placeholder Purpose and a long delta requirement print once, under their own rules", async () => {
    p = new Project();
    p.write("openspec/specs/newcap/spec.md", "# newcap\n\n## Purpose\nTBD - created by archiving change demo. Update Purpose after archive.\n\n## Requirements\n### Requirement: REQ-NEW-009 Thing\nThe system SHALL do a thing.\n\n#### Scenario: SCN-NEW-009-1 Works\n- **WHEN** a\n- **THEN** b\n");
    p.append("openspec/changes/001-x/specs/beta/spec.md", LONG.replace("REQ-AAA-004", "REQ-BBB-004").replace("SCN-AAA-004-1", "SCN-BBB-004-1"));
    const r = await check("--strict");
    expect(r.out).toContain("  placeholder-purpose  newcap");
    expect(r.out).toContain("  spec-length  REQ-BBB-004");
    expect(r.out).not.toContain("invalid-spec");
  });

  test("SCN-CHK-018-3 baseline write records invalid-spec by file and detail, and a second fault still shows", async () => {
    p = new Project();
    p.append(SPEC, NO_SCENARIO);
    await p.build();
    expect((await p.run("baseline", "write")).code).toBe(0);
    const list = JSON.parse(p.read(".ctx/baseline.json")) as string[];
    expect(list.filter((e) => e.startsWith("invalid-spec "))).toEqual([`invalid-spec ${SPEC} requirements.2.scenarios: Requirement must have at least one scenario`, `invalid-spec ${SPEC} requirements[2].scenarios: Requirement must have at least one scenario. Scenarios must use level-4 headers. Convert bullet lists into:`].sort());
    const same = await check("--strict");
    expect(invalid(same.out)).toEqual([]);
    expect(same.out).toMatch(/baselined: \d+/);
    p.append(SPEC, "\n### Requirement: REQ-AAA-005 Other\nThe tool does it.\n\n#### Scenario: SCN-AAA-005-1 Other\n- **WHEN** a\n- **THEN** b\n");
    const next = await check("--strict");
    expect(invalid(next.out)).toHaveLength(1);
    expect(invalid(next.out)[0]).toContain('Requirement "REQ-AAA-005 Other" should contain SHALL or MUST');
  });

  test("SCN-CHK-018-4 issues sort by path, then level, then message", async () => {
    p = new Project();
    p.append(SPEC, NO_SCENARIO);
    const items = validateRepo(p.root, true);
    const issues = items.find((i) => i.id === "alpha")!.issues;
    expect(issues.length).toBeGreaterThanOrEqual(2);
    const key = (i: { path: string; level: string; message: string }): string[] => [i.path, i.level === "ERROR" ? "0" : "1", i.message];
    const sorted = [...issues].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    expect(issues.map((i) => i.message)).toEqual(sorted.map((i) => i.message));
    const lines = invalid((await check("--strict")).out);
    expect(lines[0]).toContain("Requirement must have at least one scenario");
  });

  test("SCN-CHK-011-3 an empty Purpose is an invalid-spec error, not a placeholder warning", async () => {
    p = new Project();
    p.write("openspec/specs/newcap/spec.md", "# newcap\n\n## Purpose\n\n## Requirements\n### Requirement: REQ-NEW-009 Thing\nThe system SHALL do a thing.\n\n#### Scenario: SCN-NEW-009-1 Works\n- **WHEN** a\n- **THEN** b\n");
    const r = await check("--strict");
    expect(r.out).toContain("spec/newcap  file: Spec must have a Purpose section");
    expect(r.out).not.toContain("placeholder-purpose");
  });

  test("SCN-CHK-018-3 two requirements with no scenario have two keys, and one baselined leaves the other", async () => {
    p = new Project();
    p.append(SPEC, NO_SCENARIO);
    await p.build();
    expect((await p.run("baseline", "write")).code).toBe(0);
    p.append(SPEC, "\n### Requirement: REQ-AAA-005 Bare two\nThe tool SHALL do more.\n");
    const r = await check("--strict");
    const lines = invalid(r.out);
    expect(lines.length).toBe(2);
    expect(lines.every((l) => l.includes("requirements.3.scenarios") || l.includes("requirements[3].scenarios"))).toBe(true);
  });

  test("SCN-CHK-011-3 a lowercase or level-3 Purpose heading with a placeholder is a placeholder-purpose finding", async () => {
    for (const head of ["## purpose", "### Purpose"]) {
      p = new Project();
      p.write("openspec/specs/newcap/spec.md", `# newcap\n\n${head}\nTBD.\n\n## Requirements\n### Requirement: REQ-NEW-009 Thing\nThe system SHALL do a thing.\n\n#### Scenario: SCN-NEW-009-1 Works\n- **WHEN** a\n- **THEN** b\n`);
      const r = await check("--strict");
      expect(r.out, head).toContain("  placeholder-purpose  newcap");
      expect(r.out, head).not.toContain("invalid-spec");
      expect(r.code, head).toBe(1);
      p.cleanup();
    }
  });
});
