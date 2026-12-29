// Covers: REQ-TASK-024, REQ-TASK-025, SCN-TASK-024-1, SCN-TASK-024-2, SCN-TASK-024-3, SCN-TASK-024-4, SCN-TASK-024-5, SCN-TASK-024-6, SCN-TASK-024-7, SCN-TASK-025-1, SCN-TASK-025-2, SCN-TASK-025-3
import { spawnSync } from "node:child_process";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync } from "node:fs";
import { Project, cleanEnv, planFiles } from "../helpers.ts";

const TASKS = "openspec/changes/002-t/tasks.md";
const EV = ".ctx/evidence/002/1.1.json";
const SKIPPED = '<testsuites><testsuite><testcase name="a"><skipped/></testcase><testcase name="b"><skipped/></testcase></testsuite></testsuites>';
const PASSED = '<testsuites><testsuite><testcase name="a"/><testcase name="b"><skipped/></testcase></testsuite></testsuites>';
const EMPTY = "<testsuites/>";

let p: Project;
beforeEach(() => {
  p = new Project();
  p.write("spec-ctx.toml", '[verify]\njunit = ["out/*.xml"]\n');
  p.write("src/a.ts", "a1\n");
  p.write("r/skipped.xml", SKIPPED);
  p.write("r/passed.xml", PASSED);
  p.write("r/empty.xml", EMPTY);
  p.write("r/half.xml", PASSED.slice(0, 60));
  p.write("r/next.xml", PASSED);
});
afterEach(() => p.cleanup());

const task = (cmd: string): void => p.write(TASKS, `# Tasks\n\n## 1. Work\n\n- [ ] 1.1 Work on \`src/a.ts\`. [REQ-AAA-001] Verify: \`${cmd}\`\n`);
const run = (from: string, to = "junit"): string => `mkdir -p out && cp r/${from}.xml out/${to}.xml`;
const open = (): boolean => p.read(TASKS).includes("- [ ] 1.1") && !existsSync(p.path(EV));
const done = (...a: string[]) => p.run("task", "done", "002/1.1", ...a);
const git = (...args: string[]): void => {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: p.root, env: cleanEnv(), encoding: "utf8" });
  expect(r.status, r.stderr).toBe(0);
};

describe("a run with no executed test", () => {
  test("SCN-TASK-024-1 every test skips", async () => {
    task(run("skipped"));
    planFiles(p, "002-t");
    await p.run("task", "start", "002/1.1");
    const r = await done();
    expect(r.code).toBe(1);
    expect(r.out.trimEnd().split("\n").at(-1)).toBe("Verify failed (all 2 tests skipped, see out/junit.xml). The task stays open.");
    expect(open()).toBe(true);
    const fail = JSON.parse(p.read(".ctx/evidence/002/1.1.fail-1.json"));
    expect(fail.verify.exit).toBe(0);
    expect(fail.stderr_tail).toBe("fail: all 2 tests skipped, see out/junit.xml");
    // the loop hands the cause to the agent
    const next = JSON.parse((await p.run("next", "--change", "002", "--json")).out);
    expect(next).toMatchObject({ action: "fix", task: "002/1.1" });
    expect(next.reason).toContain("all 2 tests skipped");
    const j = JSON.parse((await done("--json")).out);
    expect(j).toMatchObject({ attempt: 2, error: "verify failed: all 2 tests skipped, see out/junit.xml", exit: 0 });
  });

  test("SCN-TASK-024-1 task verify gives the same verdict and writes nothing", async () => {
    task(run("skipped"));
    const r = await p.run("task", "verify", "002/1.1");
    expect(r.code).toBe(1);
    expect(r.out).toContain("fail: all 2 tests skipped, see out/junit.xml\nexit 0\n");
    expect(existsSync(p.path(".ctx/evidence/002"))).toBe(false);
  });

  test("SCN-TASK-024-2 no test at all", async () => {
    task(run("empty"));
    const r = await done();
    expect(r.code).toBe(1);
    expect(r.out).toContain("Verify failed (no test ran, see out/junit.xml).");
    expect(open()).toBe(true);
  });

  test("SCN-TASK-024-3 one test of two reports ran", async () => {
    task(`${run("skipped", "one")} && ${run("passed", "two")}`);
    const r = await done();
    expect(r.code, r.out + r.err).toBe(0);
    expect(open()).toBe(false);
  });

  test("SCN-TASK-024-4 a report from before the run says nothing", async () => {
    p.write("out/junit.xml", SKIPPED);
    task("echo built");
    const r = await done();
    expect(r.code, r.out + r.err).toBe(0);
    expect(r.err).toContain("note: this run wrote no report that [verify] junit names");
  });

  test("SCN-TASK-024-4 the same bytes written again are a report of the run", async () => {
    p.write("out/junit.xml", SKIPPED);
    task(run("skipped"));
    expect((await done()).code).toBe(1);
  });

  test("SCN-TASK-024-5 reverify leaves the evidence", async () => {
    task(run("next"));
    expect((await done()).code).toBe(0);
    const before = p.read(EV);
    p.write("src/a.ts", "a2\n");
    p.write("r/next.xml", SKIPPED);
    const r = await p.run("task", "reverify", "002-t");
    expect(r.code).toBe(1);
    expect(r.out).toContain("all 2 tests skipped, see out/junit.xml");
    expect(p.read(EV)).toBe(before);
    const j = JSON.parse((await p.run("task", "reverify", "002-t", "--json")).out);
    expect(j).toMatchObject({ failed: 1, passed: 0, outcome: "group-failed" });
    p.write("r/next.xml", PASSED);
    expect((await p.run("task", "reverify", "002-t")).code).toBe(0);
  });

  test("SCN-TASK-024-6 no key", async () => {
    p.write("spec-ctx.toml", "");
    task(run("skipped"));
    const r = await done();
    expect(r.code).toBe(0);
    expect(r.err).not.toContain("junit");
  });

  test("SCN-TASK-024-7 half a report", async () => {
    task(run("half"));
    const r = await done();
    expect(r.code).toBe(1);
    expect(r.out).toContain("the report out/junit.xml cannot be read");
    expect(open()).toBe(true);
  });

  test("a failed command keeps its own exit code as the cause", async () => {
    task(`${run("skipped")} && exit 3`);
    expect((await done()).out).toContain("Verify failed (exit 3). The task stays open.");
  });
});

describe("reports are no input", () => {
  test("SCN-TASK-025-1 the Verify and the diff name the report", async () => {
    git("init", "-q");
    git("add", "-A");
    git("commit", "-qm", "base");
    task(`${run("passed")} && test -f out/junit.xml`);
    await p.run("task", "start", "002/1.1");
    p.write("src/b.ts", "b\n");
    const r = await done();
    expect(r.code, r.out + r.err).toBe(0);
    const ev = JSON.parse(p.read(EV));
    expect(ev.diff).toContain("src/b.ts");
    expect(Object.keys(ev.files)).toContain("src/a.ts");
    expect([...ev.diff, ...Object.keys(ev.files)].filter((f: string) => f.startsWith("out/"))).toEqual([]);
    // the report of a later run leaves the task fresh
    p.write("out/junit.xml", SKIPPED);
    expect(JSON.parse((await p.run("task", "reverify", "002-t", "--json")).out).outcome).toBe("nothing");
  });

  test("SCN-TASK-025-3 the task commit does not ask for a report", async () => {
    p.write("spec-ctx.toml", '[verify]\njunit = ["out/*.xml"]\n\n[loop]\ncommit = "task"\n');
    p.write("out/junit.xml", EMPTY);
    task(`${run("passed")} && ${run("passed", "new")}`);
    git("init", "-q");
    git("config", "user.name", "t");
    git("config", "user.email", "t@t");
    git("add", "-A");
    git("commit", "-qm", "base");
    p.write("left.txt", "x\n");
    const r = await done();
    expect(r.code, r.out + r.err).toBe(0);
    expect(r.out).toContain("commit: ");
    expect(r.err).toContain("left.txt");
    expect(r.err).not.toContain("out/");
  });

  test("SCN-TASK-025-2 evidence from before the key", async () => {
    p.write("spec-ctx.toml", "");
    p.write("out/junit.xml", PASSED);
    task(`echo '<testsuites><testcase name=\"n\"/></testsuites>' > out/junit.xml`);
    expect((await done()).code).toBe(0);
    expect(Object.keys(JSON.parse(p.read(EV)).files)).toContain("out/junit.xml");
    p.write("spec-ctx.toml", '[verify]\njunit = ["out/*.xml"]\n');
    p.write("out/junit.xml", PASSED);
    const r = await p.run("task", "reverify", "002-t");
    expect(r.code, r.out + r.err).toBe(0);
    expect(r.out).toContain("evidence written for 1 task");
    expect(Object.keys(JSON.parse(p.read(EV)).files)).toEqual(["src/a.ts"]);
  });
});
