// Covers: REQ-DIST-002, REQ-DIST-020, SCN-DIST-002-13
import { existsSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

describe("init and the OpenSpec layout", () => {
  test("SCN-DIST-002-13 init adds only the missing parts of the layout", async () => {
    p = new Project(null);
    p.write("openspec/specs/keep.txt", "mine\n");
    const r = await p.run("init");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain("openspec/changes/archive/");
    expect(r.out).toContain("openspec/config.yaml");
    expect(r.out).not.toContain("wrote openspec/specs/");
    expect(p.read("openspec/specs/keep.txt")).toBe("mine\n");
    expect(p.read("openspec/config.yaml")).toBe("schema: spec-driven\n");
    const again = await p.run("init");
    expect(again.out).toContain("nothing to do");
  });

  test("SCN-DIST-002-13 a config.yml counts as the config and init makes no second one", async () => {
    p = new Project(null);
    p.write("openspec/config.yml", "schema: spec-driven\ncontext: mine\n");
    expect((await p.run("init")).code).toBe(0);
    expect(existsSync(p.path("openspec/config.yaml"))).toBe(false);
    expect(p.read("openspec/config.yml")).toContain("context: mine");
  });

  test("SCN-DIST-002-13 a skills refresh in a project with spec-ctx.toml writes no layout", async () => {
    p = new Project(null);
    p.write("spec-ctx.toml", "");
    expect((await p.run("init", "--skills")).code).toBe(0);
    expect(existsSync(p.path("openspec"))).toBe(false);
  });

  test("SCN-DIST-002-13 init --schema merges into the config that init made", async () => {
    p = new Project(null);
    const r = await p.run("init", "--schema");
    expect(r.code, r.err).toBe(0);
    const cfg = p.read("openspec/config.yaml");
    expect(cfg.startsWith("schema: spec-driven\n")).toBe(true);
    expect(cfg).toContain("specctx id new");
  });
});
