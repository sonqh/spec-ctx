// Covers: REQ-QRY-001, REQ-QRY-033, SCN-QRY-001-3, SCN-QRY-033-1, SCN-QRY-033-2, SCN-QRY-033-3
import { afterEach, describe, expect, test } from "vitest";
import { query } from "../../src/graph/query.ts";
import type { Entry } from "../../src/index/types.ts";
import { Project } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const req = (id: string, title: string, text: string): string => `### Requirement: ${id} ${title}\n${text}\n\n#### Scenario: SCN-${id.slice(4)}-1 Works\n- **WHEN** it runs\n- **THEN** it works\n\n`;

async function entriesOf(q: Project, specs: string): Promise<Entry[]> {
  q.write("openspec/specs/thing/spec.md", "## Purpose\nThing.\n\n## Requirements\n\n" + specs);
  return (await q.build()).entries as Entry[];
}

const ids = (hits: Entry[]): string[] => hits.map((e) => e.id);

describe("REQ-QRY-033 ranked query", () => {
  test("SCN-QRY-033-1 a term that repeats ranks first, though its id sorts after", async () => {
    p = new Project(null);
    const entries = await entriesOf(p, req("REQ-AA-001", "First one", "The system SHALL keep alpha once.") + req("REQ-ZZ-001", "First two", "The system SHALL keep alpha alpha alpha."));
    expect(ids(query(entries, ["alpha"], { kind: "req" }))).toEqual(["REQ-ZZ-001", "REQ-AA-001"]);
  });

  test("SCN-QRY-033-2 a hit in the id outranks a hit in the text", async () => {
    p = new Project(null);
    const entries = await entriesOf(p, req("REQ-OTHER-001", "Plain one", "The system SHALL keep boost.") + req("REQ-BOOST-001", "Plain two", "The system SHALL keep it."));
    expect(ids(query(entries, ["boost"], { kind: "req" }))).toEqual(["REQ-BOOST-001", "REQ-OTHER-001"]);
  });

  test("SCN-QRY-033-3 equal scores give the same order every run, sorted by id", async () => {
    p = new Project(null);
    const entries = await entriesOf(p, req("REQ-BB-001", "Same name", "The system SHALL keep gamma.") + req("REQ-AA-001", "Same name", "The system SHALL keep gamma."));
    const a = ids(query(entries, ["gamma"], { kind: "req" }));
    const b = ids(query(entries, ["gamma"], { kind: "req" }));
    expect(a).toEqual(["REQ-AA-001", "REQ-BB-001"]);
    expect(b).toEqual(a);
  });

  test("a repeated term counts once", async () => {
    p = new Project(null);
    const entries = await entriesOf(p, req("REQ-AA-001", "First one", "The system SHALL keep alpha beta.") + req("REQ-ZZ-001", "First two", "The system SHALL keep alpha alpha."));
    const once = ids(query(entries, ["alpha"], { kind: "req" }));
    expect(ids(query(entries, ["alpha", "alpha", "alpha"], { kind: "req" }))).toEqual(once);
  });

  test("SCN-QRY-001-3 the requirement ranks before its scenario for a part of its ID", async () => {
    p = new Project(null);
    const entries = await entriesOf(p, req("REQ-APPLY-007", "Revert", "`revert` SHALL restore.") + req("REQ-APPLY-005", "Lockfile status", "A revert keeps the lockfile."));
    expect(ids(query(entries, ["APPLY-007"]))[0]).toBe("REQ-APPLY-007");
  });
});
