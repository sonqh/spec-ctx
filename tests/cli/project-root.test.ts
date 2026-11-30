// Covers: REQ-CLI-018, REQ-CLI-017, SCN-CLI-018-1, SCN-CLI-018-2, SCN-CLI-018-3, SCN-CLI-018-4
import { existsSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

describe("project root", () => {
  test("SCN-CLI-018-1 neither marker gives exit 2 with the message, and the folder stays empty", async () => {
    p = new Project(null);
    for (const args of [["status"], ["build"]]) {
      const r = await p.run(...args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.err).toBe(`specctx: not a spec-ctx project (no spec-ctx.toml or openspec/ under ${p.root}). Run specctx init first.\n`);
    }
    expect(readdirSync(p.root)).toEqual([]);
  });

  test("SCN-CLI-018-2 spec-ctx.toml alone is a project", async () => {
    p = new Project(null);
    p.write("spec-ctx.toml", "");
    const r = await p.run("status");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain("not a spec-ctx project");
  });

  test("SCN-CLI-018-3 an openspec folder alone is a project", async () => {
    p = new Project(null);
    p.write("openspec/specs/.keep", "");
    const r = await p.run("status");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain("not a spec-ctx project");
  });

  test("SCN-CLI-018-4 new change stops before init and works after it", async () => {
    p = new Project(null);
    const no = await p.run("new", "change", "001-x");
    expect(no.code).toBe(2);
    expect(no.err).toContain("Run specctx init first.");
    expect(existsSync(p.path("openspec"))).toBe(false);
    expect((await p.run("init")).code).toBe(0);
    const yes = await p.run("new", "change", "001-x");
    expect(yes.code, yes.err).toBe(0);
    expect(existsSync(p.path("openspec/changes/001-x/.openspec.yaml"))).toBe(true);
  });
});
