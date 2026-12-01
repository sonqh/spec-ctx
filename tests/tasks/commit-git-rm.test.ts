// Covers: REQ-TASK-013, REQ-TASK-016, SCN-TASK-013-7
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";

let p: Project | undefined;
let hooks: string | undefined;
beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
});
afterEach(() => {
  p?.cleanup();
  p = undefined;
  if (hooks) rmSync(hooks, { recursive: true, force: true });
  hooks = undefined;
});

function git(cwd: string, ...args: string[]): string {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (k.startsWith("GIT_")) delete e[k];
  const r = spawnSync("git", args, { cwd, env: e, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

const TASKS = "openspec/changes/002-t/tasks.md";

/** A git repo with `src/old.ts` and `src/other.ts` tracked. `base` false leaves the repo with no commit. */
function repo(base = true): Project {
  const pr = new Project();
  rmSync(pr.path("openspec/changes/001-x"), { recursive: true, force: true });
  planFiles(pr, "002-t");
  pr.write(TASKS, "# Tasks\n\n## 2. Work\n\n- [ ] 2.1 Drop the old module. [REQ-AAA-001] Verify: `test ! -e src/old.ts`\n");
  pr.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
  pr.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n");
  pr.write("src/old.ts", "old\n");
  pr.write("src/other.ts", "other\n");
  hooks = mkdtempSync(join(tmpdir(), "specctx-hooks-"));
  git(pr.root, "init", "-q");
  git(pr.root, "config", "user.email", "t@example.com");
  git(pr.root, "config", "user.name", "T");
  git(pr.root, "config", "core.hooksPath", hooks);
  if (base) {
    git(pr.root, "add", "-A");
    git(pr.root, "commit", "-q", "-m", "base");
  }
  return pr;
}

const names = (cwd: string): string[] => git(cwd, "show", "--name-status", "--format=", "HEAD").split("\n").filter(Boolean);

describe("task commit holds a deletion", () => {
  test("SCN-TASK-013-7 a git rm deletion commits, other staged work stays staged", async () => {
    p = repo();
    p.write("notes.md", "n\n");
    git(p.root, "add", "notes.md");
    expect((await p.run("task", "start", "002/2.1")).code).toBe(0);
    git(p.root, "rm", "-q", "src/old.ts");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(names(p.root)).toContain("D\tsrc/old.ts");
    expect(names(p.root).join("\n")).not.toContain("notes.md");
    expect(git(p.root, "status", "--porcelain")).not.toContain("src/old.ts");
    expect(git(p.root, "status", "--porcelain")).toContain("A  notes.md");
  });

  test("a plain rm still commits the deletion", async () => {
    p = repo();
    await p.run("task", "start", "002/2.1");
    rmSync(p.path("src/old.ts"));
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(names(p.root)).toContain("D\tsrc/old.ts");
    expect(git(p.root, "status", "--porcelain")).not.toContain("src/old.ts");
  });

  test("a git rm of an unrelated tracked file joins the commit, like a plain rm (design D6)", async () => {
    p = repo();
    await p.run("task", "start", "002/2.1");
    git(p.root, "rm", "-q", "src/old.ts", "src/other.ts");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(names(p.root)).toContain("D\tsrc/other.ts");
  });

  test("a repo with no HEAD yet commits a new file", async () => {
    p = repo(false);
    p.write(TASKS, "# Tasks\n\n## 2. Work\n\n- [ ] 2.1 Add the new module. [REQ-AAA-001] Verify: `test -f src/new.ts`\n");
    p.write("src/new.ts", "n\n");
    git(p.root, "add", "-A");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(git(p.root, "rev-list", "--count", "HEAD").trim()).toBe("1");
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).toContain(TASKS);
  });

  test("the untracked-left warning stays right after a git rm close", async () => {
    p = repo();
    git(p.root, "rm", "-q", "src/old.ts");
    p.write("stray.txt", "x\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(names(p.root)).toContain("D\tsrc/old.ts");
    expect(r.err).toContain("untracked files left out of the commit: stray.txt.");
    expect(r.err).not.toContain("src/old.ts");
  });
});
