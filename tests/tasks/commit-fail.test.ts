// Covers: REQ-TASK-018, REQ-TASK-013, SCN-TASK-018-1, SCN-TASK-018-2, SCN-TASK-013-4
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { OPENSPEC_STUB, planFiles, Project } from "../helpers.ts";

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

const hook = (text: string): void => {
  writeFileSync(join(hooks!, "pre-commit"), `#!/bin/sh\n${text}exit 1\n`);
  chmodSync(join(hooks!, "pre-commit"), 0o755);
};

describe("a failed commit shows its cause", () => {
  test("SCN-TASK-018-1 the last hook line leads, and the output follows", async () => {
    const { pr } = repo("task");
    p = pr;
    hook("echo 'index rebuilt' >&2\necho 'stale-evidence 002/1.1 package.json'\n");
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(0);
    const lines = r.err.split("\n");
    const i = lines.findIndex((l) => l.startsWith("specctx: commit failed:"));
    expect(lines[i]).toBe("specctx: commit failed: stale-evidence 002/1.1 package.json. Run specctx commit task 002/2.1 to retry.");
    expect(lines.slice(i + 1, i + 4)).toEqual(["git output:", "  index rebuilt", "  stale-evidence 002/1.1 package.json"]);
    expect(p.read(TASKS)).toContain("- [x] 2.1");
    expect(count(p.root)).toBe(1);
  });

  test("SCN-TASK-018-2 twelve lines keep the last 10, and commit plan exits 1", async () => {
    const { pr } = repo("task");
    p = pr;
    hook(Array.from({ length: 12 }, (_, k) => `echo 'line ${k + 1}' >&2\n`).join(""));
    p.write("openspec/changes/002-t/design.md", "## Context\n\nMore.\n");
    const r = await p.run("commit", "plan", "002-t");
    expect(r.code).toBe(1);
    expect(r.err).toContain("specctx: commit failed: line 12\n");
    for (let k = 3; k <= 12; k++) expect(r.err).toContain(`  line ${k}\n`);
    expect(r.err).not.toContain("  line 2\n");
    expect(r.err).not.toContain("  line 1\n");
  });

  test("SCN-TASK-013-4 one line of output prints no block", async () => {
    const { pr } = repo("task");
    p = pr;
    hook("echo 'hook says no' >&2\n");
    await p.run("task", "start", "002/2.1");
    p.write("src/a.ts", "export const a = 1;\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(0);
    expect(r.err).toContain("specctx: commit failed: hook says no. Run specctx commit task 002/2.1 to retry.");
    expect(r.err).not.toContain("git output:");
  });
});
