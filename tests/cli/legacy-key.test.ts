// Covers: REQ-DIST-020, SCN-DIST-020-2
// 076 retires SCN-DIST-002-9 and SCN-DIST-002-10. The main spec holds them until archive, so this file names them.
// Covers: SCN-DIST-002-9, SCN-DIST-002-10
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const NOTE = "note: [gate] openspec has no effect. Remove the key.\n";

describe("the legacy key [gate] openspec", () => {
  test("SCN-DIST-020-2 the config loads, the note goes to stderr, and the output stays the same", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "");
    const plain = await p.run("gate", "--markdown", "openspec/**/*.md");
    const plainJson = await p.run("gate", "--markdown", "openspec/**/*.md", "--json");
    expect(plain.err).not.toContain("openspec has no effect");
    p.write("spec-ctx.toml", "[gate]\nopenspec = 5\n");
    const a = await p.run("gate", "--markdown", "openspec/**/*.md");
    const j = await p.run("gate", "--markdown", "openspec/**/*.md", "--json");
    expect(a.code, a.out + a.err).toBe(plain.code);
    expect(a.err).toContain(NOTE);
    expect(a.out).toBe(plain.out);
    expect(j.err).toContain(NOTE);
    expect(j.out).toBe(plainJson.out);
  });

  test("SCN-DIST-020-2 a command other than gate prints no note", async () => {
    p = new Project();
    p.write("spec-ctx.toml", '[gate]\nopenspec = "x"\n');
    const r = await p.run("status");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain("has no effect");
  });
});
