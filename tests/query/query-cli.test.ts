// Covers: REQ-QRY-001, REQ-QRY-034, SCN-QRY-034-1, SCN-QRY-034-2, SCN-QRY-034-3
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { PARITY_FIXTURE, Project } from "../helpers.ts";

const NOTE = "note: no entry holds every term. These entries hold some of them.\n";
let p: Project;
let q: Project;
beforeAll(async () => {
  p = new Project(PARITY_FIXTURE);
  await p.build();
  q = new Project(null);
  q.write(
    "openspec/specs/thing/spec.md",
    "## Purpose\nThing.\n\n## Requirements\n\n### Requirement: REQ-AA-001 First\nThe system SHALL keep alpha.\n\n#### Scenario: SCN-AA-001-1 Works\n- **WHEN** it runs\n- **THEN** it works\n",
  );
  await q.build();
});
afterAll(() => {
  p.cleanup();
  q.cleanup();
});

interface Hit {
  id: string;
  file: string;
  line: number;
  title: string;
  text?: string;
}

/** A copy of the score before 087: 3 per term in id, 2 in title, 1 in text, for each term as typed. */
function oldScore(h: Hit, terms: string[]): number {
  const idl = h.id.toLowerCase();
  const tl = h.title.toLowerCase();
  const xl = h.text ?? "";
  let s = 0;
  for (const t of terms) s += 3 * +idl.includes(t) + 2 * +tl.includes(t) + +xl.includes(t);
  return s;
}

describe("REQ-QRY-034 OR fallback", () => {
  test("SCN-QRY-034-1 no entry holds every term, so the entries with some terms print and stderr has the note", async () => {
    const r = await q.run("query", "alpha", "zzzz", "--kind", "req");
    expect(r.code).toBe(0);
    expect(r.out.split("\n").filter(Boolean).map((l) => l.split("  ")[0])).toEqual(["REQ-AA-001"]);
    expect(r.err).toBe(NOTE);
    const j = await q.run("query", "alpha", "zzzz", "--kind", "req", "--json");
    expect(j.code).toBe(0);
    expect(JSON.parse(j.out).map((e: Hit) => e.id)).toEqual(["REQ-AA-001"]);
    expect(j.err).toBe(NOTE);
  });

  test("a query with one term that nothing holds prints nothing and no note", async () => {
    const r = await q.run("query", "zzzz");
    expect(r.code).toBe(0);
    expect(r.out).toBe("");
    expect(r.err).toBe("");
  });

  test("SCN-QRY-034-2 an entry holds every term, so stderr is empty and --json is an array", async () => {
    const r = await p.run("query", "push", "main");
    expect(r.code).toBe(0);
    expect(r.out).not.toBe("");
    expect(r.err).toBe("");
    const j = await p.run("query", "push", "main", "--json");
    expect(Array.isArray(JSON.parse(j.out))).toBe(true);
    expect(j.err).toBe("");
  });

  test("SCN-QRY-034-3 --exact keeps the old rule and the old order", async () => {
    const none = await q.run("query", "alpha", "zzzz", "--exact");
    expect(none.code).toBe(0);
    expect(none.out).toBe("");
    expect(none.err).toBe("");
    const r = await p.run("query", "push", "main", "--exact", "--limit", "0", "--json");
    expect(r.code).toBe(0);
    expect(r.err).toBe("");
    const hits = JSON.parse(r.out) as Hit[];
    expect(hits.length).toBeGreaterThan(1);
    const want = [...hits].sort((a, b) => oldScore(b, ["push", "main"]) - oldScore(a, ["push", "main"]) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) || a.line - b.line);
    expect(hits.map((h) => h.id)).toEqual(want.map((h) => h.id));
  });
});
