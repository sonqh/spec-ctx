// Covers: REQ-CHK-025, SCN-CHK-025-1, SCN-CHK-025-2, SCN-CHK-025-3, SCN-CHK-025-4, SCN-CHK-025-5, SCN-CHK-025-6
import { afterEach, describe, expect, test } from "vitest";
import { Project, type Run } from "../helpers.ts";

const TOML = `[scan]
specs = ["docs/spec/**/*.md"]
changes = ["openspec/changes/**/*.md"]
decisions = ["decisions/*.md"]
code = ["src/**"]
tests = ["tests/**"]

[[ids.kind]]
name = "fr"
pattern = 'FR-\\d{3}'
site = "heading"
level = 3
files = ["docs/spec/fr.md"]

[[ids.kind]]
name = "amendment"
pattern = '(?:AMD|PATCH)-\\d{3}'
site = "heading"
level = 2
files = ["docs/spec/amd.md"]
`;
const FR = "# FR\n\n### FR-001 One\nText one.\n\n### FR-004 Four\nText four.\n\n### FR-005 Five\nText five.\n";
const amd = (id: string, ...lines: string[]): string => `## ${id} Title\nBody of ${id}.\n\n${lines.join("\n")}\n\n`;
let p: Project;
afterEach(() => p?.cleanup());

async function check(amends: string, extra: (q: Project) => void = () => {}): Promise<Run> {
  p = new Project(null);
  p.write("spec-ctx.toml", TOML);
  p.write("docs/spec/fr.md", FR);
  p.write("docs/spec/amd.md", "# Amendments\n\n" + amends);
  p.write("decisions/ADR-001-x.md", "# ADR-001 X\n\nText.\n");
  extra(p);
  await p.build();
  return p.run("check");
}
const rules = (r: Run): string[] => r.out.split("\n").filter((l) => /\.md:\d+ +(amend-|dangling-ref|bad-ref)/.test(l));

describe("amendment edge rules", () => {
  test("a clean repository passes", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-001") + amd("AMD-002", "Amends: AMD-001") + amd("AMD-003", "Supersedes: FR-004"));
    expect(r.code, r.out).toBe(0);
    expect(rules(r)).toEqual([]);
  });

  test("SCN-CHK-025-1 a cycle", async () => {
    const r = await check(amd("AMD-001", "Amends: AMD-002") + amd("AMD-002", "Amends: AMD-001"));
    expect(r.code).toBe(1);
    expect(rules(r).filter((l) => l.includes("amend-cycle")).length).toBe(2);
  });

  test("a self edge and a supersede cycle are cycles", async () => {
    const r = await check(amd("AMD-001", "Amends: AMD-001"), (q) => q.append("docs/spec/fr.md", "\nSupersedes: FR-005\n"));
    expect(r.code).toBe(1);
    expect(rules(r).some((l) => l.includes("amend-cycle") && l.includes("AMD-001"))).toBe(true);
  });

  test("SCN-CHK-025-2 rivals with different prefixes", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-001") + amd("PATCH-002", "Amends: FR-001"));
    expect(r.code).toBe(1);
    expect(rules(r).some((l) => l.includes("amend-order") && l.includes("FR-001"))).toBe(true);
  });

  test("a chain with different prefixes is amend-order", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-001") + amd("PATCH-002", "Amends: AMD-001"));
    expect(r.code).toBe(1);
    expect(rules(r).filter((l) => l.includes("amend-order")).length).toBe(1);
    expect(rules(r).some((l) => l.includes("amend-order") && l.includes("FR-001"))).toBe(true);
  });

  test("SCN-CHK-025-3 amended and superseded at once", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-004") + amd("AMD-002", "Supersedes: FR-004"));
    expect(r.code).toBe(1);
    expect(rules(r).some((l) => l.includes("amend-superseded") && l.includes("FR-004"))).toBe(true);
  });

  test("SCN-CHK-025-4 a decision or a task is no target", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-001, AMD-002") + amd("AMD-002", "Supersedes: FR-001"));
    // AMD-002 is a declared kind, so the pair is amended and superseded. No target-kind finding.
    expect(rules(r).some((l) => l.includes("amend-target"))).toBe(false);
    const t = await check(amd("AMD-001", "Amends: REQ-AAA-001"), (q) =>
      q.write("docs/spec/req.md", "### Requirement: REQ-AAA-001 R\nText.\n\n#### Scenario: SCN-AAA-001-1 S\n- **WHEN** a\n- **THEN** b\n"));
    expect(rules(t).some((l) => l.includes("amend-target"))).toBe(false);
  });

  test("SCN-CHK-025-5 a missing target is dangling-ref and nothing else", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-099"));
    expect(r.code).toBe(1);
    const l = rules(r);
    expect(l.filter((x) => x.includes("dangling-ref")).length).toBe(1);
    expect(l.some((x) => x.includes("amend-"))).toBe(false);
  });

  test("a target on a Refs line too gives one dangling-ref", async () => {
    const r = await check(amd("AMD-001", "Amends: FR-099", "Refs: FR-099"));
    expect(rules(r).filter((x) => x.includes("dangling-ref")).length).toBe(1);
  });

  test("SCN-CHK-025-6 an ADR target", async () => {
    const r = await check(amd("AMD-001", "Amends: ADR-001"));
    expect(r.code).toBe(1);
    expect(rules(r).some((l) => l.includes("amend-target") && l.includes("ADR-001"))).toBe(true);
  });
});
