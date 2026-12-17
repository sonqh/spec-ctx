// Covers: REQ-CHK-024, SCN-CHK-024-1, SCN-CHK-024-2
import { afterEach, describe, expect, test } from "vitest";
import { join } from "node:path";
import { Project, REPO } from "../helpers.ts";

const FIXTURE = join(REPO, "tests/fixtures/families-repo");
let p: Project;
afterEach(() => p?.cleanup());

describe("declared kind without entry", () => {
  test("SCN-CHK-024-1 a wrong files key gives an advisory line and exit 0", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace('files = ["feedback/*.md"]', 'files = ["docs/nowhere/*.md"]'));
    for (const flags of [[], ["--strict"]]) {
      const r = await p.run("check", ...flags);
      expect(r.code, r.out).toBe(0);
      expect(r.out).toContain("kind-without-entry feedback");
      expect(r.out).not.toContain("kind-without-entry fr");
    }
    const g = await p.run("gate", "--strict");
    expect(g.out).not.toContain("kind-without-entry");
  });

  test("SCN-CHK-024-2 a kind with entries gives no line, and build prints none", async () => {
    p = new Project(FIXTURE);
    const b = await p.run("build");
    expect(b.out + b.err).not.toContain("kind-without-entry");
    const r = await p.run("check");
    expect(r.code, r.out).toBe(0);
    expect(r.out).not.toContain("kind-without-entry");
  });

  test("the guard skips the only site of a kind, so the kind gets the line (REQ-IDX-021)", async () => {
    p = new Project(FIXTURE);
    p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace('specs = ["docs/spec/**/*.md"]', 'specs = ["docs/spec/**/*.md", "openspec/specs/**/*.md"]')
      + "\n[[ids.kind]]\nname = \"note\"\npattern = 'NOTE-\\d+'\nsite = \"heading\"\n");
    p.write("openspec/specs/x/spec.md", "# x\n\n### NOTE-1 Only here\nText.\n");
    const r = await p.run("check");
    expect(r.out).toContain("kind-without-entry note");
  });

  test("a project with no declared kind gets no line", async () => {
    p = new Project();
    expect((await p.run("check")).out).not.toContain("kind-without-entry");
  });
});
