// Covers: REQ-LEARN-012, SCN-LEARN-012-1, SCN-LEARN-012-2, SCN-LEARN-012-3, SCN-LEARN-012-4, REQ-LOOP-020, REQ-TASK-013
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { experiencesNow, writeLesson, writeRan } from "../../src/learn/records.ts";
import { planFiles, Project, type Run } from "../helpers.ts";
import { git } from "./repo.ts";

let p: Project;
let hooks: string;
const C = "002-t";
const TASKS = `openspec/changes/${C}/tasks.md`;
const saved: Record<string, string | undefined> = {};
const WHO = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" };

beforeEach(() => {
  for (const [k, v] of Object.entries(WHO)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  p = new Project();
  rmSync(p.path("openspec/changes/001-x"), { recursive: true, force: true });
  planFiles(p, C);
  p.write(TASKS, "# Tasks\n\n## 2. Work\n\n- [ ] 2.1 Add `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n- [ ] 2.2 Other. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n");
  p.write("spec-ctx.toml", '[loop]\ncommit = "task"\n');
  p.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n.ctx/handoff.md\n");
  hooks = mkdtempSync(join(tmpdir(), "specctx-hooks-"));
  git(p.root, "init", "-q", "-b", "main");
  git(p.root, "config", "core.hooksPath", hooks);
  git(p.root, "add", "-A");
  git(p.root, "commit", "-q", "-m", "base");
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  rmSync(hooks, { recursive: true, force: true });
  p?.cleanup();
});

async function okIn(cwd: string, ...args: string[]): Promise<Run> {
  const r = await p.runIn(cwd, ...args);
  expect(r.code, r.out + r.err).toBe(0);
  return r;
}
const ok = (...args: string[]): Promise<Run> => okIn(p.root, ...args);
const names = (cwd = p.root): string[] => git(cwd, "show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean);
const untracked = (cwd: string): string[] => git(cwd, "ls-files", "-o", "--exclude-standard", "--", ".ctx").split("\n").filter(Boolean);
const none = (l: string): void => expect(l).toBe("");

describe("the records in the commits", () => {
  test("SCN-LEARN-012-1 a note and a question of a lane reach the main worktree with the merge", async () => {
    const lane = join(p.root, "..", "lane");
    git(p.root, "worktree", "add", "-q", "-b", "lane/a", lane);
    await okIn(lane, "task", "start", "002/2.1");
    await okIn(lane, "learn", "note", "the owner wants short lines");
    await okIn(lane, "handoff", "ask", "which cache?");
    const r = await okIn(lane, "task", "done", "002/2.1");
    expect(r.out).toContain("commit: ");
    expect(r.err).not.toContain("left out");
    expect(untracked(lane)).toEqual([]);
    expect(names(lane).filter((n) => /^\.ctx\/(lessons|questions)\//.test(n))).toHaveLength(2);
    expect(experiencesNow(p.root, C, none)).toEqual([]);
    git(p.root, "merge", "-q", "--no-edit", "lane/a");
    expect(experiencesNow(p.root, C, none).map((x) => x.text)).toEqual(["the owner wants short lines"]);
  });

  test("a resolved question joins the next task commit, and a record of a skill does not", async () => {
    await ok("handoff", "ask", "which cache?");
    await ok("task", "done", "002/2.1");
    await ok("handoff", "resolve", "1", "redis");
    writeRan(p.root, C, { moment: "plan", name: "architect", result: "no fault" });
    await ok("task", "done", "002/2.2");
    expect(names().filter((n) => n.startsWith(".ctx/questions/"))).toHaveLength(1);
    expect(names().filter((n) => n.startsWith(".ctx/ran/"))).toEqual([]);
    // the retry of a failed commit takes the same files
    const l = writeLesson(p.root, { kind: "note", change: C, text: "late" });
    await ok("commit", "task", "002/2.2");
    expect(names()).toContain(l.path);
  });

  test("SCN-LEARN-012-2 the plan commit takes the records and the notes", async () => {
    const r = writeRan(p.root, C, { moment: "plan", name: "architect", result: "no fault" });
    const l = writeLesson(p.root, { kind: "note", change: null, text: "short lines" });
    p.write("stray.txt", "x\n");
    const c = await ok("commit", "plan", C);
    expect(names().sort()).toEqual([l.path, r.path].sort());
    expect(c.out).toContain("left out: stray.txt\n");
    expect(c.out).not.toContain("left out: .ctx/");
  });

  test("SCN-LEARN-012-3 the archive commit takes the test of each lesson of the change, and no other test", async () => {
    git(p.root, "mv", `openspec/changes/${C}`, "openspec/changes/archive-tmp");
    p.write("openspec/changes/archive/.keep", "");
    git(p.root, "mv", "openspec/changes/archive-tmp", `openspec/changes/archive/2026-06-01-${C}`);
    for (const f of ["slip", "other", "stray"]) p.write(`tests/${f}.test.ts`, `// ${f}\n`);
    const lesson = (change: string, f: string) => writeLesson(p.root, { kind: "test", change, text: "wrong path", file: `tests/${f}.test.ts`, run: `bun test tests/${f}.test.ts`, notes: [] });
    const l = lesson(C, "slip");
    lesson("003-u", "other");
    const c = await ok("commit", "archive", C);
    expect(names()).toContain("tests/slip.test.ts");
    expect(names()).toContain(l.path);
    expect(c.out).toContain("left out: tests/other.test.ts\nleft out: tests/stray.test.ts\n");
    expect(git(p.root, "show", "HEAD:tests/slip.test.ts")).toBe("// slip");
  });

  test("SCN-LEARN-012-4 a task commit takes the test of a lesson of its change, and warns about no reopen", async () => {
    for (const f of ["slip", "other"]) p.write(`tests/${f}.test.ts`, `// ${f}\n`);
    const lesson = (change: string, f: string) => writeLesson(p.root, { kind: "test", change, text: "wrong path", file: `tests/${f}.test.ts`, run: `bun test tests/${f}.test.ts`, notes: [] });
    lesson(C, "slip");
    lesson("003-u", "other");
    const r = await ok("task", "done", "002/2.1");
    expect(names()).toContain("tests/slip.test.ts");
    expect(r.err).not.toContain("tests/slip.test.ts");
    expect(r.err).toContain("tests/other.test.ts");
  });

  test("with [loop] commit off nothing is committed", async () => {
    p.write("spec-ctx.toml", "");
    await ok("learn", "note", "short lines");
    const head = git(p.root, "rev-parse", "HEAD");
    await ok("task", "done", "002/2.1");
    expect(git(p.root, "rev-parse", "HEAD")).toBe(head);
    expect(existsSync(p.path(".ctx/lessons"))).toBe(true);
  });
});
