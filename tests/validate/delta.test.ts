// Covers: REQ-CHK-016, REQ-CHK-014, SCN-CHK-016-1, SCN-CHK-016-2, SCN-CHK-016-3, SCN-CHK-016-4, SCN-CHK-016-5
import { describe, expect, test } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadGoldens, normalizeIssues } from "./golden.ts";
import { readRenamed, validateDelta } from "../../src/validate/delta.ts";

const SC = "#### Scenario: Works\n- **WHEN** a\n- **THEN** b\n";
const req = (n: string, sc = SC): string => `### Requirement: ${n}\nThe system SHALL do it.\n\n${sc}`;
const MAIN = `## Purpose\nx\n\n## Requirements\n${req("R1 Alpha")}\n${req("R2 Beta")}`;
const run = (delta: string, main: string | null = MAIN): string[] => normalizeIssues(validateDelta(delta, "a/spec.md", main).issues).map((i) => `${i.level} ${i.message.split(".")[0]}`);

describe("delta rules", () => {
  test("SCN-CHK-014-1 every delta file of every fixture gives its golden issues", () => {
    let n = 0;
    for (const g of loadGoldens()) {
      const changes = join(g.dir, "openspec/changes");
      if (!existsSync(changes)) continue;
      for (const c of readdirSync(changes)) {
        const specs = join(changes, c, "specs");
        if (!existsSync(specs)) continue;
        for (const cap of readdirSync(specs, { withFileTypes: true }).filter((d) => d.isDirectory())) {
          const file = join(specs, cap.name, "spec.md");
          if (!existsSync(file)) continue;
          const entry = `${cap.name}/spec.md`;
          const mainFile = join(g.dir, "openspec/specs", cap.name, "spec.md");
          const got = normalizeIssues(validateDelta(readFileSync(file, "utf8"), entry, existsSync(mainFile) ? readFileSync(mainFile, "utf8") : null).issues);
          const item = g.items.find((i) => i.type === "change" && i.id === c)!;
          expect(got, g.name).toEqual(normalizeIssues(item.issues.filter((i) => i.path === entry)));
          n++;
        }
      }
    }
    expect(n).toBeGreaterThanOrEqual(20);
  });

  test("SCN-CHK-016-1 a duplicate in one section and a name in two sections are errors", () => {
    expect(run(`## ADDED Requirements\n\n${req("R3 Gamma")}\n${req("R3 Gamma")}`)).toEqual(['ERROR Duplicate requirement in ADDED: "R3 Gamma"']);
    expect(run(`## MODIFIED Requirements\n\n${req("R1 Alpha")}\n## REMOVED Requirements\n\n### Requirement: R1 Alpha\n`)).toEqual(['ERROR Requirement present in both MODIFIED and REMOVED: "R1 Alpha"']);
  });

  test("SCN-CHK-016-2 a FROM line with no TO line names the missing side and the line", () => {
    const r = validateDelta("## RENAMED Requirements\n\n- FROM: `### Requirement: R1 Alpha`\n", "a/spec.md", MAIN);
    const e = r.issues.find((i) => i.message.startsWith("RENAMED FROM"))!;
    expect(e.level).toBe("ERROR");
    expect(e.message).toContain('"R1 Alpha" has no matching TO: line');
    expect(e.line).toBe(3);
    expect(readRenamed("## RENAMED Requirements\n\n- FROM: `### Requirement: A`\n- TO: `### Requirement: B`\n").pairs).toEqual([{ from: "A", to: "B" }]);
  });

  test("SCN-CHK-016-3 a MODIFIED block that drops a scenario of its main spec is an error", () => {
    const out = run(`## MODIFIED Requirements\n\n${req("R1 Alpha", "#### Scenario: Other\n- **WHEN** a\n- **THEN** b\n")}`);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(/^ERROR MODIFIED "R1 Alpha" omits scenario\(s\) the current spec still has: "Works"/);
    expect(run(`## MODIFIED Requirements\n\n${req("R9 Missing")}`)).toEqual([]);
  });

  test("SCN-CHK-016-4 a delta with one entry of each kind and no fault is valid", () => {
    const delta = `## ADDED Requirements\n\n${req("R3 Gamma")}\n## MODIFIED Requirements\n\n${req("R1 Alpha")}\n## REMOVED Requirements\n\n### Requirement: R2 Beta\n\n## RENAMED Requirements\n\n- FROM: \`### Requirement: R4 Old\`\n- TO: \`### Requirement: R4 New\`\n`;
    const r = validateDelta(delta, "a/spec.md", MAIN);
    expect(r.issues).toEqual([]);
    expect(r.deltas).toBe(4);
  });

  test("SCN-CHK-016-5 prose before the first requirement and a non-delta section are warnings", () => {
    expect(run(`## ADDED Requirements\n\nNotes first.\n\n${req("R3 Gamma")}`)).toEqual(['WARNING Text before the first requirement in "## ADDED Requirements" is not carried into the main spec by archive']);
    expect(run(`## ADDED Requirements\n\n${req("R3 Gamma")}\n## Notes\n\nText.\n`)).toEqual(['WARNING Section "## Notes" is not carried into the main spec by archive']);
    expect(run(`## ADDED Requirements\n\n<!-- a comment -->\n${req("R3 Gamma")}`)).toEqual([]);
  });
});
