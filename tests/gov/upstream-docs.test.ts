// Covers: REQ-GOV-021, SCN-GOV-021-1, SCN-GOV-021-2, SCN-GOV-021-3, SCN-GOV-021-4
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");
const PAGE = read("docs/upstream.md");

/** The rows of the contract table, keyed by C1 to C7. Each row has the four cells. */
function rows(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const line of PAGE.split("\n")) {
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length === 4 && /^C[1-7]$/.test(cells[0] as string)) out[cells[0] as string] = cells;
  }
  return out;
}

describe("docs/upstream.md", () => {
  test("SCN-GOV-021-1 a row for each of C1 to C7 names a test and a weekly check, and the files exist", () => {
    const r = rows();
    expect(Object.keys(r)).toEqual(["C1", "C2", "C3", "C4", "C5", "C6", "C7"]);
    for (const [id, cells] of Object.entries(r)) {
      const tests = [...(cells[2] as string).matchAll(/`(tests\/[^`\s]+)`/g)].map((m) => m[1] as string);
      const checks = [...(cells[3] as string).matchAll(/`(scripts\/[^`\s]+)/g)].map((m) => m[1] as string);
      expect(tests.length, id).toBeGreaterThan(0);
      expect(checks.length, id).toBeGreaterThan(0);
      for (const f of [...tests, ...checks]) expect(existsSync(join(REPO, f)), `${id} ${f}`).toBe(true);
    }
  });

  test("SCN-GOV-021-2 C5 and C7 name their writers", () => {
    const r = rows();
    for (const w of ["adopt", "new change", "archive", "init"]) expect(r.C5?.[1]).toContain(w);
    expect(r.C7?.[1]).toContain("config.yaml");
    expect(r.C7?.[1]).toContain(".openspec.yaml");
  });

  test("SCN-GOV-021-3 the page covers the overlap, the opt in, the authority, and drift", () => {
    for (const w of ["archive", "new change", "validate", "[gate] openspec", "upstream-drift"]) expect(PAGE, w).toContain(w);
    expect(PAGE).toContain("OpenSpec is the authority on the grammar");
    expect(PAGE).toContain("with or without the OpenSpec CLI");
  });

  test("SCN-GOV-021-4 the reference and the README link the page, and the page keeps the wording rules", () => {
    expect(read("docs/reference.md")).toContain("upstream.md");
    expect(read("README.md")).toContain("docs/upstream.md");
    for (const w of ["needs no OpenSpec", "starts no OpenSpec", "official", "endorsed", "supported by OpenSpec", "community"]) expect(PAGE.toLowerCase(), w).not.toContain(w.toLowerCase());
  });
});
