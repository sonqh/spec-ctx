// Covers: REQ-TASK-016, SCN-TASK-016-1, SCN-TASK-016-2
// Covers: REQ-TASK-023, SCN-TASK-023-1, SCN-TASK-023-2, SCN-TASK-023-3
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
const WARN = "warning: untracked files left out of the commit: ";

function repo(): Project {
  const pr = new Project();
  rmSync(pr.path("openspec/changes/001-x"), { recursive: true, force: true });
  planFiles(pr, "002-t");
  pr.write(TASKS, "# Tasks\n\n## 2. Work\n\n- [ ] 2.1 Add the a module. [REQ-AAA-001] Verify: `test -f src/a.ts`\n- [ ] 2.2 Read it. [REQ-AAA-001] Verify: read the page\n");
  pr.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
  pr.write(".gitignore", ".ctx/index.json\n.ctx/current.json\nignored/\n");
  hooks = mkdtempSync(join(tmpdir(), "specctx-hooks-"));
  git(pr.root, "init", "-q");
  git(pr.root, "config", "user.email", "t@example.com");
  git(pr.root, "config", "user.name", "T");
  git(pr.root, "config", "core.hooksPath", hooks);
  git(pr.root, "add", "-A");
  git(pr.root, "commit", "-q", "-m", "base");
  return pr;
}

describe("warn on untracked files left out", () => {
  // a task with a diff base commits a new file, so the warning matters for a close with no task start (077/D4)
  test("SCN-TASK-016-1 an unnamed new file is not committed and the warning names it", async () => {
    p = repo();
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("stray.txt", "x\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).toContain(`${WARN}stray.txt. Name each in the task line, then run task reopen 002/2.1 "<why>" and task done 002/2.1.`);
    expect(r.err.split("\n").filter((l) => l.includes(WARN)).length).toBe(1);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).not.toContain("stray.txt");
    expect(git(p.root, "status", "--porcelain")).toContain("?? stray.txt");
  });

  test("the list holds 5 paths and a count of the rest", async () => {
    p = repo();
    p.write("src/a.ts", "export const a = 1;\n");
    for (let i = 1; i <= 7; i++) p.write(`stray${i}.txt`, "x\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.err).toContain("stray5.txt and 2 more.");
    expect(r.err).not.toContain("stray6.txt");
  });

  test("SCN-TASK-016-2 an ignored file and a .ctx file give no warning", async () => {
    p = repo();
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("ignored/x.txt", "x\n");
    p.write(".ctx/note.md", "n\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain(WARN);
  });

  test("--json prints no warning line", async () => {
    p = repo();
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("stray.txt", "x\n");
    const r = await p.run("task", "done", "002/2.1", "--json");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain(WARN);
    expect(JSON.parse(r.out)).not.toHaveProperty("untracked");
  });

  test("a --manual close prints the warning too", async () => {
    p = repo();
    p.write("stray.txt", "x\n");
    const r = await p.run("task", "done", "002/2.2", "--manual", "seen");
    expect(r.code, r.err).toBe(0);
    expect(r.err).toContain(`${WARN}stray.txt.`);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).not.toContain("stray.txt");
  });

  test("the printed fix commits the file", async () => {
    p = repo();
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("src/unnamed.ts", "u\n");
    const first = await p.run("task", "done", "002/2.1");
    expect(first.err).toContain("task reopen 002/2.1");
    expect((await p.run("task", "done", "002/2.1")).err).toContain("is done");
    p.write(TASKS, p.read(TASKS).replace("Add the a module.", "Add `src/unnamed.ts`."));
    expect((await p.run("task", "reopen", "002/2.1", "name the file")).code).toBe(0);
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain(WARN);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).toContain("src/unnamed.ts");
    expect(git(p.root, "status", "--porcelain")).not.toContain("unnamed");
  });

  test("a task with a diff base commits the new file and gives no warning", async () => {
    p = repo();
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("stray.txt", "x\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.err).not.toContain(WARN);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).toContain("stray.txt");
  });

  test("a task with no task start commits named files and warns of the rest", async () => {
    p = repo();
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("src/unnamed.ts", "u\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).toContain("src/a.ts");
    expect(r.err).toContain(`${WARN}src/unnamed.ts.`);
  });
});

const CHANGED = "warning: changed files left out of the commit: ";

/** The repo of the tests above with a tracked config file that no task line names. */
function withConfig(): Project {
  const pr = repo();
  pr.write("app.toml", "a = 1\n");
  git(pr.root, "add", "app.toml");
  git(pr.root, "commit", "-q", "-m", "config");
  pr.write("app.toml", "a = 2\n");
  return pr;
}

describe("warn on changed tracked files left out", () => {
  test("SCN-TASK-023-1 a close with no task start names the file and the fix", async () => {
    p = withConfig();
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).toContain(`${CHANGED}app.toml. Name each in the task line, then run task reopen 002/2.1 "<why>" and task done 002/2.1.`);
    expect(r.err.split("\n").filter((l) => l.includes(CHANGED)).length).toBe(1);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).not.toContain("app.toml");
    expect(git(p.root, "status", "--porcelain")).toContain(" M app.toml");
  });

  test("SCN-TASK-023-1 a --manual close names the file too", async () => {
    p = withConfig();
    const r = await p.run("task", "done", "002/2.2", "--manual", "seen");
    expect(r.code, r.err).toBe(0);
    expect(r.err).toContain(`${CHANGED}app.toml.`);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).not.toContain("app.toml");
  });

  test("the line comes after the line for untracked files", async () => {
    p = withConfig();
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("stray.txt", "x\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.err).toContain(`${WARN}stray.txt.`);
    expect(r.err.indexOf(CHANGED)).toBeGreaterThan(r.err.indexOf(WARN));
  });

  test("a staged edit counts, a .ctx or .claude file does not", async () => {
    p = withConfig();
    git(p.root, "add", "app.toml");
    p.write(".claude/settings.json", "{}\n");
    p.write(".ctx/note.md", "n\n");
    git(p.root, "add", ".claude/settings.json", ".ctx/note.md");
    git(p.root, "commit", "-q", "-m", "local", "--", ".claude/settings.json", ".ctx/note.md");
    p.write(".claude/settings.json", '{"a":1}\n');
    p.write(".ctx/note.md", "m\n");
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).toContain(`${CHANGED}app.toml. Name`);
  });

  test("SCN-TASK-023-2 a commit that holds each changed file gives no line", async () => {
    p = withConfig();
    git(p.root, "checkout", "-q", "--", "app.toml");
    await p.run("task", "start", "002/2.1");
    p.write("app.toml", "a = 2\n");
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain(CHANGED);
    expect(git(p.root, "show", "--name-only", "--format=", "HEAD")).toContain("app.toml");
  });

  test("SCN-TASK-023-3 commit off gives no line", async () => {
    p = withConfig();
    p.write("spec-ctx.toml", '[loop]\ncommit = "off"\n');
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain(CHANGED);
  });

  test("--json prints no line", async () => {
    p = withConfig();
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1", "--json");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain(CHANGED);
  });
});
