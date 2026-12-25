// Covers: REQ-IDX-026, REQ-IDX-027, REQ-IDX-028
import { afterEach, describe, expect, test } from "vitest";
import { join } from "node:path";
import { loadConfig } from "../../src/config.ts";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/families-repo");
let p: Project;
afterEach(() => p?.cleanup());
const of = (idx: any, id: string) => idx.entries.filter((e: any) => e.id === id);
const citing = (idx: any, id: string) => idx.entries.filter((e: any) => (e.kind === "code" || e.kind === "test") && e.refs.includes(id));
const FRONT = "---\nid: BUG-0050\nstatus: open\nrefs: [FR-001]\n---\n";
/** the fixture, with `extra` in the table of the kind fr */
function withKey(extra: string): Project {
  const q = new Project(FIXTURE);
  q.write("spec-ctx.toml", q.read("spec-ctx.toml").replace('name = "fr"\n', `name = "fr"\n${extra}\n`));
  return q;
}

describe("front matter", () => {
  test("SCN-IDX-026-1 a title below front matter keeps its line number", async () => {
    p = new Project(FIXTURE);
    p.write("bugs/BUG-0050.md", `${FRONT}# BUG-0050 Report loses rows\n\nRefs: FR-001\n`);
    p.write("decisions/ADR-002-x.md", "---\ndate: 2026-01-01\nowner: a\nstate: b\n---\n\n# ADR-002 A choice\n");
    p.write("bugs/BUG-0051.md", `${FRONT}one\ntwo\nthree\n# BUG-0051 Late\n`);
    const idx = await p.build();
    expect(of(idx, "BUG-0050")[0]).toMatchObject({ kind: "bug", line: 6, title: "Report loses rows", refs: ["FR-001"] });
    expect(of(idx, "ADR-002")[0]).toMatchObject({ kind: "adr", line: 7 });
    expect(of(idx, "BUG-0051")).toHaveLength(0);
  });

  test("SCN-IDX-026-2 an open block or a horizontal rule is no front matter", async () => {
    p = new Project(FIXTURE);
    p.write("bugs/BUG-0050.md", "---\n# BUG-0050 No close\n");
    p.write("bugs/BUG-0051.md", "---\n\n# BUG-0051 A rule\n\n---\nText.\n");
    const idx = await p.build();
    expect(of(idx, "BUG-0050")).toHaveLength(1);
    expect(of(idx, "BUG-0051")).toHaveLength(1);
  });

  test("SCN-IDX-026-3 a comment in the front matter defines no ID", async () => {
    p = new Project(FIXTURE);
    p.write("bugs/BUG-0050.md", "---\n# BUG-0043 note\nid: x\n---\n# BUG-0050 Real\n");
    const idx = await p.build();
    expect(of(idx, "BUG-0043").map((e: any) => e.file)).toEqual(["bugs/BUG-0043.md"]);
    expect(of(idx, "BUG-0050")).toHaveLength(1);
  });
});

describe("code links of a declared kind", () => {
  test("SCN-IDX-027-1 a citation in the middle of a comment links both ways", async () => {
    p = withKey("code = true");
    p.write("src/mid.ts", "const a = 1; // the export (see FR-001) writes a file\n");
    p.write("tests/mid.test.ts", 'test("writes a file, FR-001: rows", () => {});\n');
    const idx = await p.build();
    expect(citing(idx, "FR-001").filter((e: any) => e.file.includes("mid")).map((e: any) => [e.id, e.kind])).toEqual([["src/mid.ts:1", "code"], ["tests/mid.test.ts:1", "test"]]);
    const r = await p.run("context", "FR-001");
    expect(r.out).toContain("-- src/mid.ts:1 | src/mid.ts:1 | active | implements FR-001 | tagged");
    expect(r.out).toContain("-- tests/mid.test.ts:1 | tests/mid.test.ts:1 | active | covers FR-001 | tagged");
  });

  test("SCN-IDX-027-2 one entry for each file and ID, at the first line", async () => {
    p = withKey("code = true");
    p.write("src/many.ts", "// FR-001 a\n// FR-001, FR-002 b\n// FR-001 c\n");
    const idx = await p.build();
    expect(citing(idx, "FR-001").filter((e: any) => e.file === "src/many.ts").map((e: any) => e.line)).toEqual([1]);
    expect(citing(idx, "FR-002").filter((e: any) => e.file === "src/many.ts").map((e: any) => e.line)).toEqual([2]);
  });

  test("SCN-IDX-027-3 a longer token is no citation", async () => {
    p = withKey("code = true");
    p.write("src/long.ts", "// FR-0011 X_FR-001 FR-001-b REQ-AA-001\n");
    const idx = await p.build();
    expect(citing(idx, "FR-001").filter((e: any) => e.file === "src/long.ts")).toEqual([]);
    // the tag rule of a REQ does not change
    expect(citing(idx, "REQ-AA-001").filter((e: any) => e.file === "src/long.ts")).toEqual([]);
  });

  test("SCN-IDX-027-4 off by default, and a bad value is a config error", async () => {
    for (const extra of ["", "code = false"]) {
      p = withKey(extra);
      p.write("src/off.ts", "// FR-001 a\n");
      const idx = await p.build();
      expect(citing(idx, "FR-001").filter((e: any) => e.file === "src/off.ts")).toEqual([]);
      expect(JSON.stringify(idx.kinds)).not.toContain('"code"');
      p.cleanup();
    }
    p = withKey('code = "yes"');
    expect(() => loadConfig(p.root)).toThrow(/ids\.kind\[0\]\.code must be true or false/);
    expect((await p.run("check")).code).toBe(2);
  });
});

test("SCN-IDX-028-1 Refs none names no ID", async () => {
  p = new Project(FIXTURE);
  p.write("bugs/BUG-0050.md", "# BUG-0050 A\n\nRefs: none\n");
  p.write("bugs/BUG-0051.md", "# BUG-0051 B\n\nRefs: ADR-001, none\n");
  const r = await p.run("check");
  expect(r.out).not.toContain("BUG-0050.md");
  expect(r.out).toMatch(/BUG-0051\.md:3\s+bad-ref\s+none/);
});
