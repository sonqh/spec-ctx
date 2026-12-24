// Covers: REQ-HND-003, REQ-HND-008, SCN-HND-003-3, SCN-HND-008-1
import { afterEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import { BASE_FIXTURE, cleanEnv, Project } from "../helpers.ts";

let made: Project[] = [];
afterEach(() => {
  for (const p of made) p.cleanup();
  made = [];
});

function project(from: string | null = BASE_FIXTURE): Project {
  const p = new Project(from);
  made.push(p);
  return p;
}

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    env: cleanEnv(),
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

const HANDOFF = ".ctx/handoff.md";
const notes = (err: string): string[] => err.split("\n").filter((l) => l.includes(`git rm --cached ${HANDOFF}`));

/** A project with a handoff file and a built index, so no later run prints `index rebuilt`. */
async function withHandoff(p: Project, cwd = p.root): Promise<void> {
  p.write(`${cwd === p.root ? "" : "sub/"}${HANDOFF}`, "# Handoff\ncurrent: none\n");
  expect((await p.runIn(cwd, "build")).code).toBe(0);
}

describe("status in a fresh clone", () => {
  test("SCN-HND-003-3 an open question with no handoff prints the count and no handoff: line", async () => {
    const p = project();
    expect((await p.run("handoff", "ask", "Which exit code?")).code).toBe(0);
    rmSync(p.path(HANDOFF), { force: true });
    git(p.root, "init", "-q");
    git(p.root, "add", "-A", "--", ".", ":!.ctx/index.json");
    git(p.root, "commit", "-q", "-m", "one");
    const clone = project(null);
    git(p.root, "clone", "-q", p.root, clone.path("c"));
    const r = await clone.runIn(clone.path("c"), "status");
    expect(r.code, r.err).toBe(0);
    const lines = r.out.split("\n");
    expect(lines).toContain("open_questions: 1");
    expect(r.out).not.toContain("handoff:");
    expect(notes(r.err)).toEqual([]);
  });

  test("with no handoff and no open question, status prints no count", async () => {
    const p = project();
    const r = await p.run("status");
    expect(r.code, r.err).toBe(0);
    expect(r.out).not.toContain("open_questions");
  });
});

describe("status with a tracked handoff", () => {
  test("SCN-HND-008-1 one stderr line until a commit drops the file, stdout and the exit code stay", async () => {
    const p = project();
    await withHandoff(p);
    const before = await p.run("status");
    expect(notes(before.err)).toEqual([]);
    git(p.root, "init", "-q");
    git(p.root, "add", "-f", HANDOFF);
    git(p.root, "commit", "-q", "-m", "one");
    const tracked = await p.run("status");
    expect(notes(tracked.err)).toHaveLength(1);
    expect(tracked.err.trimEnd().split("\n")).toHaveLength(1);
    expect(tracked.err).toContain(".gitignore");
    expect(tracked.err).toContain("commit");
    expect(tracked.out).toBe(before.out);
    expect(tracked.code).toBe(before.code);
    expect(git(p.root, "ls-files", "--", HANDOFF)).toBe(`${HANDOFF}\n`);
    const json = await p.run("status", "--json");
    expect(json.err).toBe("");
    expect(JSON.parse(json.out).handoff).toBe(true);
    // only HEAD holds it after the git rm
    git(p.root, "rm", "-q", "--cached", HANDOFF);
    expect(notes((await p.run("status")).err)).toHaveLength(1);
    git(p.root, "commit", "-q", "-m", "two");
    expect(notes((await p.run("status")).err)).toEqual([]);
  });

  test("a staged handoff that no commit holds gets the line, a repository with nothing staged does not", async () => {
    const p = project();
    await withHandoff(p);
    git(p.root, "init", "-q");
    const empty = await p.run("status");
    expect(empty.code, empty.err).toBe(0);
    expect(empty.err).toBe("");
    git(p.root, "add", "-f", HANDOFF);
    expect(notes((await p.run("status")).err)).toHaveLength(1);
  });

  test("a project in a subfolder of the repository, and a GIT_DIR of a hook stays out", async () => {
    const p = project(null);
    cpSync(BASE_FIXTURE, p.path("sub"), { recursive: true });
    const sub = p.path("sub");
    await withHandoff(p, sub);
    git(p.root, "init", "-q");
    git(p.root, "add", "-f", `sub/${HANDOFF}`);
    git(p.root, "commit", "-q", "-m", "one");
    const other = project(null);
    git(other.root, "init", "-q");
    const saved = process.env.GIT_DIR;
    process.env.GIT_DIR = other.path(".git");
    try {
      expect(notes((await p.runIn(sub, "status")).err)).toHaveLength(1);
    } finally {
      if (saved === undefined) delete process.env.GIT_DIR;
      else process.env.GIT_DIR = saved;
    }
  });
});
