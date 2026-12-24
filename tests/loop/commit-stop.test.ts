// Covers: REQ-LOOP-020
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project | undefined;
let hooks: string | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
  if (hooks) rmSync(hooks, { recursive: true, force: true });
  hooks = undefined;
});

function git(cwd: string, ...args: string[]): string {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
  const r = spawnSync("git", args, { cwd, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

const CHANGE = "openspec/changes/070-commit-per-task";

function repo(commit: "task" | "off"): Project {
  const pr = new Project();
  pr.write("spec-ctx.toml", `[loop]\ncommit = "${commit}"\n`);
  pr.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n");
  hooks = mkdtempSync(join(tmpdir(), "specctx-hooks-"));
  git(pr.root, "init", "-q");
  git(pr.root, "config", "user.email", "t@example.com");
  git(pr.root, "config", "user.name", "T");
  git(pr.root, "config", "core.hooksPath", hooks);
  git(pr.root, "add", "-A");
  git(pr.root, "commit", "-q", "-m", "base");
  pr.write(`${CHANGE}/proposal.md`, "## Why\n\nA test.\n");
  pr.write(`${CHANGE}/tasks.md`, "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-001] Verify: `test -d src`\n");
  return pr;
}

const subject = (cwd: string): string => git(cwd, "log", "-1", "--format=%s").trim();
const names = (cwd: string): string[] => git(cwd, "show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean).sort();

describe("stop commits", () => {
  test("SCN-LOOP-020-2 commit plan holds the change, a new ADR, and the session files", async () => {
    p = repo("task");
    p.write("decisions/ADR-099-x.md", "# ADR-099 X\n\nStatus: accepted.\n");
    p.write("src/b.ts", "export const b = 1;\n");
    await p.run("handoff", "ask", "--change", "070", "--plan", "plan?");
    const r = await p.run("commit", "plan", "070");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/^commit: [0-9a-f]{7}\nleft out: src\/b\.ts\n$/);
    expect(subject(p.root)).toBe("plan: 070-commit-per-task");
    const files = names(p.root);
    expect(files).toEqual(expect.arrayContaining([`${CHANGE}/proposal.md`, `${CHANGE}/tasks.md`, "decisions/ADR-099-x.md", ".ctx/handoff.md", expect.stringMatching(/^\.ctx\/questions\/1-[0-9a-f]{6}\.json$/)]));
    expect(files).not.toContain("src/b.ts");
  });

  test("SCN-LOOP-020-3 commit archive finds the folder under archive/ and leaves openspec and .ctx clean", async () => {
    p = repo("task");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "plan");
    mkdirSync(p.path("openspec/changes/archive"), { recursive: true });
    renameSync(p.path(CHANGE), p.path("openspec/changes/archive/2026-11-29-070-commit-per-task"));
    p.write("CHANGELOG.md", "# Changelog\n\n## Unreleased\n\nChange 070.\n");
    p.write("docs/verification/070.md", "# Verification of change 070\n");
    await p.run("handoff", "write");
    const r = await p.run("commit", "archive", "070");
    expect(r.code, r.err).toBe(0);
    expect(subject(p.root)).toBe("archive: 070-commit-per-task");
    expect(git(p.root, "status", "--porcelain", "--", "openspec", ".ctx", "docs", "CHANGELOG.md")).toBe("");
  });

  test("SCN-LOOP-020-4 commit off prints commit: off and writes nothing", async () => {
    p = repo("off");
    const before = git(p.root, "rev-parse", "HEAD");
    for (const what of ["plan", "archive", "task"]) {
      const r = await p.run("commit", what, what === "task" ? "001/1.1" : "070");
      expect(r.code, what).toBe(0);
      expect(r.out, what).toBe("commit: off\n");
    }
    expect(git(p.root, "rev-parse", "HEAD")).toBe(before);
  });

  test("SCN-LOOP-020-5 commit task retries a failed task commit", async () => {
    p = repo("task");
    writeFileSync(join(hooks!, "pre-commit"), "#!/bin/sh\nexit 1\n");
    chmodSync(join(hooks!, "pre-commit"), 0o755);
    await p.run("task", "start", "070/1.1");
    p.write("src/c.ts", "export const c = 1;\n");
    const d = await p.run("task", "done", "070/1.1");
    expect(d.code).toBe(0);
    expect(d.err).toContain("commit failed");
    rmSync(join(hooks!, "pre-commit"));
    const r = await p.run("commit", "task", "070/1.1");
    expect(r.code, r.err).toBe(0);
    expect(subject(p.root)).toBe("070/1.1: Do");
    expect(names(p.root)).toEqual(expect.arrayContaining([".ctx/evidence/070/1.1.json", `${CHANGE}/tasks.md`, "src/c.ts"]));
    // an open task has no evidence to commit
    p.write(`${CHANGE}/tasks.md`, p.read(`${CHANGE}/tasks.md`) + "- [ ] 1.2 More. [REQ-AAA-001] Verify: `test -d src`\n");
    const open = await p.run("commit", "task", "070/1.2");
    expect(open.code).toBe(2);
    expect(open.err).toContain("task 070/1.2 has no evidence");
  });

  test("SCN-LOOP-020-6 commit archive leaves stray files out and names them", async () => {
    p = repo("task");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "plan");
    mkdirSync(p.path("openspec/changes/archive"), { recursive: true });
    renameSync(p.path(CHANGE), p.path("openspec/changes/archive/2026-11-29-070-commit-per-task"));
    p.write(".claude/worktrees/w/a.txt", "stray\n");
    p.write("src/c.ts", "export const c = 2;\n");
    const r = await p.run("commit", "archive", "070");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain("left out: .claude/worktrees/w/a.txt\n");
    expect(r.out).toContain("left out: src/c.ts\n");
    const files = names(p.root);
    expect(files.some((f) => f.startsWith(".claude/"))).toBe(false);
    expect(files).not.toContain("src/c.ts");
  });

  // Covers: REQ-LOOP-020
  test("SCN-LOOP-020-7 commit plan names what it leaves out, both sides of a move", async () => {
    p = repo("task");
    rmSync(p.path(CHANGE), { recursive: true, force: true });
    p.write("openspec/backlog/070/proposal.md", "## Why\n\nA test.\n");
    p.write("openspec/backlog/070/tasks.md", "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-001] Verify: `test -d src`\n");
    p.write("docs/plan.md", "# Plan\n");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "backlog");
    git(p.root, "config", "diff.renames", "true");
    git(p.root, "mv", "openspec/backlog/070", CHANGE);
    p.write("docs/plan.md", "# Plan\n\n070 is active.\n");
    const r = await p.run("commit", "plan", "070");
    expect(r.code, r.err).toBe(0);
    expect(names(p.root)).toEqual(expect.arrayContaining([`${CHANGE}/proposal.md`, `${CHANGE}/tasks.md`]));
    expect(r.out).toContain("left out: docs/plan.md\n");
    expect(r.out).toContain("left out: openspec/backlog/070/proposal.md\n");
    const j = await p.run("commit", "plan", "070", "--json");
    expect(JSON.parse(j.out).left_out).toEqual(expect.arrayContaining(["docs/plan.md", "openspec/backlog/070/proposal.md"]));
  });
});
