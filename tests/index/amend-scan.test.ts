// Covers: REQ-IDX-019, SCN-IDX-019-1, SCN-IDX-019-2, SCN-IDX-019-3
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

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
pattern = 'AMD-\\d{3}'
site = "heading"
level = 2
files = ["docs/spec/amd.md"]
`;
let p: Project;
afterEach(() => p?.cleanup());
const of = (idx: any, id: string) => idx.entries.filter((e: any) => e.id === id)[0];

function repo(amd: string): Project {
  const q = new Project(null);
  q.write("spec-ctx.toml", TOML);
  q.write("docs/spec/fr.md", "# FR\n\n### FR-001 One\nText one.\n\n### FR-002 Two\nText two.\n\n### FR-003 Three\nText three.\n");
  q.write("docs/spec/amd.md", amd);
  return q;
}

describe("amendment edge lines", () => {
  test("SCN-IDX-019-1 the lines are read, a list too, and the targets join refs once", async () => {
    p = repo("# A\n\n## AMD-001 First\nNew text.\n\nAmends: FR-001\nRefs: FR-001\n\n## AMD-002 Second\nNewer.\n\nSupersedes: FR-002, FR-003\nRefs: FR-002\n");
    const idx = await p.build();
    expect(of(idx, "AMD-001")).toMatchObject({ amends: ["FR-001"], refs: ["FR-001"] });
    expect(of(idx, "AMD-001").supersedes).toBeUndefined();
    expect(of(idx, "AMD-002")).toMatchObject({ supersedes: ["FR-002", "FR-003"], refs: ["FR-002", "FR-003"] });
    expect(idx.problems).toEqual([]);
  });

  test("SCN-IDX-019-2 text that is no ID gives bad-ref", async () => {
    p = repo("# A\n\n## AMD-001 First\nNew text.\n\nAmends: see above\n");
    const idx = await p.build();
    expect(idx.problems.map((x: any[]) => [x[2], x[3]])).toEqual([["bad-ref", "see above"]]);
    expect(of(idx, "AMD-001").amends).toBeUndefined();
  });

  test("SCN-IDX-019-3 a repository with no edge line has neither field", async () => {
    p = repo("# A\n\n## AMD-001 First\nNew text.\n\nRefs: FR-001\n");
    const idx = await p.build();
    for (const e of idx.entries) {
      expect("amends" in e).toBe(false);
      expect("supersedes" in e).toBe(false);
    }
  });

  test("an edge line in a code fence is no edge", async () => {
    p = repo("# A\n\n## AMD-001 First\nNew text.\n\n```\nAmends: FR-001\n```\n");
    const idx = await p.build();
    expect(of(idx, "AMD-001").amends).toBeUndefined();
  });
});
