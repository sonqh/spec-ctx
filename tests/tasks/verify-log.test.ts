// Covers: REQ-TASK-011
import { afterEach, describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const TASKS = "openspec/changes/002-t/tasks.md";
const LOG = ".ctx/local/verify.log";
const NOISY = "echo 'FAIL one' && for i in $(seq 1 30); do echo noise$i >&2; done && exit 1";

describe("verify log", () => {
  test("SCN-TASK-011-1 the log holds the cause that the tail drops", async () => {
    p = new Project();
    p.write(TASKS, `# Tasks\n\n- [ ] 2.1 Noisy. [REQ-AAA-001] Verify: \`${NOISY}\`\n`);
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(1);
    expect(r.out).not.toContain("FAIL one");
    const log = p.read(LOG);
    expect(log).toContain("FAIL one");
    for (let i = 1; i <= 30; i++) expect(log).toContain(`noise${i}\n`);
    const lines = r.out.trimEnd().split("\n");
    expect(lines.at(-1)).toBe("Verify failed (exit 1). The task stays open.");
    expect(lines.at(-2)).toBe(`full output: ${LOG}`);
  });

  test("SCN-TASK-011-2 a new run replaces the log", async () => {
    p = new Project();
    p.write(TASKS, "# Tasks\n\n- [ ] 2.1 Flip. [REQ-AAA-001] Verify: `test -f go && echo ok || { echo first-run; exit 1; }`\n");
    expect((await p.run("task", "done", "002/2.1")).code).toBe(1);
    expect(p.read(LOG)).toContain("first-run");
    p.write("go", "");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code, r.err).toBe(0);
    expect(r.out).not.toContain("full output");
    expect(p.read(LOG)).toBe("ok\n");
    expect(p.read(".ctx/evidence/002/2.1.json")).not.toContain("verify.log");
  });

  test("SCN-TASK-011-3 JSON names the log, the folder ignores itself, and task verify writes no log", async () => {
    p = new Project();
    p.write(TASKS, "# Tasks\n\n- [ ] 2.1 Fail. [REQ-AAA-001] Verify: `echo $X-bad && exit 1`\n");
    expect(existsSync(p.path(".ctx/local"))).toBe(false);
    const r = await p.run("task", "done", "002/2.1", "--json");
    expect(r.code).toBe(1);
    expect(JSON.parse(r.out).log).toBe(LOG);
    expect(p.read(".ctx/local/.gitignore")).toBe("*\n");
    const before = readFileSync(p.path(LOG));
    const v = await p.run("task", "verify", "002/2.1");
    expect(v.code).toBe(1);
    expect(v.out).not.toContain("full output");
    expect(readFileSync(p.path(LOG)).equals(before)).toBe(true);
  });

  test("a timeout writes the log and names it", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "[verify]\ntimeout_s = 1\n");
    p.write(TASKS, "# Tasks\n\n- [ ] 2.1 Slow. [REQ-AAA-001] Verify: `echo started && sleep 5`\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(1);
    expect(p.read(LOG)).toContain("started");
    expect(r.out).toContain(`full output: ${LOG}`);
  });

  test("a log that cannot be written never stops task done", async () => {
    p = new Project();
    p.write(".ctx/local", "a file, not a folder\n");
    p.write(TASKS, "# Tasks\n\n- [ ] 2.1 Fail. [REQ-AAA-001] Verify: `echo bad && exit 1`\n- [ ] 2.2 Pass. [REQ-AAA-001] Verify: `echo ok`\n");
    const r = await p.run("task", "done", "002/2.1");
    expect(r.code).toBe(1);
    expect(r.out).toBe("bad\nVerify failed (exit 1). The task stays open.\n");
    const j = await p.run("task", "done", "002/2.1", "--json");
    expect(JSON.parse(j.out).log).toBeNull();
    const ok = await p.run("task", "done", "002/2.2");
    expect(ok.code, ok.err).toBe(0);
  });
});
