// Covers: REQ-IDX-021, SCN-IDX-021-3
// The contract of 091/D5, offline. The native archive keeps the header and the Refs line of a requirement that links to a declared ID.
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/kinds-contract");
const MAIN = "openspec/specs/export/spec.md";
const HEADER = "### Requirement: REQ-EXP-002 Export as CSV";
let p: Project;
afterEach(() => p?.cleanup());

const relatedLines = (out: string) => out.split("\n").filter((l) => l.includes("ref to FR-012")).map((l) => l.split(/\s+/)[1]);

describe("kinds-contract", () => {
  test("the native archive keeps the header and the Refs line, and related still links both", async () => {
    p = new Project(FIXTURE);
    const before = await p.run("related", "FR-012");
    expect(before.code, before.err).toBe(0);
    expect(relatedLines(before.out).sort()).toEqual(["REQ-EXP-001", "REQ-EXP-002"]);

    const a = await p.run("archive", "add-csv", "-y");
    expect(a.code, a.out + a.err).toBe(0);

    const text = p.read(MAIN);
    const lines = text.split("\n");
    const at = lines.indexOf(HEADER);
    expect(at).toBeGreaterThan(0);
    expect(lines.slice(at, at + 4)).toEqual([HEADER, "The system SHALL export a report as a CSV file.", "", "Refs: FR-012"]);
    expect(text).toContain("### Requirement: REQ-EXP-001 Export as JSON\nThe system SHALL export a report as a JSON file.\n\nRefs: FR-012\n");

    const after = await p.run("related", "FR-012");
    expect(after.code, after.err).toBe(0);
    expect(relatedLines(after.out).sort()).toEqual(["REQ-EXP-001", "REQ-EXP-002"]);
    expect(after.out).toContain(`${MAIN}:`);
    expect(after.out).not.toContain("openspec/changes/add-csv");

    const idx = await p.build();
    expect(idx.entries.filter((e: any) => e.id === "FR-012").map((e: any) => e.file)).toEqual(["docs/fr.md"]);
    const c = await p.run("check", "--strict");
    expect(c.out).not.toMatch(/bad-ref|dangling-ref/);
  });
});
