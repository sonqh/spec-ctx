// Covers: REQ-IDX-004, REQ-IDX-016, REQ-IDX-017, SCN-IDX-004-5, SCN-IDX-004-6, SCN-IDX-004-7, SCN-IDX-016-4, SCN-IDX-016-5, SCN-IDX-017-4, SCN-IDX-017-5
import { rmSync, symlinkSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/families-repo");
let p: Project;
afterEach(() => p?.cleanup());
const of = (idx: any, id: string) => idx.entries.filter((e: any) => e.id === id);

const FR = `[[ids.kind]]
name = "fr"
pattern = 'FR-\\d{3}'
site = "heading"
level = 3
files = ["docs/spec/fr.md"]
`;

/** The fixture config with the fr table replaced by `fr`, or dropped when `fr` is empty. */
function withFr(fr: string): void {
  const cfg = p.read("spec-ctx.toml");
  const end = cfg.indexOf("[[ids.kind]]\nname = \"amendment\"");
  const at = cfg.indexOf("[[ids.kind]]\nname = \"fr\"");
  const start = at < 0 ? end : at;
  p.write("spec-ctx.toml", cfg.slice(0, start) + fr + (fr ? "\n" : "") + cfg.slice(end));
}

describe("SCN-IDX-004-5 a kind edit makes the index stale", () => {
  test("add, edit, swap, and remove each rebuild with no build", async () => {
    p = new Project(FIXTURE);
    withFr("");
    await p.build();
    expect((await p.run("bundle", "FR-001")).code).not.toBe(0);
    // add
    withFr(FR);
    let r = await p.run("bundle", "FR-001");
    expect(r.err).toContain("index rebuilt");
    expect(r.out).toContain("FR-001");
    // edit: the files limit moves away from fr.md
    withFr(FR.replace('files = ["docs/spec/fr.md"]', 'files = ["docs/spec/other.md"]'));
    r = await p.run("bundle", "FR-001");
    expect(r.err).toContain("index rebuilt");
    expect(r.code).not.toBe(0);
    // swap: the same declarations in another order
    withFr(FR);
    await p.run("bundle", "FR-001");
    const cfg = p.read("spec-ctx.toml");
    const a = cfg.indexOf("[[ids.kind]]\nname = \"fr\"");
    const b = cfg.indexOf("[[ids.kind]]\nname = \"amendment\"");
    p.write("spec-ctx.toml", cfg.slice(0, a) + cfg.slice(b) + "\n" + cfg.slice(a, b));
    r = await p.run("bundle", "FR-001");
    expect(r.err).toContain("index rebuilt");
    expect(r.out).toContain("FR-001");
    // remove every kind, the last one included
    p.write("spec-ctx.toml", cfg.slice(0, cfg.indexOf("[[ids.kind]]")));
    r = await p.run("bundle", "FR-001");
    expect(r.err).toContain("index rebuilt");
    expect(r.code).not.toBe(0);
    expect(JSON.parse(p.read(".ctx/index.json")).kinds).toBeUndefined();
  });
});

describe("SCN-IDX-004-6 a symlink target moves", () => {
  test("the key changes and the index rebuilds with equal mtimes", async () => {
    p = new Project(FIXTURE);
    p.write("x/a.md", "# A\n");
    p.write("x/b.md", "# B\n");
    const t = new Date(1600000000000);
    utimesSync(p.path("x/a.md"), t, t);
    utimesSync(p.path("x/b.md"), t, t);
    symlinkSync(p.path("x/a.md"), p.path("docs/spec/link.md"));
    const idx = await p.build();
    expect(idx.kinds.links).toEqual([["docs/spec/link.md", "x/a.md"]]);
    expect((await p.run("bundle", "FR-001")).err).not.toContain("index rebuilt");
    rmSync(p.path("docs/spec/link.md"));
    symlinkSync(p.path("x/b.md"), p.path("docs/spec/link.md"));
    const r = await p.run("bundle", "FR-001");
    expect(r.err).toContain("index rebuilt");
    expect(JSON.parse(p.read(".ctx/index.json")).kinds.links).toEqual([["docs/spec/link.md", "x/b.md"]]);
  });
});

describe("SCN-IDX-004-7 the kinds key and parity", () => {
  test("two reads are silent, an old index rebuilds once, and no kind writes no key", async () => {
    p = new Project(FIXTURE);
    await p.build();
    expect((await p.run("bundle", "FR-001")).err).not.toContain("index rebuilt");
    expect((await p.run("bundle", "FR-001")).err).not.toContain("index rebuilt");
    // an index of an older engine has no kinds key
    const old = JSON.parse(p.read(".ctx/index.json"));
    delete old.kinds;
    p.write(".ctx/index.json", JSON.stringify(old, null, 2) + "\n");
    const st = new Date(Date.now() + 60000);
    utimesSync(p.path(".ctx/index.json"), st, st);
    expect((await p.run("bundle", "FR-001")).err).toContain("index rebuilt");
    expect((await p.run("bundle", "FR-001")).err).not.toContain("index rebuilt");
    // a repo with no kind
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").split("[[ids.kind]]")[0]!);
    const idx = await p.build();
    expect("kinds" in idx).toBe(false);
  });
});

describe("SCN-IDX-016-4 and SCN-IDX-016-5 a pattern runs alone", () => {
  test("an anchored pattern defines its ID and links from a requirement and a decision", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace("pattern = 'AMD-\\d{3}'", () => "pattern = '^AMD-\\d{3}$'"));
    p.write("openspec/specs/x/spec.md", "# x\n\n## Requirements\n\n### Requirement: REQ-XX-001 One\nThe system SHALL work.\n\nRefs: AMD-001\n");
    p.write("openspec/changes/001-x/design.md", "# Design\n\n## Decisions\n\n- D1 Keep it. Refs: AMD-001, REQ-XX-001\n");
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace('specs = ["docs/spec/**/*.md"]', 'specs = ["docs/spec/**/*.md", "openspec/specs/**/*.md"]'));
    const idx = await p.build();
    expect(of(idx, "AMD-001")).toHaveLength(1);
    expect(of(idx, "REQ-XX-001")[0].refs).toEqual(["AMD-001"]);
    expect(of(idx, "001/D1")[0].refs).toEqual(["AMD-001", "REQ-XX-001"]);
    const r = await p.run("related", "AMD-001");
    expect(r.out).toContain("REQ-XX-001");
    expect(r.out).toContain("001/D1");
  });

  test("a named group gives one config error and exit 2", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", '[[ids.kind]]\nname = "fr"\npattern = \'FR-(?<n>\\d{3})\'\nsite = "heading"\n');
    const r = await p.run("build");
    expect(r.code).toBe(2);
    const lines = r.err.trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("pattern");
  });
});

describe("SCN-IDX-017-4 built-in shapes stay built in", () => {
  test.each([["a", "openspec"], ["z", "openspec"]])("in either file order (doc dir %s)", async (dir) => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml")
      .replace('specs = ["docs/spec/**/*.md"]', `specs = ["docs/spec/**/*.md", "${dir}docs/**/*.md", "openspec/specs/**/*.md"]`)
      + `\n[[ids.kind]]\nname = "any"\npattern = '[A-Za-z0-9/.-]+'\nsite = "heading"\nlevel = 3\nfiles = ["${dir}docs/**"]\n`);
    p.write("openspec/changes/001-x/tasks.md", "## 1. A\n\n- [ ] 1.2 Real task [REQ-XX-001] Verify: `true`\n");
    p.write("openspec/changes/001-x/design.md", "# Design\n\n## Decisions\n\n- D1 Real decision.\n");
    p.write("openspec/specs/x/spec.md", "# x\n\n## Requirements\n\n### Requirement: REQ-XX-001 One\nThe system SHALL work.\n");
    p.write(`${dir}docs/id.md`, "# Notes\n\n### 001/1.2 Fake task\n\n### ADR-001 Fake\n\n### 001/D1 Fake\n\n### change/001 Fake\n\n### cap/x Fake\n\n### NOTE-1 Real one\n");
    const idx = await p.build();
    for (const id of ["001/1.2", "ADR-001", "001/D1", "change/001", "cap/x"]) {
      expect(idx.entries.filter((e: any) => e.id === id && e.kind === "any"), id).toHaveLength(0);
    }
    expect(of(idx, "001/1.2")[0]).toMatchObject({ kind: "task" });
    expect(of(idx, "NOTE-1")[0]).toMatchObject({ kind: "any" });
  });
});

describe("SCN-IDX-017-5 a removed section", () => {
  test("a declared entry under REMOVED has status removed", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml")
      .replace('changes = ["openspec/changes/**/*.md"]', 'changes = ["openspec/changes/**/*.md", "work/**/*.md"]')
      .replace('files = ["docs/spec/fr.md"]', 'files = ["docs/spec/fr.md", "work/**"]'));
    p.write("work/002-drop/notes.md", "# Drop\n\n## REMOVED Requirements\n\n### FR-001 Export a report\n");
    const idx = await p.build();
    const fr = of(idx, "FR-001");
    expect(fr.find((e: any) => e.file === "work/002-drop/notes.md")).toMatchObject({ status: "removed", canonical: false });
    expect(fr.find((e: any) => e.file === "docs/spec/fr.md")).toMatchObject({ status: "active", canonical: true });
  });
});
