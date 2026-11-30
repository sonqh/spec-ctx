// Covers: REQ-TASK-013, REQ-TASK-015, REQ-TASK-017, REQ-TASK-016, SCN-TASK-015-1, SCN-TASK-015-2, SCN-TASK-017-1
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { OPENSPEC_STUB, planFiles, Project } from "../helpers.ts";
import { taskSubject, untrackedLeft } from "../../src/git/commit.ts";

let p: Project | undefined;
let hooks: string | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
  if (hooks) rmSync(hooks, { recursive: true, force: true });
  hooks = undefined;
  delete process.env.SPECCTX_OPENSPEC;
});

const env = (): NodeJS.ProcessEnv => {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (k.startsWith("GIT_")) delete e[k];
  return e;
};

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", args, { cwd, env: env(), encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

const TASKS = "openspec/changes/002-t/tasks.md";
const LINE = "- [ ] 2.1 Add the a module. It holds one export. [REQ-AAA-001] Verify: `test -f src/a.ts`\n";

/** A git repo with one commit around the base fixture, hooks in a temp folder, and [loop] commit set. */
function repo(commit: string | null, opts: { sub?: boolean } = {}): { pr: Project; top: string } {
  const pr = new Project();
  rmSync(pr.path("openspec/changes/001-x"), { recursive: true, force: true });
  planFiles(pr, "002-t");
  pr.write(TASKS, `# Tasks\n\n## 2. Work\n\n${LINE}- [ ] 2.2 Other. [REQ-AAA-001] Verify: \`test -d src\`\n`);
  if (commit !== null) pr.write("spec-ctx.toml", `[loop]\ncommit = "${commit}"\n`);
  pr.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n");
  hooks = mkdtempSync(join(tmpdir(), "specctx-hooks-"));
  const top = opts.sub ? join(pr.root, "..") : pr.root;
  if (opts.sub) writeFileSync(join(top, "out.txt"), "outside\n");
  git(top, "init", "-q");
  git(top, "config", "user.email", "t@example.com");
  git(top, "config", "user.name", "T");
  git(top, "config", "core.hooksPath", hooks);
  git(top, "add", "-A");
  git(top, "commit", "-q", "-m", "base");
  return { pr, top };
}

const subject = (cwd: string): string => git(cwd, "log", "-1", "--format=%s").trim();
const names = (cwd: string): string[] => git(cwd, "show", "--name-only", "--relative", "--format=", "HEAD").split("\n").filter(Boolean).sort();
const count = (cwd: string): number => Number(git(cwd, "rev-list", "--count", "HEAD").trim());

describe("commit per task", () => {
  test("SCN-TASK-013-1 a passing task done writes one commit with the files of the task", async () => {
    const { pr } = repo("task");
    p = pr;
    expect((await p.run("task", "start", "002/2.1")).code).toBe(0);
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/^done 002\/2\.1\. Evidence: \.ctx\/evidence\/002\/2\.1\.json\ncommit: [0-9a-f]{7}\n$/);
    expect(subject(p.root)).toBe("002/2.1: Add the a module");
    expect(names(p.root)).toEqual([".ctx/evidence/002/2.1.json", TASKS, "src/a.ts"].sort());
    const body = git(p.root, "log", "-1", "--format=%b");
    expect(body).toContain("Refs: REQ-AAA-001");
    expect(body).toContain("Verify: test -f src/a.ts");
    const j = await p.run("task", "done", "002/2.2", "--json");
    expect(JSON.parse(j.out).commit).toMatch(/^[0-9a-f]{40}$/);
  });

  test("SCN-TASK-013-2 staged work and the session files stay out", async () => {
    const { pr } = repo("task");
    p = pr;
    p.write("notes.md", "mine\n");
    git(p.root, "add", "notes.md");
    await p.run("task", "start", "002/2.1");
    await p.run("handoff", "write");
    p.write("src/a.ts", "export const a = 1;\n");
    expect((await p.run("task", "done", "002/2.1")).code).toBe(0);
    const files = names(p.root);
    expect(files).not.toContain("notes.md");
    expect(files).not.toContain(".ctx/handoff.md");
    expect(git(p.root, "diff", "--cached", "--name-only")).toContain("notes.md");
  });

  test("SCN-TASK-013-3 no commit key writes no commit", async () => {
    const { pr } = repo(null);
    p = pr;
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(0);
    expect(r.out).not.toContain("commit:");
    expect(count(p.root)).toBe(1);
    expect(JSON.parse((await p.run("task", "done", "002/2.2", "--json")).out)).not.toHaveProperty("commit");
  });

  test("SCN-TASK-013-4 a failed commit keeps the task done and names the retry", async () => {
    const { pr } = repo("task");
    p = pr;
    writeFileSync(join(hooks!, "pre-commit"), "#!/bin/sh\necho 'hook says no' >&2\nexit 1\n");
    chmodSync(join(hooks!, "pre-commit"), 0o755);
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(0);
    expect(r.err).toContain("specctx: commit failed: hook says no. Run specctx commit task 002/2.1 to retry.");
    expect(p.read(TASKS)).toContain("- [x] 2.1");
    expect(existsSync(p.path(".ctx/evidence/002/2.1.json"))).toBe(true);
    expect(count(p.root)).toBe(1);
  });

  test("SCN-TASK-013-5 deleted, renamed, and odd paths in a root under the repo", async () => {
    const { pr, top } = repo("task", { sub: true });
    p = pr;
    p.write("src/old.ts", "old\n");
    p.write("src/r.ts", "move me\n");
    git(top, "add", "-A");
    git(top, "commit", "-q", "-m", "two files");
    await p.run("task", "start", "002/2.1");
    rmSync(p.path("src/old.ts"));
    git(p.root, "mv", "src/r.ts", "src/moved.ts");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("src/:x", "odd\n");
    writeFileSync(join(top, "out.txt"), "changed outside\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    const st = git(p.root, "show", "--name-status", "--relative", "--format=", "HEAD");
    expect(st).toMatch(/^D\tsrc\/old\.ts$/m);
    expect(st).toMatch(/^[AR]\d*\t.*src\/moved\.ts$/m);
    expect(st).toContain("src/:x");
    expect(st).toContain("src/a.ts");
    expect(git(top, "show", "--name-only", "--format=", "HEAD")).not.toContain("out.txt");
    expect(git(top, "status", "--porcelain")).toContain("out.txt");
  });

  test("tracked skill copies under .claude/skills join the commit, other .claude files stay out", async () => {
    const { pr } = repo("task");
    p = pr;
    p.write(".claude/skills/x/SKILL.md", "v1\n");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "skill");
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write(".claude/skills/x/SKILL.md", "v2\n");
    p.write(".claude/settings.local.json", "{}\n");
    expect((await p.run("task", "done", "002/2.1")).code).toBe(0);
    const files = names(p.root);
    expect(files).toContain(".claude/skills/x/SKILL.md");
    expect(files).not.toContain(".claude/settings.local.json");
  });

  test("SCN-TASK-013-6 git revert of a task commit opens the task again", async () => {
    const { pr } = repo("task");
    p = pr;
    const before = existsSync(p.path("src/a.ts")) ? p.read("src/a.ts") : null;
    // an approved plan, so next walks to the tasks
    expect((await p.run("handoff", "ask", "--change", "002-t", "--plan", "plan?")).code).toBe(0);
    expect((await p.run("handoff", "resolve", "1", "--approve", "yes")).code).toBe(0);
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "plan");
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    expect((await p.run("task", "done", "002/2.1")).code).toBe(0);
    git(p.root, "revert", "--no-edit", "HEAD");
    expect(p.read(TASKS)).toContain("- [ ] 2.1");
    expect(existsSync(p.path(".ctx/evidence/002/2.1.json"))).toBe(false);
    expect(existsSync(p.path("src/a.ts")) ? p.read("src/a.ts") : null).toBe(before);
    process.env.SPECCTX_OPENSPEC = OPENSPEC_STUB;
    const n = JSON.parse((await p.run("next", "--json")).out);
    expect(n).toMatchObject({ action: "start", task: "002/2.1" });
  });

  test("a repair run and a manual close commit too", async () => {
    const { pr } = repo("task");
    p = pr;
    p.write(TASKS, p.read(TASKS) + "- [ ] 2.3 Read it. [REQ-AAA-001] Verify: read the page\n");
    git(p.root, "commit", "-q", "-am", "manual task");
    const m = await p.run("task", "done", "002/2.3", "--manual", "seen");
    expect(m.code, m.err).toBe(0);
    expect(m.out).toMatch(/\ncommit: [0-9a-f]{7}\n$/);
    expect(subject(p.root)).toBe("002/2.3: Read it");
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    await p.run("task", "done", "002/2.1");
    expect((await p.run("task", "reopen", "002/2.1", "redo")).code).toBe(0);
    p.write("src/a.ts", "export const a = 2;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    // REQ-TASK-005 a reopen and a close give one modified evidence file and no copy (071/D5)
    const st = git(p.root, "show", "--name-status", "--format=", "HEAD").split("\n").filter((l) => l.includes(".ctx/evidence/"));
    expect(st).toEqual(["M\t.ctx/evidence/002/2.1.json"]);
  });

  test("SCN-TASK-015-1 a fixture tasks.md is new work and commits, with a diff base", async () => {
    const { pr } = repo("task");
    p = pr;
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("tests/fixtures/x/openspec/changes/c/tasks.md", "# fixture\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(names(p.root)).toContain("tests/fixtures/x/openspec/changes/c/tasks.md");
    expect(git(p.root, "status", "--porcelain")).not.toContain("fixtures");
  });

  test("SCN-TASK-015-2 the own tasks.md of the change commits with the checkbox", async () => {
    const { pr } = repo("task");
    p = pr;
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    expect((await p.run("task", "done", "002/2.1")).code).toBe(0);
    expect(names(p.root)).toContain(TASKS);
    expect(git(p.root, "show", `HEAD:${TASKS}`)).toContain("- [x] 2.1");
  });

  test("a task with no task start still commits its named files", async () => {
    const { pr } = repo("task");
    p = pr;
    p.write(TASKS, p.read(TASKS).replace("Add the a module.", "Add `src/a.ts` now."));
    git(p.root, "commit", "-q", "-am", "name the file");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write("src/unnamed.ts", "export const u = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).toContain("no task start");
    const files = names(p.root);
    expect(files).toContain("src/a.ts");
    expect(files).not.toContain("src/unnamed.ts");
  });

  test("SCN-TASK-017-1 a changed .agents/skills copy joins the commit", async () => {
    const { pr } = repo("task");
    p = pr;
    p.write(".agents/skills/x/SKILL.md", "v1\n");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "skill");
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    p.write(".agents/skills/x/SKILL.md", "v2\n");
    expect((await p.run("task", "done", "002/2.1")).code).toBe(0);
    expect(names(p.root)).toContain(".agents/skills/x/SKILL.md");
  });

  test("untrackedLeft lists untracked files, sorted, with no ignored and no .ctx file", () => {
    const { pr } = repo("task");
    p = pr;
    p.write("src/z.ts", "z\n");
    p.write("src/b.ts", "b\n");
    p.write(".ctx/handoff.md", "h\n");
    p.write(".ctx/index.json", "{}\n");
    expect(untrackedLeft(p.root)).toEqual(["src/b.ts", "src/z.ts"]);
  });

  test("the subject holds the first sentence and 72 characters at most", () => {
    expect(taskSubject("002/2.1", "Add the a module. It holds one export.")).toBe("002/2.1: Add the a module");
    const long = taskSubject("070/1.2", "Write a very long description of a task that keeps going well past the limit of a subject line");
    expect(long.length).toBe(72);
    expect(long.endsWith("...")).toBe(true);
  });
});

