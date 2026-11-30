// Covers: REQ-IDX-016, SCN-IDX-016-1, SCN-IDX-016-2, SCN-IDX-016-3
import { afterEach, describe, expect, test } from "vitest";
import { defaults, loadConfig } from "../../src/config.ts";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const kind = (body: string): string => `[[ids.kind]]\n${body}\n`;

describe("ids.kind config", () => {
  test("SCN-IDX-016-1 a valid kind loads with level 3", () => {
    p = new Project();
    p.write("spec-ctx.toml", kind('name = "fr"\npattern = "FR-\\\\d{3}"\nsite = "heading"'));
    const k = loadConfig(p.root).ids.kinds;
    expect(k).toEqual([{ name: "fr", pattern: "FR-\\d{3}", site: "heading", level: 3, label: null, files: [] }]);
  });

  test("a title kind, a label, a level, and files load", () => {
    p = new Project();
    p.write("spec-ctx.toml", kind('name = "bug"\npattern = "BUG-\\\\d{4}"\nsite = "title"\nfiles = "bugs/*.md"')
      + kind('name = "amd"\npattern = "AMD-\\\\d+"\nsite = "heading"\nlevel = 2\nlabel = "Amendment:"'));
    const k = loadConfig(p.root).ids.kinds;
    expect(k[0]).toMatchObject({ name: "bug", site: "title", level: 1, files: ["bugs/*.md"] });
    expect(k[1]).toMatchObject({ name: "amd", level: 2, label: "Amendment:" });
  });

  test("SCN-IDX-016-2 each bad declaration gives one line that names the key", () => {
    const bad: [string, RegExp][] = [
      ['name = "Req"\npattern = "X-\\\\d"\nsite = "heading"', /ids\.kind\[0\]\.name .*built-in/],
      ['name = "CAP"\npattern = "X-\\\\d"\nsite = "heading"', /ids\.kind\[0\]\.name/],
      ['name = "decision"\npattern = "X-\\\\d"\nsite = "title"', /built-in/],
      ['name = "fr"\npattern = "FR-("\nsite = "heading"', /ids\.kind\[0\]\.pattern is not a regular expression/],
      ['name = "fr"\npattern = "\\\\d*"\nsite = "heading"', /ids\.kind\[0\]\.pattern .*empty/],
      ['name = "fr"\npattern = "FR-\\\\d"\nsite = "row"', /ids\.kind\[0\]\.site/],
      ['name = "fr"\nsite = "title"', /ids\.kind\[0\]\.pattern/],
      ['name = "fr"\npattern = "FR-\\\\d"\nsite = "heading"\nlevel = 9', /ids\.kind\[0\]\.level/],
      ['name = "fr"\npattern = "FR-\\\\d"\nsite = "title"\nlevel = 2', /ids\.kind\[0\]\.level/],
      ['name = "fr"\npattern = "FR-\\\\d"\nsite = "heading"\nformat = "x"', /ids\.kind\[0\]\.format is not a key/],
    ];
    for (const [body, re] of bad) {
      p = new Project();
      p.write("spec-ctx.toml", kind(body));
      expect(() => loadConfig(p.root)).toThrow(re);
      p.cleanup();
    }
    p = new Project();
    p.write("spec-ctx.toml", kind('name = "fr"\npattern = "FR-\\\\d"\nsite = "title"') + kind('name = "fr"\npattern = "F-\\\\d"\nsite = "title"'));
    expect(() => loadConfig(p.root)).toThrow(/ids\.kind\[1\]\.name fr is declared twice/);
  });

  test("a bad kind exits 2 with one line and no stack", async () => {
    p = new Project();
    p.write("spec-ctx.toml", kind('name = "req"\npattern = "X-\\\\d"\nsite = "heading"'));
    const r = await p.run("check");
    expect(r.code).toBe(2);
    expect(r.err.trim().split("\n")).toHaveLength(1);
    expect(r.err).toContain("ids.kind[0].name");
  });

  test("SCN-IDX-016-3 no kind declared gives an empty list", () => {
    p = new Project();
    expect(loadConfig(p.root).ids.kinds).toEqual([]);
    expect(defaults().ids.kinds).toEqual([]);
  });
});
