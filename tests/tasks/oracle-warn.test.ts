// Covers: REQ-TASK-014
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

const TASKS = "openspec/changes/001-x/tasks.md";
const HINT = "Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers.";
let p: Project;
afterEach(() => p?.cleanup());

// built at run time, so the scan of this repo reads no tag here
const tag = (id: string): string => `// ${"Cov"}ers: ${id}\n`;

function project(): Project {
  const pr = new Project();
  pr.append(TASKS, "- [ ] 1.3 Miss. [REQ-AAA-001] Verify: `test -f tests/b.test.ts`\n- [ ] 1.4 Hit. [REQ-AAA-001] Verify: `test -f tests/a.test.ts`\n");
  return pr;
}

describe("task done names a weak oracle", () => {
  test("SCN-TASK-014-1 a warning on stderr, stdout and exit stay", async () => {
    p = project();
    await p.run("task", "start", "001/1.3");
    // the test file appears during the work, after the index of task start
    p.write("tests/b.test.ts", tag("REQ-BBB-001"));
    const r = await p.run("task", "done", "001/1.3");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toBe("done 001/1.3. Evidence: .ctx/evidence/001/1.3.json\n");
    expect(r.err).toContain(`warning: verify-misses-req 001/1.3: ${HINT}\n`);
  });

  test("SCN-TASK-014-2 JSON holds warnings, a clean close has none", async () => {
    p = project();
    p.write("tests/b.test.ts", tag("REQ-BBB-001"));
    p.write("tests/a.test.ts", tag("REQ-AAA-001"));
    const j = await p.run("task", "done", "001/1.3", "--json");
    expect(j.code, j.err).toBe(0);
    expect(JSON.parse(j.out).warnings).toEqual([{ rule: "verify-misses-req", hint: HINT }]);
    const ok = await p.run("task", "done", "001/1.4", "--json");
    expect(ok.code, ok.err).toBe(0);
    expect(JSON.parse(ok.out)).not.toHaveProperty("warnings");
    const plain = project();
    try {
      plain.write("tests/a.test.ts", tag("REQ-AAA-001"));
      const r = await plain.run("task", "done", "001/1.4");
      expect(r.err).not.toContain("warning:");
    } finally {
      plain.cleanup();
    }
  });
});
