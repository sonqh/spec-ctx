// Covers: REQ-DIST-002, REQ-DIST-024, REQ-LOOP-003, REQ-LOOP-020, SCN-DIST-024-3, SCN-DIST-024-4, SCN-DIST-024-5
import { afterEach, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { defaults, loadConfig } from "../src/config.ts";
import { Project } from "./helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

describe("config", () => {
  test("SCN-DIST-002-1 no spec-ctx.toml means the default scan paths", async () => {
    p = new Project();
    expect(existsSync(p.path("spec-ctx.toml"))).toBe(false);
    expect(loadConfig(p.root)).toEqual(defaults());
    const idx = await p.build();
    const files = new Set(idx.entries.map((e: { file: string }) => e.file));
    expect(files).toContain("openspec/specs/alpha/spec.md");
    expect(files).toContain("openspec/changes/001-x/tasks.md");
    expect(files).toContain("decisions/ADR-001-sample.md");
    expect(files).toContain("src/a.ts");
    expect(files).toContain("tests/a.cases.ts");
  });

  test("missing keys take defaults and a string is a one item list", () => {
    p = new Project();
    p.write("spec-ctx.toml", '[scan]\ncode = "lib/**"\n[bundle]\nbudget = 500\n');
    const c = loadConfig(p.root);
    expect(c.scan.code).toEqual(["lib/**"]);
    expect(c.scan.tests).toEqual(["tests/**"]);
    expect(c.bundle).toEqual({ budget: 500, depth: 1 });
    expect(c.ids).toEqual(defaults().ids);
  });

  test("SCN-DIST-002-5 gate.markdown is a list and the default is empty (022/D1)", async () => {
    p = new Project();
    expect(loadConfig(p.root).gate.markdown).toEqual([]);
    p.write("spec-ctx.toml", '[gate]\nmarkdown = ["docs/*.md"]\n');
    expect(loadConfig(p.root).gate.markdown).toEqual(["docs/*.md"]);
    // a project without the key lints no file
    p.write("spec-ctx.toml", "");
    const r = await p.run("gate");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("linters: ok (0 file(s))\n");
    // init writes the empty list with a comment that says how to turn the lint on
    p.cleanup();
    p = new Project(null);
    expect((await p.run("init")).code).toBe(0);
    const text = p.read("spec-ctx.toml");
    expect(text).toContain("\nmarkdown = []\n");
    const i = text.indexOf("\nmarkdown = []\n");
    const above = text.slice(0, i).split("\n").at(-1)!;
    expect(above.startsWith("#")).toBe(true);
    expect(text).toContain("spec-ctx repository");
  });

  test("SCN-DIST-024-3 the 0.6.0 value loads and init writes no openspec key", async () => {
    p = new Project();
    expect(loadConfig(p.root).gate.openspec).toBe("");
    p.write("spec-ctx.toml", '[gate]\nopenspec = "npx -y @fission-ai/openspec@latest"\n');
    expect(loadConfig(p.root).gate.openspec).toBe("npx -y @fission-ai/openspec@latest");
    p.cleanup();
    p = new Project(null);
    expect((await p.run("init")).code).toBe(0);
    expect(p.read("spec-ctx.toml")).not.toContain("openspec =");
  });

  test("SCN-DIST-024-4 a key that is not a string is a config error for every command", async () => {
    p = new Project();
    for (const v of ["5", "true"]) {
      p.write("spec-ctx.toml", `[gate]\nopenspec = ${v}\n`);
      const r = await p.run("status");
      expect(r.code, v).not.toBe(0);
      expect(r.err, v).toContain("spec-ctx.toml: gate.openspec must be a string.");
    }
  });

  test("SCN-DIST-024-5 an empty key is off", () => {
    p = new Project();
    p.write("spec-ctx.toml", '[gate]\nopenspec = ""\n');
    expect(loadConfig(p.root).gate.openspec).toBe("");
  });

  test("the config changes what build scans", async () => {
    p = new Project();
    p.write("spec-ctx.toml", '[scan]\ncode = ["lib/**"]\n');
    p.write("lib/b.ts", "// " + "REQ-AAA-002\n");
    const idx = await p.build();
    const code = idx.entries.filter((e: { kind: string }) => e.kind === "code").map((e: { file: string }) => e.file);
    expect(code).toEqual(["lib/b.ts"]);
  });

  test("a bad value exits 2 with the key name", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "[bundle]\nbudget = \"big\"\n");
    const r = await p.run("status");
    expect(r.code).toBe(2);
    expect(r.err).toContain("bundle.budget");
    p.write("spec-ctx.toml", "[scan\n");
    expect((await p.run("build")).code).toBe(2);
  });

  test("SCN-DIST-002-2 init writes a file with a comment above every key", async () => {
    p = new Project(null);
    const r = await p.run("init");
    expect(r.code).toBe(0);
    const lines = p.read("spec-ctx.toml").split("\n");
    let keys = 0;
    lines.forEach((l, i) => {
      if (/^[a-z_]+ = /.test(l)) {
        keys++;
        expect(lines[i - 1]!.startsWith("#"), l).toBe(true);
      }
    });
    expect(keys).toBe(17);
    // the written file parses to the defaults
    expect(loadConfig(p.root)).toEqual(defaults());
  });

  test("init keeps the file when it exists", async () => {
    p = new Project(null);
    p.write("spec-ctx.toml", "# mine\n");
    const r = await p.run("init");
    expect(r.code).toBe(0);
    expect(p.read("spec-ctx.toml")).toBe("# mine\n");
  });

  test("SCN-LOOP-003-1 the loop section defaults to 3 attempts and ask", () => {
    p = new Project();
    expect(loadConfig(p.root).loop).toEqual({ max_attempts: 3, archive: "ask", commit: "off" });
    p.write("spec-ctx.toml", "[loop]\nmax_attempts = 5\narchive = \"auto\"\n");
    expect(loadConfig(p.root).loop).toEqual({ max_attempts: 5, archive: "auto", commit: "off" });
  });

  test("SCN-LOOP-003-2 a bad max_attempts exits 2 with the key name", async () => {
    p = new Project();
    for (const v of ["0", "2.5", "\"3\"", "-1"]) {
      p.write("spec-ctx.toml", `[loop]\nmax_attempts = ${v}\n`);
      const r = await p.run("status");
      expect(r.code, v).toBe(2);
      expect(r.err, v).toContain("loop.max_attempts must be an integer of 1 or more");
    }
  });

  test("SCN-LOOP-003-3 a bad archive exits 2 with the key name", async () => {
    p = new Project();
    for (const v of ["\"yes\"", "1", "true"]) {
      p.write("spec-ctx.toml", `[loop]\narchive = ${v}\n`);
      const r = await p.run("status");
      expect(r.code, v).toBe(2);
      expect(r.err, v).toContain("loop.archive must be \"ask\" or \"auto\"");
    }
  });

  test("SCN-LOOP-020-1 a bad loop.commit exits 2, and task turns it on", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "[loop]\ncommit = \"task\"\n");
    expect(loadConfig(p.root).loop.commit).toBe("task");
    for (const v of ['"yes"', "true", "1"]) {
      p.write("spec-ctx.toml", `[loop]\ncommit = ${v}\n`);
      const r = await p.run("status");
      expect(r.code, v).toBe(2);
      expect(r.err, v).toContain('loop.commit must be "off" or "task".');
    }
  });

  test("SCN-LOOP-003-4 SCN-DIST-002-11 init writes the loop section with a comment above each key", async () => {
    p = new Project(null);
    const r = await p.run("init");
    expect(r.code).toBe(0);
    const text = p.read("spec-ctx.toml");
    const lines = text.split("\n");
    const section = lines.indexOf("[loop]");
    expect(section).toBeGreaterThan(0);
    for (const key of ["max_attempts = 3", "archive = \"ask\"", "commit = \"off\""]) {
      const i = lines.indexOf(key);
      expect(i, key).toBeGreaterThan(section);
      expect(lines[i - 1]!.startsWith("#"), key).toBe(true);
    }
    expect(loadConfig(p.root).loop).toEqual({ max_attempts: 3, archive: "ask", commit: "off" });
    expect(loadConfig(p.root)).toEqual(defaults());
  });
});

// Covers: REQ-DIST-009
describe("invalid config gives one line", () => {
  const oneLine = (err: string, path: string): void => {
    expect(err.trimEnd().split("\n")).toHaveLength(1);
    expect(err).toContain(path);
    expect(err).not.toContain("internal error");
    expect(err).not.toMatch(/\n\s+at /);
  };

  test("SCN-DIST-009-1 init prints one line and exits 2", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "ids = [\n");
    const r = await p.run("init", "--schema");
    expect(r.code).toBe(2);
    expect(r.err.startsWith("specctx: ")).toBe(true);
    expect(r.err).toContain("not valid TOML");
    oneLine(r.err, p.path("spec-ctx.toml"));
  });

  test("SCN-DIST-009-2 next, check, and adopt print the same line", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "ids = [\n");
    const first = (await p.run("init", "--schema")).err;
    for (const cmd of ["next", "check", "adopt"]) {
      const r = await p.run(cmd);
      expect(r.code, cmd).toBe(2);
      expect(r.err, cmd).toBe(first);
    }
  });

  test("SCN-DIST-009-3 another config error is one line too", async () => {
    p = new Project();
    p.write("spec-ctx.toml", '[ids]\nbrackets = "yes"\n');
    const r = await p.run("init", "--schema");
    expect(r.code).toBe(2);
    oneLine(r.err, "ids.brackets");
  });
});
