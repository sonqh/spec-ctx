// Covers: REQ-IDX-030, REQ-IDX-031
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { VERSION } from "../../src/version.ts";
import { cleanEnv, NO_ID_FIXTURE, Project } from "../helpers.ts";

const INDEX = ".ctx/index.json";
const LOCAL = ".ctx/local/index.json";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const git = (root: string, ...args: string[]): string =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: root, encoding: "utf8", env: cleanEnv() });

describe("the version mark", () => {
  test("SCN-IDX-030-1 an index of another version rebuilds once, with no file change", async () => {
    p = new Project();
    const now = await p.build();
    expect(now.engine).toBe(VERSION);
    const { engine: _, ...old } = now;
    // an old engine found nothing here. Its index is newer than each file, so only the mark tells.
    for (const idx of [{ ...old, entries: [] }, { ...old, entries: [], engine: "0.8.0-old" }]) {
      p.write(INDEX, JSON.stringify(idx));
      const first = await p.run("query", "REQ-AAA-001");
      expect(first.err).toContain("index rebuilt");
      expect(first.out).toContain("REQ-AAA-001");
      expect((await p.run("query", "REQ-AAA-001")).err).toBe("");
      expect(JSON.parse(p.read(INDEX)).engine).toBe(VERSION);
    }
  });
});

describe("the place of the index", () => {
  test("SCN-IDX-031-1 context leaves the tree of a project with no init clean", async () => {
    p = new Project(NO_ID_FIXTURE);
    git(p.root, "init", "--quiet");
    git(p.root, "add", "-A");
    git(p.root, "commit", "--quiet", "-m", "start");
    expect((await p.run("context", "add-mfa/1.1")).err).toContain("index rebuilt");
    expect((await p.run("context", "add-mfa/1.1")).err).not.toContain("index rebuilt");
    expect(git(p.root, "status", "--porcelain", "--untracked-files=all")).toBe("");
    expect(existsSync(p.path(INDEX))).toBe(false);
    expect(existsSync(p.path(LOCAL))).toBe(true);
  });

  test("SCN-IDX-031-2 a .gitignore line or the file itself keeps .ctx/index.json", async () => {
    for (const line of [".ctx/index.json", "/.ctx/index.json"]) {
      p = new Project(NO_ID_FIXTURE);
      p.write(".gitignore", `node_modules/\r\n${line}\r\n`);
      await p.run("query", "session");
      expect(existsSync(p.path(INDEX)), line).toBe(true);
      expect(existsSync(p.path(LOCAL)), line).toBe(false);
      p.cleanup();
    }
    p = new Project(NO_ID_FIXTURE);
    await p.build();
    expect((await p.run("query", "session")).err).toBe("");
    expect(existsSync(p.path(LOCAL))).toBe(false);
  });

  test("REQ-IDX-031 build writes .ctx/index.json next to a local index, and a write drops both", async () => {
    p = new Project();
    await p.run("query", "x");
    expect(existsSync(p.path(LOCAL))).toBe(true);
    await p.build();
    expect(existsSync(p.path(INDEX))).toBe(true);
    const r = await p.run("id", "retire", "REQ-ZZZ-001", "never used");
    expect(r.code, r.err).toBe(0);
    expect([existsSync(p.path(INDEX)), existsSync(p.path(LOCAL))]).toEqual([false, false]);
    expect((await p.run("query", "x")).err).toContain("index rebuilt");
  });

  test("SCN-IDX-031-3 archive drops the index, also when it only moves the folder", async () => {
    const block = "### Requirement: Backup codes\nThe system SHALL accept a backup code.\n\n#### Scenario: Code\n- **WHEN** a\n- **THEN** b\n";
    p = new Project(null);
    p.write("openspec/specs/user-auth/spec.md", `# user-auth\n\n## Purpose\nIt says who can log in, and with which factor.\n\n## Requirements\n\n${block}`);
    p.write("openspec/changes/001-sync/proposal.md", "## Why\nThe main spec already holds it.\n");
    p.write("openspec/changes/001-sync/specs/user-auth/spec.md", `## MODIFIED Requirements\n\n${block}`);
    p.write("openspec/changes/001-sync/tasks.md", "# Tasks\n\n- [x] 1.1 Accept backup codes\n");
    expect((await p.run("query", "backup")).out).toContain("openspec/changes/001-sync/tasks.md:3");
    const a = await p.run("archive", "001-sync", "--yes");
    expect([a.code, a.out], a.err).toEqual([0, expect.stringContaining("no files were changed")]);
    const r = await p.run("query", "backup", "--all");
    expect(r.err).toContain("index rebuilt");
    expect(r.out).not.toContain("openspec/changes/001-sync/");
    expect((await p.run("context", "001/1.1")).code).toBe(0);
  });

  test("REQ-IDX-031 a local index sees an edit in its own clock tick", async () => {
    p = new Project();
    for (let i = 0; i < 20; i++) {
      p.append("openspec/specs/alpha/spec.md", `\nword${i}\n`);
      await p.run("query", "x");
      p.append("openspec/specs/alpha/spec.md", `\nafter${i}\n`);
      expect((await p.run("query", "x")).err, String(i)).toContain("index rebuilt");
    }
  });
});
