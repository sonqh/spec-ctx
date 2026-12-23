// Covers: REQ-HND-008, SCN-HND-008-2
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { commitPaths } from "../../src/git/commit.ts";
import { cleanEnv, planFiles, Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const HANDOFF = ".ctx/handoff.md";
const CHANGE = "openspec/changes/002-t";

function git(...args: string[]): string {
  const r = spawnSync("git", args, { cwd: p.root, env: cleanEnv(), encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** A git project that tracks its handoff, as one from before this change does. */
async function tracked(): Promise<Project> {
  p = new Project();
  planFiles(p, "002-t");
  p.write(`${CHANGE}/tasks.md`, "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-001] Verify: `test -d src`\n");
  p.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
  p.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n");
  await p.run("handoff", "write");
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  git("config", "core.hooksPath", "/dev/null");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  return p;
}

/** The move of the project: ignore the handoff and take it out of the index, with no commit. */
function untrack(): void {
  p.append(".gitignore", `${HANDOFF}\n`);
  git("rm", "-q", "--cached", HANDOFF);
}

const indexed = (): string => git("ls-files", "--", HANDOFF);
const staged = (): string => git("diff", "--cached", "--name-status", "--", HANDOFF);
const committed = (): string[] => git("show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean);

describe("a commit leaves an ignored path out of git", () => {
  test("SCN-HND-008-2 commit archive keeps the untracked handoff out of the index", async () => {
    await tracked();
    mkdirSync(p.path("openspec/changes/archive"), { recursive: true });
    renameSync(p.path(CHANGE), p.path("openspec/changes/archive/2026-12-23-002-t"));
    untrack();
    const r = await p.run("commit", "archive", "002");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain(`left out: ${HANDOFF}\n`);
    expect(committed()).not.toContain(HANDOFF);
    expect(committed()).toContain("openspec/changes/archive/2026-12-23-002-t/tasks.md");
    expect(indexed()).toBe("");
    expect(staged()).toBe(`D\t${HANDOFF}\n`);
    expect(existsSync(p.path(HANDOFF))).toBe(true);
  });

  test("commit plan does the same, and --json lists the path", async () => {
    await tracked();
    p.append(`${CHANGE}/design.md`, "more\n");
    untrack();
    const j = JSON.parse((await p.run("commit", "plan", "002", "--json")).out);
    expect(j.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(j.left_out).toContain(HANDOFF);
    expect(indexed()).toBe("");
    expect(committed()).not.toContain(HANDOFF);
  });

  test("a commit of only such a path is nothing, and names it", async () => {
    await tracked();
    untrack();
    expect(commitPaths(p.root, [HANDOFF], "x\n")).toEqual({ kind: "nothing", left: [HANDOFF] });
    expect(indexed()).toBe("");
  });

  test("an ignored path that the index holds still commits", async () => {
    await tracked();
    p.append(".gitignore", `${HANDOFF}\n`);
    p.append(HANDOFF, "edit\n");
    expect(commitPaths(p.root, [HANDOFF], "x\n")).toMatchObject({ kind: "committed" });
    expect(committed()).toEqual([HANDOFF]);
  });

  test("an ignored path that left the disk commits as a deletion", async () => {
    await tracked();
    untrack();
    rmSync(p.path(HANDOFF));
    expect(commitPaths(p.root, [HANDOFF], "x\n")).toMatchObject({ kind: "committed" });
    expect(git("ls-tree", "-r", "--name-only", "HEAD")).not.toContain(HANDOFF);
  });
});
