// Covers: REQ-LINT-005, SCN-LINT-005-1, SCN-LINT-005-2
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Project, REPO } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => p?.cleanup());
const md = (cwd: string, ...files: string[]) => spawnSync("bun", [join(REPO, "scripts/lint/md.ts"), ...files], { cwd, encoding: "utf8" });

describe("the lint of this repository", () => {
  test("SCN-LINT-005-1 one command runs both linters on named files or on the globs", () => {
    p = new Project(null);
    p.write("bad.md", "The tool reads; it writes.\n");
    p.write("good.md", "The tool reads the file.\n");
    p.write("other/bad.md", "One \u2014 two.\n");
    const bad = md(p.root, "bad.md");
    expect([bad.status, bad.stdout.split("\n")[0]]).toEqual([1, "bad.md:1: ste:semicolon: ;"]);
    expect(md(p.root, "other/bad.md").stdout).toContain("other/bad.md:1: tells:dash: \u2014");
    const good = md(p.root, "good.md");
    expect([good.status, good.stdout]).toEqual([0, "lint: ok (1 file(s))\n"]);
    const here = md(REPO);
    expect(here.status, here.stdout).toBe(0);
    expect(here.stdout).toMatch(/^lint: ok \(\d{3,} file\(s\)\)\n$/);
  }, 30000);

  test("SCN-LINT-005-2 no linter and no Python file is in the package", () => {
    expect(readdirSync(join(REPO, "src"), { recursive: true }).filter((f) => /lint/.test(String(f)))).toEqual([]);
    // npm pack runs prepare, which writes into src/. A temp copy without lifecycle scripts keeps the repo clean.
    p = new Project(null);
    const pkg = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8"));
    delete pkg.scripts;
    p.write("package.json", JSON.stringify(pkg, null, 2) + "\n");
    for (const f of [...pkg.files.filter((x: string) => x !== "dist"), "README.md", "LICENSE"]) if (existsSync(join(REPO, f))) cpSync(join(REPO, f), p.path(f), { recursive: true });
    p.write("dist/cli.js", "// a stand-in for the build of src/\n");
    p.write("scripts/lint/ste.ts", "// outside the files list\n");
    const r = spawnSync("npm", ["pack", "--dry-run", "--json"], { cwd: p.root, encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    const files: string[] = JSON.parse(r.stdout)[0].files.map((f: { path: string }) => f.path);
    expect(files).toContain("dist/cli.js");
    expect(files.filter((f) => f.endsWith(".py") || f.startsWith("scripts/"))).toEqual([]);
  }, 60000);
});
