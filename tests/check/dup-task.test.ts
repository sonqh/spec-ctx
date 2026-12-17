// Covers: REQ-CHK-023, SCN-CHK-023-1, SCN-CHK-023-2
import { afterEach, describe, expect, test } from "vitest";
import { Project, type Run } from "../helpers.ts";

const TASKS = "openspec/changes/001-x/tasks.md";
const REPEAT = "\n- [ ] 1.1 Again. [REQ-AAA-001] Verify: a test.\n";
let p: Project;
afterEach(() => p?.cleanup());

async function check(...flags: string[]): Promise<Run> {
  await p.build();
  return p.run("check", ...flags);
}

describe("duplicate task number", () => {
  test("SCN-CHK-023-1 the second task with one number gets the finding", async () => {
    p = new Project();
    p.append(TASKS, REPEAT);
    const r = await check();
    expect(r.code, r.out).toBe(1);
    const l = r.out.split("\n").filter((x) => x.startsWith(TASKS) && x.includes("duplicate-task-id"));
    expect(l).toHaveLength(1);
    expect(l[0]).toContain(`${TASKS}:8  duplicate-task-id  001/1.1  first at ${TASKS}:5`);
    expect(r.out).toContain("Give one of the two tasks a new number");
  });

  test("SCN-CHK-023-2 an archived file does not count and the baseline holds an active repeat", async () => {
    p = new Project();
    p.write("openspec/changes/archive/2026-01-01-002-old/tasks.md", "- [x] 1.1 A. [REQ-AAA-001] Verify: a test.\n- [x] 1.1 B. [REQ-AAA-001] Verify: a test.\n");
    expect((await check()).out).not.toContain("duplicate-task-id");
    p.append(TASKS, REPEAT);
    expect((await check()).code).toBe(1);
    const w = await p.run("baseline", "write");
    expect(w.code, w.err).toBe(0);
    expect(JSON.parse(p.read(".ctx/baseline.json"))).toContain("duplicate-task-id 001/1.1");
    const r = await p.run("check");
    expect(r.code, r.out).toBe(0);
    // a third copy of a baselined number is no rise: the baseline holds task numbers (091/2.1)
    p.append(TASKS, REPEAT);
    expect((await check()).code).toBe(0);
    // a second repeat is a rise
    p.append(TASKS, "- [ ] 1.2 Again. [REQ-AAA-001] Verify: a test.\n");
    expect((await check()).out).toContain("duplicate-task-id  001/1.2");
  });

  test("the archive folder comes from the changes glob, not from the path text", async () => {
    p = new Project();
    // a folder named archive below an active change is not an archived change
    p.write("openspec/changes/001-x/archive/tasks.md", "- [ ] 9.1 A. [REQ-AAA-001] Verify: a test.\n- [ ] 9.1 B. [REQ-AAA-001] Verify: a test.\n");
    expect((await check()).out).toContain("duplicate-task-id  001/9.1");
    p.cleanup();
    // a custom changes glob keeps its own archive folder as history
    p = new Project();
    p.write("spec-ctx.toml", '[scan]\nchanges = ["work/**/*.md"]\n');
    p.write("work/archive/2026-01-01-002-old/tasks.md", "- [x] 1.1 A. [REQ-AAA-001] Verify: a test.\n- [x] 1.1 B. [REQ-AAA-001] Verify: a test.\n");
    p.write("work/003-new/tasks.md", "- [ ] 1.1 A. [REQ-AAA-001] Verify: a test.\n- [ ] 1.1 B. [REQ-AAA-001] Verify: a test.\n");
    const r = await check();
    expect(r.out).toContain("work/003-new/tasks.md:2  duplicate-task-id  003/1.1");
    expect(r.out).not.toContain("002/1.1");
  });
});
