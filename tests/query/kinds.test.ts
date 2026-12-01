// Covers: REQ-IDX-018, SCN-IDX-018-1, SCN-IDX-018-2, SCN-IDX-018-3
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
    // AMD-001 is an older amendment, so the walk lists the latest one (079/D7)
    expect(fwd.out).toContain("AMD-003");
    expect(fwd.out).not.toMatch(/^\w+\s+AMD-001 /m);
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
    const b = await p.run("bundle", "AMD-003");
    expect(b.out).toMatch(/^-- AMD-003 \| docs\/spec\/amendments\.md:\d+/m);
    const bad = await p.run("context", "FR-099");
    expect(bad.code).not.toBe(0);
  });

  test("SCN-QRY-031-1 the labelled tasks reach recall 1.0 with precision and print no stale text", async () => {
    p = new Project(FIXTURE);
    const labelled = JSON.parse(readFileSync(join(FIXTURE, "labelled.json"), "utf8")) as { input: string; expected: string[]; absent: string[] }[];
    const stale = JSON.parse(readFileSync(join(FIXTURE, "stale.json"), "utf8")) as string[];
    expect(labelled.length).toBeGreaterThanOrEqual(4);
    let staleHits = 0;
    for (const t of labelled) {
      const r = await p.run("context", t.input, "--json");
      expect(r.code, r.err).toBe(0);
      const doc = JSON.parse(r.out) as { text: string; blocks: { id: string; current?: string }[] };
      // an ID counts as reached when a card holds it or prints its text as the current entry
      const got = new Set<string>(doc.blocks.flatMap((b) => (b.current ? [b.id, b.current] : [b.id])));
      const hit = t.expected.filter((e) => got.has(e));
      expect(hit.length / t.expected.length, `${t.input}: got ${[...got].join(" ")}`).toBe(1);
      // precision: an ID that must stay out is no card and no current entry
      for (const a of t.absent) expect(got.has(a), `${t.input}: ${a} must stay out`).toBe(false);
      staleHits += stale.filter((s) => doc.text.toLowerCase().includes(s)).length;
    }
    expect(staleHits).toBe(0);
  });

  test("the current text of FR-001 is the latest amendment at any depth", async () => {
    p = new Project(FIXTURE);
    const r = await p.run("context", "FR-001");
    expect(r.out).toMatch(/^-- FR-001 \| [^\n]*\| current: AMD-003$/m);
    expect(r.out).toContain("type row");
    expect((await p.run("check")).code).toBe(0);
  });
});
