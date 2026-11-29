// Covers: REQ-CHK-015, REQ-CHK-014, SCN-CHK-015-1, SCN-CHK-015-2, SCN-CHK-015-3, SCN-CHK-014-1
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadGoldens, normalizeIssues } from "./golden.ts";
import { validateMainSpec } from "../../src/validate/spec.ts";
import { isPlaceholderPurpose } from "../../src/check/purpose.ts";

const PURPOSE = "This capability exists to test the validator against recorded output.";
const spec = (purpose: string, reqs: string): string => `# a Specification\n\n## Purpose\n${purpose}\n\n## Requirements\n${reqs}`;
const GOOD = "### Requirement: R1 Alpha\nThe system SHALL do alpha.\n\n#### Scenario: Works\n- **WHEN** a\n- **THEN** b\n";
const msgs = (text: string): string[] => normalizeIssues(validateMainSpec(text)).map((i) => `${i.level} ${i.message.split(".")[0]}`);

describe("main spec rules", () => {
  test("SCN-CHK-014-1 every main spec of every fixture gives the golden issues", () => {
    let n = 0;
    for (const g of loadGoldens()) {
      for (const item of g.items.filter((i) => i.type === "spec")) {
        const file = join(g.dir, "openspec/specs", item.id, "spec.md");
        expect(normalizeIssues(validateMainSpec(readFileSync(file, "utf8"))), `${g.name}/${item.id}`).toEqual(normalizeIssues(item.issues));
        n++;
      }
    }
    expect(n).toBeGreaterThanOrEqual(30);
  });

  test("SCN-CHK-015-1 a missing Purpose fails, a short or placeholder Purpose warns", () => {
    expect(msgs(`# a\n\n## Requirements\n${GOOD}`)).toEqual(["ERROR Spec must have a Purpose section"]);
    expect(msgs(spec("Too short.", GOOD))).toEqual(["WARNING Purpose section is too brief (less than 50 characters)"]);
    expect(msgs(spec("TBD - created by archiving change demo. Update Purpose after archive.", GOOD))[0]).toMatch(/^WARNING Purpose section is still a placeholder/);
  });

  test("SCN-CHK-015-2 a requirement with no SHALL, no scenario, or a long body warns, and an empty body fails", () => {
    expect(msgs(spec(PURPOSE, "### Requirement: R1 Alpha\nThe system does alpha.\n\n#### Scenario: Works\n- **WHEN** a\n- **THEN** b\n"))).toEqual(['WARNING Requirement "R1 Alpha" should contain SHALL or MUST (RFC 2119 best practice for English specs)']);
    expect(msgs(spec(PURPOSE, "### Requirement: R1 Alpha\nThe system SHALL do alpha.\n")).sort()).toEqual(["ERROR Requirement must have at least one scenario", "WARNING Requirement must have at least one scenario"]);
    const long = `### Requirement: R1 Alpha\nThe system SHALL do alpha. ${"x".repeat(480)}\n\n#### Scenario: Works\n- **WHEN** a\n- **THEN** b\n`;
    expect(msgs(spec(PURPOSE, long))).toEqual(["WARNING Requirement text is very long (>500 characters)"]);
    expect(msgs(spec(PURPOSE, "### Requirement: R1 Alpha\n\n#### Scenario: Works\n- **WHEN** a\n- **THEN** b\n"))).toEqual(['ERROR Requirement "R1 Alpha" must contain SHALL or MUST']);
  });

  test("SCN-CHK-015-3 a clean spec has no issue", () => {
    expect(validateMainSpec(spec(PURPOSE, GOOD))).toEqual([]);
  });

  test("the placeholder test follows OpenSpec: a shouted marker, a punctuated marker, a longer word", () => {
    expect(isPlaceholderPurpose("TODO write this later")).toBe(true);
    expect(isPlaceholderPurpose("tbd.")).toBe(true);
    expect(isPlaceholderPurpose("todo - write")).toBe(true);
    expect(isPlaceholderPurpose("TBDs are tracked here for the whole team to see and use.")).toBe(false);
    expect(isPlaceholderPurpose("Todo el sistema valida los datos de entrada del usuario.")).toBe(false);
  });
});
