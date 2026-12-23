// Covers: REQ-TASK-022, SCN-TASK-022-1, SCN-TASK-022-2, SCN-TASK-022-3, SCN-TASK-022-4
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";
import { carryBase } from "../../src/tasks/files.ts";

let p: Project;
beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
});
afterEach(() => p?.cleanup());

const TASKS = "openspec/changes/005-ux/tasks.md";
const ev = (): { diff: string[]; files: Record<string, string> } => JSON.parse(p.read(".ctx/evidence/005/1.1.json"));
const base = (): { head: string; files: Record<string, string> } => JSON.parse(p.read(".ctx/current.json")).base;

function git(...a: string[]): string {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
  const r = spawnSync("git", a, { cwd: p.root, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

/** A git repo with tasks 1.1 and 1.2 of one change, a tracked config file, and a commit for each task. */
function setup(): void {
  p = new Project();
  planFiles(p, "005-ux");
  p.write(TASKS, "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-002] Verify: `node -e 0`\n- [ ] 1.2 More. [REQ-AAA-002] Verify: `node -e 0`\n");
  p.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
  p.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n.ctx/local/\n");
  p.write("app.toml", "a = 1\n");
  mkdirSync(p.path(".no-hooks"), { recursive: true });
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  git("config", "core.hooksPath", ".no-hooks");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
}

async function ok(...a: string[]): Promise<void> {
  const r = await p.run(...a);
  expect(r.code, r.err).toBe(0);
}

describe("a restart keeps the diff", () => {
  test("SCN-TASK-022-1 the edit from before the second start is in the evidence and the commit", async () => {
    setup();
    await ok("task", "start", "005/1.1");
    p.write("app.toml", "a = 2\n");
    p.write(TASKS, p.read(TASKS).replace("1.1 Do. [REQ-AAA-002] Verify: `node -e 0`", "1.1 Do. [REQ-AAA-002] Verify: `node -e 1-1`"));
    const refused = await p.run("task", "done", "005/1.1");
    expect(refused.code).toBe(2);
    expect(refused.err).toContain("the Verify command changed since task start");
    await ok("task", "start", "005/1.1");
    await ok("task", "done", "005/1.1");
    expect(ev().diff).toContain("app.toml");
    expect(git("show", "--name-only", "--format=", "HEAD")).toContain("app.toml");
    expect(git("status", "--porcelain")).not.toContain("app.toml");
  });

  test("SCN-TASK-022-2 an edit from before the first start stays out", async () => {
    setup();
    p.write("app.toml", "a = 2\n");
    await ok("task", "start", "005/1.1");
    await ok("task", "start", "005/1.1");
    p.write("src/new.ts", "export const n = 1;\n");
    await ok("task", "done", "005/1.1");
    expect(ev().diff).toEqual(["src/new.ts"]);
  });

  test("SCN-TASK-022-3 a commit between the starts stays out, an open edit stays in", async () => {
    setup();
    await ok("task", "start", "005/1.1");
    p.write("src/other.ts", "export const o = 1;\n");
    git("add", "src/other.ts");
    git("commit", "-q", "-m", "other");
    p.write("app.toml", "a = 2\n");
    await ok("task", "start", "005/1.1");
    expect(base().head).toBe(git("rev-parse", "HEAD").trim());
    await ok("task", "done", "005/1.1");
    expect(ev().diff).toEqual(["app.toml"]);
  });

  test("SCN-TASK-022-4 a start of another task between them gives a fresh base", async () => {
    setup();
    await ok("task", "start", "005/1.1");
    p.write("app.toml", "a = 2\n");
    await ok("task", "start", "005/1.2");
    const fresh = base();
    await ok("task", "start", "005/1.1");
    expect(base()).toEqual(fresh);
    expect(Object.keys(base().files)).toContain("app.toml");
  });

  test("three starts still keep the first edit", async () => {
    setup();
    await ok("task", "start", "005/1.1");
    p.write("app.toml", "a = 2\n");
    await ok("task", "start", "005/1.1");
    await ok("task", "start", "005/1.1");
    await ok("task", "done", "005/1.1");
    expect(ev().diff).toEqual(["app.toml"]);
  });

  test("a file from before the start that changed again counts as touched", () => {
    const now = { head: "h2", files: { a: "1", b: "3", c: "4" } };
    expect(carryBase({ head: "h1", files: { a: "1", b: "2" } }, now)).toEqual({ head: "h2", files: { a: "1" } });
  });
});
