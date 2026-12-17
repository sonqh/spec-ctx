// Covers: REQ-IDX-017, REQ-IDX-018, SCN-IDX-017-1, SCN-IDX-017-2, SCN-IDX-017-3
import { afterEach, describe, expect, test } from "vitest";
import { join } from "node:path";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/families-repo");
let p: Project;
afterEach(() => p?.cleanup());
const of = (idx: any, id: string) => idx.entries.filter((e: any) => e.id === id);

describe("declared kinds in the scan", () => {
  test("SCN-IDX-017-1 a heading site, bare or in brackets, with refs", async () => {
    p = new Project(FIXTURE);
    const idx = await p.build();
    const fr1 = of(idx, "FR-001");
    expect(fr1).toHaveLength(1);
    expect(fr1[0]).toMatchObject({ kind: "fr", file: "docs/spec/fr.md", line: 3, title: "Export a report", status: "active", change: "main", canonical: true, refs: ["ADR-001"] });
    expect(fr1[0].text).toContain("csv file");
    // a bracketed ID is the same ID
    expect(of(idx, "FR-003")[0]).toMatchObject({ kind: "fr", title: "Share a report by link", refs: ["FR-001"] });
    // a label before the ID
    expect(of(idx, "AMD-001")[0]).toMatchObject({ kind: "amendment", title: "Export writes a header row", refs: ["FR-001"] });
    expect(idx.problems).toEqual([]);
  });

  test("SCN-IDX-017-2 a title site is the level 1 header of a file", async () => {
    p = new Project(FIXTURE);
    const idx = await p.build();
    expect(of(idx, "BUG-0042")[0]).toMatchObject({ kind: "bug", file: "bugs/BUG-0042.md", line: 1, title: "Export loses the last row", refs: ["FR-001", "AMD-001"] });
    expect(of(idx, "FB-007")[0]).toMatchObject({ kind: "feedback", refs: ["FR-003"] });
    // a title site holds only in the first 3 lines
    p.write("bugs/BUG-0044.md", "one\ntwo\nthree\n# BUG-0044 Late\n");
    expect(of(await p.build(), "BUG-0044")).toHaveLength(0);
  });

  test("SCN-IDX-017-3 files limit the sites", async () => {
    p = new Project(FIXTURE);
    p.write("docs/spec/other.md", "### FR-099 A note\nText.\n");
    p.write("decisions/ADR-002-note.md", "# ADR-002 Note\n\nSee FR-098 in text.\n\n### FR-098 Not a site\n");
    const idx = await p.build();
    expect(of(idx, "FR-099")).toHaveLength(0);
    expect(of(idx, "FR-098")).toHaveLength(0);
  });

  test("an ID that is longer than the pattern is no site", async () => {
    p = new Project(FIXTURE);
    p.append("docs/spec/fr.md", "\n### FR-0012 Too long\nText.\n\n### FR-12 Too short\n");
    const idx = await p.build();
    expect(idx.entries.filter((e: any) => e.kind === "fr").map((e: any) => e.id)).toEqual(["FR-001", "FR-002", "FR-003"]);
  });

  test("a scenario header after a declared header does not break the scan", async () => {
    p = new Project(FIXTURE);
    p.append("docs/spec/fr.md", "\n### Requirement: REQ-AA-001 A req\nText.\n\n### FR-004 After\n\n#### Scenario: SCN-AA-001-1 Late\n- **WHEN** x\n- **THEN** y\n");
    const idx = await p.build();
    expect(of(idx, "FR-004")).toHaveLength(1);
    expect(of(idx, "REQ-AA-001")[0].scenarios).toEqual([]);
  });

  test("an archived copy is history and the main one is canonical", async () => {
    // REQ-IDX-021 a changes glob outside openspec/, so the guard does not apply
    p = new Project(FIXTURE);
    p.write("work/archive/2026-01-01-001-old/notes.md", "### FR-001 Old title\nOld.\n");
    p.write("spec-ctx.toml", p.read("spec-ctx.toml")
      .replace('changes = ["openspec/changes/**/*.md"]', 'changes = ["openspec/changes/**/*.md", "work/**/*.md"]')
      .replace('files = ["docs/spec/fr.md"]', 'files = ["docs/spec/fr.md", "work/**/notes.md"]'));
    const es = of(await p.build(), "FR-001");
    expect(es).toHaveLength(2);
    expect(es.find((e: any) => e.file.includes("archive"))).toMatchObject({ status: "archived", canonical: false });
    expect(es.find((e: any) => !e.file.includes("archive"))).toMatchObject({ canonical: true });
  });

  test("a files glob under openspec is a config error (REQ-IDX-021)", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace('files = ["docs/spec/fr.md"]', 'files = ["docs/spec/fr.md", "openspec/changes/**/notes.md"]'));
    const r = await p.run("build");
    expect(r.code).toBe(2);
    expect(r.err).toContain("openspec/");
  });

  test("a design decision Refs line takes the ID of a declared kind", async () => {
    p = new Project(FIXTURE);
    p.write("openspec/changes/001-x/design.md", "## Decisions\n\n- D1 Export CSV. Refs: FR-001\n");
    const d = of(await p.build(), "001/D1");
    expect(d[0].refs).toEqual(["FR-001"]);
  });

  test("with no kind declared the ID shapes are the built-in ones", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").split("[[ids.kind]]")[0]!);
    const idx = await p.build();
    expect(idx.entries.filter((e: any) => !["req", "scn", "adr", "decision", "task", "code", "test", "change", "cap"].includes(e.kind))).toEqual([]);
  });

  test("a declared kind never takes over a built-in ID (078/D3)", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml") + "\n[[ids.kind]]\nname = \"rec\"\npattern = 'ADR-\\d+'\nsite = \"title\"\n");
    const idx = await p.build();
    expect(of(idx, "ADR-001")).toHaveLength(1);
    expect(of(idx, "ADR-001")[0]).toMatchObject({ kind: "adr", file: "decisions/ADR-001-csv-export.md" });
    // a longer ID is no built-in ID, so the declared kind holds it
    p.write("decisions/ADR-0100-long.md", "# ADR-0100 Long\n");
    expect(of(await p.build(), "ADR-0100")[0]).toMatchObject({ kind: "rec" });
  });

  test("a level 2 header of a declared kind ends the section of a delta and a design", async () => {
    // REQ-IDX-021 the reset runs only outside openspec/, so this case uses a changes glob under work/
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml")
      .replace('changes = ["openspec/changes/**/*.md"]', 'changes = ["openspec/changes/**/*.md", "work/**/*.md"]')
      .replace('files = ["docs/spec/amendments.md"]', 'files = ["docs/spec/amendments.md", "work/**"]'));
    const req = (id: string) => `### Requirement: ${id} T\nText.\n\n#### Scenario: SCN-${id.slice(4)}-1 S\n- **WHEN** a\n- **THEN** b\n`;
    p.write("work/005-ux/specs/alpha/spec.md", "## MODIFIED Requirements\n\n" + req("REQ-AAA-001") + "\n## Amendment: AMD-010 Mid\nText.\n\n" + req("REQ-AAA-009"));
    p.write("work/005-ux/design.md", "## Decisions\n\n- D1 First.\n\n## Amendment: AMD-011 Mid\nText.\n\n- A bullet after.\n");
    const idx = await p.build();
    expect(of(idx, "REQ-AAA-001")[0]).toMatchObject({ status: "modified" });
    expect(of(idx, "REQ-AAA-009")[0]).toMatchObject({ status: "active" });
    expect(of(idx, "AMD-010")).toHaveLength(1);
    expect(idx.entries.filter((e: any) => e.kind === "decision" && e.change === "005-ux").map((e: any) => e.id)).toEqual(["005/D1"]);
  });
});
