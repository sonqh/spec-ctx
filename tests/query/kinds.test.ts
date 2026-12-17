// Covers: REQ-IDX-018, SCN-IDX-018-1, SCN-IDX-018-2, SCN-IDX-018-3, SCN-IDX-018-4
import { afterEach, describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/families-repo");
let p: Project;
afterEach(() => p?.cleanup());


describe("retrieval for declared kinds", () => {
  test("SCN-IDX-018-1 related runs both ways and check finds no bad ref", async () => {
    p = new Project(FIXTURE);
    const fwd = await p.run("related", "BUG-0042");
    expect(fwd.code, fwd.err).toBe(0);
    expect(fwd.out).toContain("FR-001");
    expect(fwd.out).toContain("AMD-001");
    const back = await p.run("related", "FR-001");
    expect(back.out).toContain("BUG-0042");
    expect(back.out).toContain("ADR-001");
    const c = await p.run("check");
    expect(c.code, c.out).toBe(0);
    expect(c.out).not.toContain("bad-ref");
  });

  test("a REQ block can link to a declared kind", async () => {
    p = new Project(FIXTURE);
    p.write("docs/spec/req.md", "### Requirement: REQ-AA-001 Linked\nText.\n\nRefs: BUG-0043\n\n#### Scenario: SCN-AA-001-1 S\n- **WHEN** a\n- **THEN** b\n");
    const r = await p.run("related", "BUG-0043");
    expect(r.out).toContain("REQ-AA-001");
    expect((await p.run("check")).out).not.toContain("bad-ref");
  });

  test("SCN-IDX-018-2 query takes the kind in any case", async () => {
    p = new Project(FIXTURE);
    for (const k of ["fr", "FR"]) {
      const r = await p.run("query", "report", "--kind", k);
      expect(r.code, r.err).toBe(0);
      const lines = r.out.split("\n").filter(Boolean);
      expect(lines.length).toBeGreaterThan(0);
      for (const l of lines) expect(l.split(/\s+/)[1]).toBe("fr");
    }
    const bug = await p.run("query", "last row", "--kind", "bug");
    expect(bug.out).toContain("BUG-0042");
    expect((await p.run("query", "link")).out).toContain("FB-007");
  });

  test("SCN-IDX-018-3 context and bundle hold the card of a declared kind ID", async () => {
    p = new Project(FIXTURE);
    const r = await p.run("context", "FR-001");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/^-- FR-001 \| docs\/spec\/fr\.md:3 \| active \| requested/m);
    expect(r.out).toContain("-- BUG-0042 | bugs/BUG-0042.md:1");
    const b = await p.run("bundle", "AMD-001");
    expect(b.out).toMatch(/^-- AMD-001 \| docs\/spec\/amendments\.md:3/m);
    // SCN-IDX-018-4 an unknown ID of a declared kind is an ID: no pointer to query, for one input or several
    const bad = await p.run("context", "FR-099");
    expect(bad.code).toBe(2);
    expect(bad.err).toContain("unknown id(s): FR-099");
    expect(bad.err).not.toContain("to search by words");
    const two = await p.run("context", "FR-099", "FR-100");
    expect(two.code).toBe(2);
    expect(two.err).toContain("context takes one task, ID, path, or change");
    expect(two.err).not.toContain("to search by words");
    // free text still gets the pointer
    const words = await p.run("context", "export a report");
    expect(words.err).toContain("to search by words");
  });

  test("the labelled tasks of the fixture reach recall 1.0 in context", async () => {
    p = new Project(FIXTURE);
    const labelled = JSON.parse(readFileSync(join(FIXTURE, "labelled.json"), "utf8")) as { input: string; expected: string[] }[];
    expect(labelled.length).toBeGreaterThanOrEqual(3);
    for (const t of labelled) {
      const r = await p.run("context", t.input, "--json");
      expect(r.code, r.err).toBe(0);
      const got = new Set<string>((JSON.parse(r.out).blocks as { id: string }[]).map((b) => b.id));
      const hit = t.expected.filter((e) => got.has(e));
      expect(hit.length / t.expected.length, `${t.input}: got ${[...got].join(" ")}`).toBe(1);
    }
  });
});
