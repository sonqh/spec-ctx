// Covers: REQ-LEARN-008, SCN-LEARN-008-1, SCN-LEARN-008-2, SCN-LEARN-008-3
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { type Lesson, readLessons, type Stored } from "../../src/learn/records.ts";
import { git } from "../git/repo.ts";
import { Project, type Run } from "../helpers.ts";

let p: Project;
const C = "001-x";
const NEW = "tests/slip.test.sh";
// the command leaves a line for each run, so a test sees how often it ran
const RUN = `sh ${NEW}`;
const PASS = "echo ran >> ran.log\n";

beforeEach(async () => {
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  p.write(`openspec/changes/${C}/tasks.md`, "# Tasks\n\n## 1. Alpha\n\n- [ ] 1.1 Work on `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n");
  p.write("tests/old.test.sh", PASS);
  git(p.root, "init", "-q", "-b", "main");
  git(p.root, "config", "core.hooksPath", "/dev/null");
  git(p.root, "add", "-A");
  git(p.root, "commit", "-q", "-m", "base");
  await ok("task", "done", "001/1.1");
  await ok("task", "reopen", "001/1.1", "wrong path");
  await ok("task", "done", "001/1.1");
  p.write(NEW, PASS);
});
afterEach(() => p?.cleanup());

async function ok(...args: string[]): Promise<Run> {
  const r = await p.run(...args);
  expect(r.code, r.out + r.err).toBe(0);
  return r;
}
const learn = (file = NEW, run: string | null = RUN, ...more: string[]): Promise<Run> => p.run("learn", "test", file, "wrong path", ...(run === null ? [] : ["--run", run]), ...more);
const lessons = (): Stored<Lesson>[] => readLessons(p.root, (l) => expect(l).toBe(""));
const runs = (): number => (existsSync(p.path("ran.log")) ? readFileSync(p.path("ran.log"), "utf8").split("\n").length - 1 : 0);
const next = async (): Promise<Record<string, unknown>> => JSON.parse((await ok("next", "--json")).out);

describe("learn test", () => {
  test("SCN-LEARN-008-1 a new test that passes once is the lesson", async () => {
    const r = await learn(`./${NEW}`, RUN, "--change", "001");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toBe(`learned: test ${NEW}, for ${C}\n`);
    expect(runs()).toBe(1);
    expect(lessons()).toHaveLength(1);
    expect(lessons()[0]).toMatchObject({ kind: "test", change: C, text: "wrong path", file: NEW, run: RUN, notes: [] });
    expect((await next()).state).toBe("gate_due");
  });

  test("a file in the evidence of a task is no lesson, also when no commit holds it", async () => {
    await ok("task", "reopen", "001/1.1", "wrong path");
    await ok("task", "start", "001/1.1");
    p.write(NEW, `${PASS}# more\n`);
    await ok("task", "done", "001/1.1");
    const r = await learn();
    expect(r.code).toBe(1);
    expect(r.err).toContain(`the evidence .ctx/evidence/001/1.1.json already holds ${NEW}. The lesson must be a new file. The command did not run.`);
    expect(runs()).toBe(0);
  });

  test("a staged file that HEAD does not hold is new", async () => {
    git(p.root, "add", NEW);
    expect((await learn()).code).toBe(0);
  });

  test("SCN-LEARN-008-2 it refuses before the run and names the reason", async () => {
    const refused = async (why: string, file?: string, run?: string): Promise<void> => {
      const r = await learn(file, run);
      expect(r.code, why).toBe(1);
      expect(r.err).toContain(why);
      expect(r.err).toContain("The command did not run.");
      expect(runs(), why).toBe(0);
      expect(lessons()).toEqual([]);
    };
    await refused("HEAD holds tests/old.test.sh", "tests/old.test.sh", "sh tests/old.test.sh");
    await refused("src/a.ts does not match [scan] tests", "src/a.ts", "sh src/a.ts");
    await refused("tests/none.test.sh is not a file", "tests/none.test.sh", "sh tests/none.test.sh");
    await refused("is outside the project", "../out.test.sh", "sh ../out.test.sh");
    await refused(`the command does not name ${NEW}`, NEW, "sh tests");
    await refused(`the command does not name ${NEW}`, NEW, `${RUN}x`);
    // an echo of the name runs no test
    await refused("the command runs no test", NEW, `echo ${NEW}`);
    // the old name in HEAD holds the same file
    symlinkSync("old.test.sh", p.path("tests/link.test.sh"));
    await refused("tests/link.test.sh is not a file", "tests/link.test.sh", "sh tests/link.test.sh");
    p.write("spec-ctx.toml", '[loop]\narchive = "auto"\n');
    await refused('[loop] archive is "auto"');
    p.write("spec-ctx.toml", "");
    rmSync(p.path(".git"), { recursive: true });
    await refused("no git repository");
  });

  test("it refuses when next does not ask for the learn step", async () => {
    await ok("learn", "none", "one slip");
    const r = await learn();
    expect(r.code).toBe(1);
    expect(r.err).toContain("next does not ask for the learn step. It returns gate.");
    expect(runs()).toBe(0);
  });

  test("SCN-LEARN-008-3 a test that fails gives its last lines and writes no lesson", async () => {
    p.write(NEW, `${PASS}echo boom\nexit 1\n`);
    const r = await learn();
    expect(r.code).toBe(1);
    expect(r.out).toBe("boom\n");
    expect(r.err).toContain("The test failed (exit 1). No lesson is written.");
    expect(runs()).toBe(1);
    expect(lessons()).toEqual([]);
    expect((await next()).action).toBe("learn");
    const j = JSON.parse((await learn(NEW, RUN, "--json")).out);
    expect(j).toEqual({ exit: 1, tail: "boom", timed_out: false });
  });

  test("the timeout of [verify] stops the command", async () => {
    p.write("spec-ctx.toml", "[verify]\ntimeout_s = 0.2\n");
    p.write(NEW, "sleep 5\n");
    const r = await learn();
    expect(r.code).toBe(1);
    expect(r.err).toContain("The test timed out after 0.2s. No lesson is written.");
    expect(lessons()).toEqual([]);
  });

  test("a missing file, fault, or --run exits 2", async () => {
    for (const [args, err] of [
      [[], "learn test needs a file"],
      [[NEW, "--run", RUN], "the fault must not be empty"],
      [[NEW, "wrong path"], "learn test needs --run"],
      [[NEW, "wrong path", "--run", " "], "learn test needs --run"],
    ] as [string[], string][]) {
      const r = await p.run("learn", "test", ...args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.err).toContain(err);
    }
    expect(runs()).toBe(0);
  });
});
