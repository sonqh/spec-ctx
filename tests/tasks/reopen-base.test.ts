// Covers: REQ-TASK-019, REQ-TASK-010, SCN-TASK-019-1, SCN-TASK-019-2, SCN-TASK-010-3
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const TASKS = "openspec/changes/005-ux/tasks.md";
const EV = ".ctx/evidence/005/1.1.json";
const ev = (): { diff: string[]; files: Record<string, string> } => JSON.parse(p.read(EV));

function git(...a: string[]): void {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
  const r = spawnSync("git", a, { cwd: p.root, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
}

/** A git repo with tasks 1.1 and 1.2 of one change, one base commit. */
function setup(): Project {
  p = new Project();
  p.write(TASKS, "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-002] Verify: `node -e 0`\n- [ ] 1.2 More. [REQ-AAA-002] Verify: `node -e 0`\n");
  p.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n.ctx/local/\n");
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "T");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  return p;
}

async function closeWith(file: string): Promise<void> {
  await p.run("task", "start", "005/1.1");
  p.write(file, "export const x = 1;\n");
  const r = await p.run("task", "done", "005/1.1");
  expect(r.code, r.err).toBe(0);
  git("add", "-A");
  git("commit", "-q", "-m", "1.1");
}

describe("reopen keeps a diff base", () => {
  test("SCN-TASK-019-1 the repair keeps its diff with no task start", async () => {
    setup();
    await closeWith("src/b.ts");
    expect((await p.run("task", "reopen", "005/1.1", "stale")).code).toBe(0);
    p.write("src/new.ts", "export const n = 1;\n");
    const r = await p.run("task", "done", "005/1.1");
    expect(r.code, r.err).toBe(0);
    expect(r.err).not.toContain("no diff base");
    expect(ev().diff).toContain("src/new.ts");
    expect(Object.keys(ev().files)).toContain("src/new.ts");
  });

  test("SCN-TASK-019-2 the current task stays as it was", async () => {
    setup();
    await closeWith("src/b.ts");
    await p.run("task", "start", "005/1.2");
    const before = readFileSync(p.path(".ctx/current.json"), "utf8");
    const nextBefore = JSON.parse((await p.run("next", "--json")).out).action;
    expect((await p.run("task", "reopen", "005/1.1", "stale")).code).toBe(0);
    expect(readFileSync(p.path(".ctx/current.json"), "utf8")).toBe(before);
    expect(JSON.parse(before).task).toBe("005/1.2");
    expect(JSON.parse((await p.run("next", "--json")).out).action).toBe(nextBefore);
  });

  test("SCN-TASK-010-3 the carried diff joins the new diff", async () => {
    setup();
    await closeWith("src/b.ts");
    expect(ev().diff).toEqual(["src/b.ts"]);
    await p.run("task", "reopen", "005/1.1", "stale");
    p.write("src/d.ts", "export const d = 1;\n");
    const r = await p.run("task", "done", "005/1.1");
    expect(r.code, r.err).toBe(0);
    expect(ev().diff).toEqual(expect.arrayContaining(["src/b.ts", "src/d.ts"]));
  });

  test("task start after reopen wins over the record base", async () => {
    setup();
    await closeWith("src/b.ts");
    await p.run("task", "reopen", "005/1.1", "stale");
    p.write("src/early.ts", "export const e = 1;\n");
    git("add", "-A");
    git("commit", "-q", "-m", "early");
    await p.run("task", "start", "005/1.1");
    p.write("src/late.ts", "export const l = 1;\n");
    await p.run("task", "done", "005/1.1");
    expect(ev().diff).toContain("src/late.ts");
    expect(ev().diff).not.toContain("src/early.ts");
    expect(ev().diff).toContain("src/b.ts");
  });
});
