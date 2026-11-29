// Covers: REQ-CHK-012
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const DELTA = "openspec/changes/007-m/specs/alpha/spec.md";
/** A delta whose requirement header sits on line 3 and whose text after the header is n characters. */
function delta(n: number): string {
  const refs = "Refs: REQ-AAA-001";
  const fill = "The tool SHALL " + "a".repeat(n - "The tool SHALL ".length - refs.length - 1);
  return `## ADDED Requirements\n\n### Requirement: REQ-AAA-009 Long\n${fill}\n\n${refs}\n\n#### Scenario: SCN-AAA-009-1 S\n- **WHEN** a\n- **THEN** b\n`;
}

describe("check spec-length", () => {
  test("SCN-CHK-012-1 check --strict reports a long requirement at its header", async () => {
    p = new Project();
    p.write(DELTA, delta(510));
    const r = await p.run("check", "--strict");
    expect(r.code).toBe(1);
    expect(r.out).toContain(`${DELTA}:3  spec-length  REQ-AAA-009  510 chars (limit 500)\n`);
    const j = JSON.parse((await p.run("check", "--strict", "--json")).out);
    expect(j.findings).toContainEqual(expect.objectContaining({ file: DELTA, line: 3, rule: "spec-length", id: "REQ-AAA-009", detail: "510 chars (limit 500)" }));
  });

  test("SCN-CHK-012-2 plain check prints no spec-length finding", async () => {
    p = new Project();
    p.write(DELTA, delta(510));
    const r = await p.run("check");
    expect(r.out).not.toContain("spec-length");
  });

  test("a requirement of 500 characters passes", async () => {
    p = new Project();
    p.write(DELTA, delta(500));
    expect((await p.run("check", "--strict")).out).not.toContain("spec-length");
  });
});
