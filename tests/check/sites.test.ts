// Covers: REQ-CHK-022, SCN-CHK-022-1, SCN-CHK-022-2, SCN-CHK-022-3, SCN-CHK-022-4, SCN-CHK-022-5, SCN-IDX-017-5
import { afterEach, describe, expect, test } from "vitest";
import { join } from "node:path";
import { Project, REPO, type Run } from "../helpers.ts";

const REQ = (id: string, t = "Text") => `### Requirement: ${id} ${t}\nText.\n\n#### Scenario: SCN-${id.slice(4)}-1 S\n- **WHEN** a\n- **THEN** b\n`;
let p: Project;
afterEach(() => p?.cleanup());

async function check(): Promise<Run> {
  await p.build();
  return p.run("check");
}
const dups = (r: Run): string[] => r.out.split("\n").filter((l) => l.includes("  duplicate-id  "));

describe("one definition site", () => {
  test("SCN-CHK-022-1 two main spec files name the first site", async () => {
    p = new Project();
    p.write("openspec/specs/beta/spec.md", "## Purpose\n\nBeta.\n\n## Requirements\n\n" + REQ("REQ-AAA-001"));
    const r = await check();
    expect(r.code, r.out).toBe(1);
    const l = dups(r);
    expect(l.some((x) => x.includes("REQ-AAA-001") && x.includes("first at openspec/specs/alpha/spec.md:"))).toBe(true);
    expect(l.some((x) => x.startsWith("openspec/specs/beta/spec.md:"))).toBe(true);
  });

  test("SCN-CHK-022-2 a spec file and a decision file", async () => {
    p = new Project();
    p.write("decisions/ADR-009-x.md", "# ADR-009 X\n\n" + REQ("REQ-AAA-001"));
    const r = await check();
    expect(r.code, r.out).toBe(1);
    expect(dups(r).length).toBeGreaterThan(0);
    // an ADR title and a second ADR title
    p = new Project();
    p.write("decisions/ADR-001-again.md", "# ADR-001 Again\n");
    expect(dups(await check()).some((x) => x.includes("ADR-001"))).toBe(true);
  });

  test("SCN-CHK-022-3 two sites of a declared kind, in one file or two", async () => {
    p = new Project(join(REPO, "tests/fixtures/families-repo"));
    expect((await check()).code).toBe(0);
    p.append("docs/spec/fr.md", "\n### FR-001 Again\nText.\n");
    let r = await check();
    expect(r.code, r.out).toBe(1);
    expect(dups(r).some((x) => x.includes("FR-001") && x.includes("first at docs/spec/fr.md:3"))).toBe(true);
    p.cleanup();
    p = new Project(join(REPO, "tests/fixtures/families-repo"));
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace('files = ["docs/spec/fr.md"]', 'files = ["docs/spec/*.md"]'));
    p.write("docs/spec/more.md", "### FR-002 Second site\nText.\n");
    r = await check();
    expect(dups(r).some((x) => x.startsWith("docs/spec/more.md:1") && x.includes("FR-002"))).toBe(true);
    // a record file that repeats a bug ID
    p.write("bugs/BUG-0042b.md", "# BUG-0042 Copy\n");
    expect(dups(await check()).some((x) => x.includes("BUG-0042") && x.includes("first at bugs/BUG-0042.md:1"))).toBe(true);
  });

  test("SCN-IDX-017-5 a declared entry under REMOVED is no second site", async () => {
    p = new Project(join(REPO, "tests/fixtures/families-repo"));
    p.write("spec-ctx.toml", p.read("spec-ctx.toml")
      .replace('changes = ["openspec/changes/**/*.md"]', 'changes = ["openspec/changes/**/*.md", "work/**/*.md"]')
      .replace('files = ["docs/spec/fr.md"]', 'files = ["docs/spec/fr.md", "work/**"]'));
    p.write("work/002-drop/notes.md", "# Drop\n\n## REMOVED Requirements\n\n### FR-001 Export a report\n");
    let r = await check();
    expect(dups(r), r.out).toEqual([]);
    // the same header under ADDED is a second site
    p.write("work/002-drop/notes.md", "# Drop\n\n## ADDED Requirements\n\n### FR-001 Export a report\n");
    r = await check();
    expect(dups(r).some((x) => x.includes("FR-001"))).toBe(true);
  });

  test("SCN-CHK-022-4 a MODIFIED block is not a site", async () => {
    p = new Project();
    p.write("openspec/changes/005-ux/specs/alpha/spec.md", "## MODIFIED Requirements\n\n" + REQ("REQ-AAA-001"));
    const r = await check();
    expect(dups(r)).toEqual([]);
    // an ADDED block of the same ID is a second site
    p.write("openspec/changes/005-ux/specs/alpha/spec.md", "## ADDED Requirements\n\n" + REQ("REQ-AAA-001"));
    expect(dups(await check()).length).toBeGreaterThan(0);
  });

  test("SCN-CHK-022-5 an archived copy is history", async () => {
    p = new Project();
    p.write("openspec/changes/archive/2026-01-01-002-old/specs/alpha/spec.md", "## ADDED Requirements\n\n" + REQ("REQ-AAA-001"));
    expect(dups(await check())).toEqual([]);
  });

  test("a declared kind is a link target, so a ref to a missing ID is dangling", async () => {
    p = new Project(join(REPO, "tests/fixtures/families-repo"));
    p.append("bugs/BUG-0043.md", "Refs: FR-002, FR-777\n");
    const r = await check();
    expect(r.out).toContain("dangling-ref  FR-777");
    expect(r.out).not.toContain("dangling-ref  FR-002");
  });
});
