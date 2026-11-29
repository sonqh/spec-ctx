// Covers: REQ-TASK-005, REQ-TASK-010
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const TASKS = "openspec/changes/005-ux/tasks.md";
const EV = ".ctx/evidence/005/1.1.json";
const REC = ".ctx/local/reopen/005/1.1.json";
const ev = (): { reopens?: { at: string; reason: string }[]; diff: string[]; files: Record<string, string> } => JSON.parse(p.read(EV));

function setup(): Project {
  const pr = new Project();
  pr.write(TASKS, "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-002] Verify: `node -e 0`\n");
  return pr;
}

describe("reopen in place", () => {
  test("SCN-TASK-005-2 reopens fold into the evidence in order", async () => {
    p = setup();
    expect((await p.run("task", "done", "005/1.1")).code).toBe(0);
    expect(ev()).not.toHaveProperty("reopens");
    await p.run("task", "reopen", "005/1.1", "first");
    await p.run("task", "done", "005/1.1");
    await p.run("task", "reopen", "005/1.1", "second");
    const r = await p.run("task", "done", "005/1.1");
    expect(r.code, r.err).toBe(0);
    expect(ev().reopens!.map((x) => x.reason)).toEqual(["first", "second"]);
    expect(existsSync(p.path(REC))).toBe(false);
    expect(existsSync(p.path(".ctx/local/.gitignore"))).toBe(true);
  });

  test("a second reopen before a close merges the older record", async () => {
    p = setup();
    await p.run("task", "done", "005/1.1");
    await p.run("task", "reopen", "005/1.1", "first");
    // a hand tick, then a second reopen, with no close in between
    p.write(TASKS, p.read(TASKS).replace("- [ ] 1.1", "- [x] 1.1"));
    await p.run("task", "reopen", "005/1.1", "second");
    expect(JSON.parse(p.read(REC)).reopens.map((x: { reason: string }) => x.reason)).toEqual(["first"]);
    await p.run("task", "done", "005/1.1");
    expect(ev().reopens!.map((x) => x.reason)).toEqual(["first", "second"]);
  });

  test("with no record, the close reads reopens from the evidence in HEAD", async () => {
    p = setup();
    const git = (...a: string[]) => {
      const env = { ...process.env };
      for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
      const r = spawnSync("git", a, { cwd: p.root, env, encoding: "utf8" });
      if (r.status !== 0) throw new Error(r.stderr);
    };
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "T");
    await p.run("task", "done", "005/1.1");
    await p.run("task", "reopen", "005/1.1", "first");
    await p.run("task", "done", "005/1.1");
    git("add", "-A");
    git("commit", "-q", "-m", "one");
    await p.run("task", "reopen", "005/1.1", "second");
    rmSync(p.path(REC)); // lost, as on another machine
    await p.run("task", "done", "005/1.1");
    expect(ev().reopens!.map((x) => x.reason)).toEqual(["first"]);
  });

  test("a damaged record adds no entry", async () => {
    p = setup();
    await p.run("task", "done", "005/1.1");
    await p.run("task", "reopen", "005/1.1", "again");
    p.write(REC, JSON.stringify({ task: "005/1.1" }) + "\n");
    expect((await p.run("task", "done", "005/1.1")).code).toBe(0);
    expect(ev()).not.toHaveProperty("reopens");
    await p.run("task", "reopen", "005/1.1", "again");
    p.write(REC, "42\n");
    expect((await p.run("task", "done", "005/1.1")).code).toBe(0);
    expect(ev()).not.toHaveProperty("reopens");
  });

  test("SCN-TASK-010-1 the record carries the diff of the old evidence", async () => {
    p = setup();
    await p.run("task", "done", "005/1.1");
    const old = ev();
    p.write(EV, JSON.stringify({ ...old, diff: ["src/a.ts"] }) + "\n");
    await p.run("task", "reopen", "005/1.1", "again");
    expect(JSON.parse(p.read(REC)).diff).toEqual(["src/a.ts"]);
    const r = await p.run("task", "done", "005/1.1");
    expect(r.code, r.err).toBe(0);
    expect(ev().diff).toEqual(["src/a.ts"]);
    expect(Object.keys(ev().files)).toContain("src/a.ts");
  });

  test("SCN-TASK-010-2 with no record, an old copy still carries", async () => {
    p = setup();
    await p.run("task", "done", "005/1.1");
    await p.run("task", "reopen", "005/1.1", "again");
    rmSync(p.path(REC));
    p.write(".ctx/evidence/005/1.1.reopened-2.json", JSON.stringify({ task: "005/1.1", diff: ["src/a.ts"] }) + "\n");
    const r = await p.run("task", "done", "005/1.1");
    expect(r.code, r.err).toBe(0);
    expect(ev().diff).toEqual(["src/a.ts"]);
  });
});
