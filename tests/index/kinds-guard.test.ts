// Covers: REQ-IDX-021, SCN-IDX-021-1, SCN-IDX-021-2, SCN-IDX-021-3, SCN-IDX-021-4, SCN-IDX-004-6
import { rmSync, symlinkSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { underOpenspec } from "../../src/config.ts";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/families-repo");
let p: Project;
afterEach(() => p?.cleanup());
const of = (idx: any, id: string) => idx.entries.filter((e: any) => e.id === id);
const REQ = "# x\n\n## Requirements\n\n### Requirement: REQ-XX-001 One\nThe system SHALL work.\n\n#### Scenario: SCN-XX-001-1 S\n- **WHEN** a\n- **THEN** b\n";

/** A project whose kinds `fr` (heading) and `bug` (title) have no files limit and see openspec/ and docs/. */
function broad(extraScan = ""): Project {
  const q = new Project(FIXTURE);
  q.write("spec-ctx.toml", `[scan]
specs = ["docs/**/*.md", "openspec/specs/**/*.md"${extraScan}]
changes = ["openspec/changes/**/*.md"]
decisions = ["decisions/*.md", "bugs/*.md"]
code = ["src/**"]
tests = ["tests/**"]

[[ids.kind]]
name = "fr"
pattern = 'FR-\\d{3}'
site = "heading"

[[ids.kind]]
name = "bug"
pattern = 'BUG-\\d{4}'
site = "title"
`);
  return q;
}

describe("SCN-IDX-021-1 a files glob under openspec", () => {
  test.each(["openspec/specs/**", "./openspec/specs/**", "docs/../openspec/changes/**", "openspec\\specs\\**"])("%s is a config error", async (glob) => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace('files = ["docs/spec/fr.md"]', `files = ['${glob}']`));
    const r = await p.run("build");
    expect(r.code).toBe(2);
    const lines = r.err.trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("files");
    expect(lines[0]).toContain("openspec/");
  });

  test("the path rule resolves dots and backslashes, and ignores case on Windows only", () => {
    expect(underOpenspec("openspec/specs/**")).toBe(true);
    expect(underOpenspec("./openspec/x.md")).toBe(true);
    expect(underOpenspec("docs/../openspec/x.md")).toBe(true);
    expect(underOpenspec("openspec\\specs\\x.md")).toBe(true);
    expect(underOpenspec("docs/openspec/x.md")).toBe(false);
    expect(underOpenspec("**/*.md")).toBe(false);
    expect(underOpenspec("OpenSpec/specs/x.md")).toBe(process.platform === "win32");
  });
});

describe("SCN-IDX-021-2 a broad glob", () => {
  test("both site shapes define IDs only outside openspec, in live and archived changes too", async () => {
    p = broad();
    p.write("openspec/specs/x/spec.md", "### FR-012 Export\nText.\n\n" + REQ);
    p.write("docs/spec/fr2.md", "### FR-012 Export\nText.\n");
    p.write("openspec/specs/y/spec.md", "# BUG-0099 In a spec\n\n" + REQ.replace(/XX/g, "YY"));
    p.write("openspec/changes/001-x/specs/x/spec.md", "## ADDED Requirements\n\n### FR-013 Live\nText.\n");
    p.write("openspec/changes/archive/2026-01-01-002-y/specs/x/spec.md", "## ADDED Requirements\n\n### FR-014 Archived\nText.\n");
    const idx = await p.build();
    expect(of(idx, "FR-012").map((e: any) => e.file)).toEqual(["docs/spec/fr2.md"]);
    expect(of(idx, "FR-013")).toHaveLength(0);
    expect(of(idx, "FR-014")).toHaveLength(0);
    expect(of(idx, "BUG-0099")).toHaveLength(0);
    expect(of(idx, "BUG-0042")).toHaveLength(1);
    expect(of(idx, "REQ-XX-001")).toHaveLength(1);
    expect(of(idx, "REQ-YY-001")).toHaveLength(1);
  });

  test("an explicit **/*.md files glob gets the same skip", async () => {
    p = broad();
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace("site = \"heading\"\n", "site = \"heading\"\nfiles = [\"**/*.md\"]\n"));
    p.write("openspec/specs/x/spec.md", "### FR-012 Export\nText.\n\n" + REQ);
    p.write("docs/spec/fr2.md", "### FR-012 Export\nText.\n");
    expect(of(await p.build(), "FR-012").map((e: any) => e.file)).toEqual(["docs/spec/fr2.md"]);
  });
});

describe("SCN-IDX-021-4 a path alias", () => {
  test("a file symlink into openspec defines no ID, and the spec still indexes", async () => {
    p = broad();
    p.write("openspec/specs/x/spec.md", "### FR-012 Export\nText.\n\n" + REQ);
    symlinkSync(p.path("openspec/specs/x/spec.md"), p.path("docs/link.md"));
    const idx = await p.build();
    expect(of(idx, "FR-012")).toHaveLength(0);
    expect(of(idx, "REQ-XX-001").map((e: any) => e.file)).toContain("openspec/specs/x/spec.md");
  });

  test("a symlinked scan base that points into openspec defines no ID", async () => {
    p = broad(', "alias/**/*.md"');
    p.write("openspec/specs/x/spec.md", "### FR-012 Export\nText.\n\n" + REQ);
    symlinkSync(p.path("openspec/specs"), p.path("alias"), "dir");
    const idx = await p.build();
    expect(of(idx, "FR-012")).toHaveLength(0);
    expect(of(idx, "REQ-XX-001").map((e: any) => e.file)).toContain("alias/x/spec.md");
  });

  test("SCN-IDX-004-6 the entry goes away and comes back as the target moves, with no build", async () => {
    p = broad();
    p.write("x/a.md", "### FR-012 Export\nText.\n");
    p.write("openspec/specs/x/spec.md", "### FR-012 Export\nText.\n\n" + REQ);
    const t = new Date(1600000000000);
    utimesSync(p.path("x/a.md"), t, t);
    utimesSync(p.path("openspec/specs/x/spec.md"), t, t);
    symlinkSync(p.path("x/a.md"), p.path("docs/link.md"));
    await p.build();
    expect((await p.run("bundle", "FR-012")).out).toContain("docs/link.md");
    // into openspec/
    rmSync(p.path("docs/link.md"));
    symlinkSync(p.path("openspec/specs/x/spec.md"), p.path("docs/link.md"));
    let r = await p.run("bundle", "FR-012");
    expect(r.err).toContain("index rebuilt");
    expect(r.code).not.toBe(0);
    // and out again
    rmSync(p.path("docs/link.md"));
    symlinkSync(p.path("x/a.md"), p.path("docs/link.md"));
    r = await p.run("bundle", "FR-012");
    expect(r.err).toContain("index rebuilt");
    expect(r.out).toContain("docs/link.md");
  });
});

describe("SCN-IDX-021-3 a reference from a spec", () => {
  test("a requirement under openspec/specs links to a declared ID, and check --strict exits 0", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml")
      .replace('specs = ["docs/spec/**/*.md"]', 'specs = ["docs/**/*.md", "openspec/specs/**/*.md"]')
      .replace('files = ["docs/spec/fr.md"]', 'files = ["docs/**/*.md"]'));
    p.write("openspec/specs/export/spec.md", `# export Specification

## Purpose
The export capability writes reports to files that other tools can read.

## Requirements

### Requirement: REQ-EXP-001 Write a CSV file
The system SHALL write the report as a CSV file.

Refs: FR-001

#### Scenario: SCN-EXP-001-1 A report
- **WHEN** the user exports a report
- **THEN** the system writes a CSV file
`);
    // the tag is built at run time, so this repo does not read it as a link
    p.write("tests/export.test.ts", ["// Cov", "ers: REQ-EXP-001, SCN-EXP-001-1\n"].join(""));
    await p.build();
    const rel = await p.run("related", "FR-001");
    expect(rel.out).toContain("REQ-EXP-001");
    const r = await p.run("check", "--strict");
    expect(r.code, r.out).toBe(0);
    expect(r.out).not.toContain("bad-ref");
    expect(r.out).not.toContain("dangling-ref");
  });
});
