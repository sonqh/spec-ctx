// Covers: REQ-TASK-014
import { existsSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { COVERS, planFiles, Project } from "../helpers.ts";

const TASKS = "openspec/changes/001-x/tasks.md";
const HINT = "Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers.";
const LINE = (id: string, file: string): string => `- [ ] ${id} Miss. [REQ-AAA-001] Verify: \`touch ran.txt && test -f ${file}\`\n`;
let p: Project;
afterEach(() => p?.cleanup());

const tag = (id: string): string => `// ${COVERS}${id}\n`;

function project(): Project {
  const pr = new Project();
  pr.append(TASKS, LINE("1.3", "tests/b.test.ts"));
  pr.write("tests/b.test.ts", tag("REQ-BBB-001"));
  return pr;
}

const evidenceFiles = (pr: Project): string[] =>
  existsSync(pr.path(".ctx/evidence/001")) ? readdirSync(pr.path(".ctx/evidence/001")).filter((n) => n.startsWith("1.3")) : [];

describe("task done refuses a weak oracle", () => {
  test("SCN-TASK-014-1 it exits 1 before the command and writes nothing", async () => {
    p = project();
    expect((await p.run("task", "start", "001/1.3")).code).toBe(0);
    const r = await p.run("task", "done", "001/1.3");
    expect(r.code).toBe(1);
    expect(r.err).toContain("verify-misses-req 001/1.3 cites REQ-AAA-001");
    expect(r.err).toContain(HINT);
    expect(p.read(TASKS)).toContain("- [ ] 1.3 Miss.");
    expect(existsSync(p.path("ran.txt"))).toBe(false);
    expect(evidenceFiles(p)).toEqual([]);
    const j = await p.run("task", "done", "001/1.3", "--json");
    expect(j.code).toBe(1);
    expect(JSON.parse(j.out)).toEqual({ hint: HINT, reqs: ["REQ-AAA-001"], rule: "verify-misses-req", task: "001/1.3" });
    expect(existsSync(p.path("ran.txt"))).toBe(false);
    // task verify writes nothing, so it keeps running the command
    expect((await p.run("task", "verify", "001/1.3")).code).toBe(0);
  });

  test("SCN-TASK-014-2 a new Covers line or a new Verify line closes the task", async () => {
    p = project();
    expect((await p.run("task", "start", "001/1.3")).code).toBe(0);
    expect((await p.run("task", "done", "001/1.3")).code).toBe(1);
    // the line comes after the last index, so task done must index again
    p.append("tests/b.test.ts", tag("REQ-AAA-001"));
    const r = await p.run("task", "done", "001/1.3");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toBe("done 001/1.3. Evidence: .ctx/evidence/001/1.3.json\n");
    expect(r.err).not.toContain("verify-misses-req");

    p.append(TASKS, LINE("1.4", "tests/b.test.ts").replace("REQ-AAA-001", "REQ-CCC-001"));
    p.write("tests/c.test.ts", tag("REQ-CCC-001"));
    expect((await p.run("task", "done", "001/1.4")).code).toBe(1);
    p.write(TASKS, p.read(TASKS).replace(/(1\.4 .*)tests\/b\.test\.ts/, "$1tests/c.test.ts"));
    const j = await p.run("task", "done", "001/1.4", "--json");
    expect(j.code, j.err).toBe(0);
    expect(JSON.parse(j.out)).not.toHaveProperty("warnings");
  });

  test("SCN-TASK-014-3 a Verify that names no indexed test file works as before", async () => {
    p = new Project();
    p.append(TASKS, "- [ ] 1.3 No test. [REQ-AAA-001] Verify: `true`\n- [ ] 1.4 Not indexed. [REQ-AAA-001] Verify: `test ! -f tests/none.test.ts`\n");
    for (const id of ["001/1.3", "001/1.4"]) {
      const r = await p.run("task", "done", id);
      expect(r.code, r.err).toBe(0);
    }
  });

  test("SCN-TASK-014-4 a baselined finding closes the task in the repair run", async () => {
    p = project();
    planFiles(p, "001-x");
    p.write(TASKS, p.read(TASKS).replace("- [ ] 1.3", "- [x] 1.3"));
    // the box stays ticked after a refusal of a repair run
    expect((await p.run("task", "done", "001/1.3")).code).toBe(1);
    expect(p.read(TASKS)).toContain("- [x] 1.3 Miss.");
    p.write(".ctx/baseline.json", JSON.stringify(["verify-misses-req 001/1.3"]) + "\n");
    const n = await p.run("next", "--change", "001", "--json");
    expect(JSON.parse(n.out), n.out).toMatchObject({ action: "repair", state: "done_without_evidence", task: "001/1.3" });
    const r = await p.run("task", "done", "001/1.3");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain("done 001/1.3.");
  });
});
