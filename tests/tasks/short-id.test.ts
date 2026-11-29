// Covers: REQ-TASK-012
import { rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { KEBAB_FIXTURE, Project } from "../helpers.ts";

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

const ONE = "openspec/changes/006-reader-first/tasks.md";

/** the base fixture with no active change of its own */
function bare(): Project {
  const pr = new Project();
  rmSync(pr.path("openspec/changes/001-x"), { recursive: true, force: true });
  return pr;
}

describe("task number without a change key", () => {
  test("SCN-TASK-012-1 one active change resolves the number", async () => {
    p = bare();
    p.write(ONE, "# Tasks\n\n- [ ] 1.1 Do. [REQ-AAA-001] Verify: `echo ok`\n");
    p.write("openspec/changes/archive/2026-01-01-005-old/tasks.md", "# Tasks\n\n- [x] 1.1 Old. [REQ-AAA-001] Verify: `echo old`\n");
    const r = await p.run("task", "start", "1.1");
    expect(r.code, r.err + r.out).toBe(0);
    expect(JSON.parse(p.read(".ctx/current.json")).task).toBe("006/1.1");
    expect((await p.run("task", "verify", "1.1")).code).toBe(0);
    const d = await p.run("task", "done", "1.1");
    expect(d.code, d.err).toBe(0);
    expect(d.out).toContain("done 006/1.1");
    const re = await p.run("task", "reopen", "1.1", "redo");
    expect(re.code, re.err).toBe(0);
    expect(p.read(ONE)).toContain("- [ ] 1.1");
  });

  test("SCN-TASK-012-2 two active changes name both IDs", async () => {
    p = new Project(KEBAB_FIXTURE);
    const r = await p.run("task", "start", "1.1");
    expect(r.code).toBe(2);
    expect(r.err).toContain("no task 1.1. Did you mean add-mfa/1.1 or add-sso/1.1?");
  });

  test("three matches list the IDs in code point order", async () => {
    p = bare();
    for (const c of ["010-c", "008-a", "009-b"]) p.write(`openspec/changes/${c}/tasks.md`, "# Tasks\n\n- [ ] 2.1 Do. [REQ-AAA-001] Verify: `echo ok`\n");
    const r = await p.run("task", "done", "2.1");
    expect(r.code).toBe(2);
    expect(r.err).toContain("no task 2.1. Did you mean 008/2.1, 009/2.1 or 010/2.1?");
  });

  test("an archived task never matches a number without a key", async () => {
    p = bare();
    p.write("openspec/changes/archive/2026-01-01-005-old/tasks.md", "# Tasks\n\n- [x] 3.1 Old. [REQ-AAA-001] Verify: `echo old`\n");
    const r = await p.run("task", "verify", "3.1");
    expect(r.code).toBe(2);
    expect(r.err).toContain("no task 3.1");
    expect(r.err).not.toContain("Did you mean");
  });
});
