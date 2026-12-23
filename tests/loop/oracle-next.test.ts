// Covers: REQ-LOOP-021
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { NO_ID_FIXTURE, OPENSPEC_STUB, Project } from "../helpers.ts";

// next reopens a ticked task whose Verify runs no test of a cited REQ, before the gate (072/D6)
let p: Project;
const CHANGE = "add-mfa";
const TASKS = `openspec/changes/${CHANGE}/tasks.md`;
const SPEC = `openspec/changes/${CHANGE}/specs/user-auth/spec.md`;
// built at run time, so the scan of this repo reads no tag here
const tag = (id: string): string => `// ${"Cov"}ers: ${id}\n`;

async function next(): Promise<Record<string, unknown>> {
  const r = await p.run("next", "--json");
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Record<string, unknown>;
}

beforeAll(async () => {
  p = new Project(NO_ID_FIXTURE);
  p.write(SPEC, "# user-auth\n\n## ADDED Requirements\n\n### Requirement: REQ-UA-001 Second factor\nThe system SHALL ask for a TOTP code after a valid password.\n\n#### Scenario: SCN-UA-001-1 Valid code\n- **WHEN** the user enters the current TOTP code\n- **THEN** the system opens a session\n");
  p.write(TASKS, "# Tasks\n\n## 1. Second factor\n\n- [ ] 1.1 Add the TOTP secret store [REQ-UA-001] Verify: `test -f tests/other.test.ts`\n");
  p.write("tests/other.test.ts", tag("REQ-ZZ-001"));
  p.touchForward(SPEC);
  p.touchForward(TASKS);
  // an approved plan, so next walks to the tasks after the reopen
  expect((await p.run("handoff", "ask", "--change", CHANGE, "--plan", "plan?")).code).toBe(0);
  expect((await p.run("handoff", "resolve", "1", "--approve", "yes")).code).toBe(0);
  // task done refuses this Verify (REQ-TASK-014), so the baseline holds the finding for the close
  p.write(".ctx/baseline.json", JSON.stringify([`verify-misses-req ${CHANGE}/1.1`]) + "\n");
  expect((await p.run("task", "start", `${CHANGE}/1.1`)).code).toBe(0);
  expect((await p.run("task", "done", `${CHANGE}/1.1`)).code).toBe(0);
  p.write(".ctx/baseline.json", "[]\n");
  p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: "2999-01-01T00:00:00.000Z", duration_s: 1, failed_step: null, ok: true, steps: [], strict: true }) + "\n");
});

afterAll(() => {
  delete process.env.SPECCTX_OPENSPEC;
  p?.cleanup();
});

describe("next reopens a task whose Verify misses its requirement", () => {
  test("SCN-LOOP-021-2 a baselined finding does not stop the loop", async () => {
    p.write(".ctx/baseline.json", JSON.stringify([`verify-misses-req ${CHANGE}/1.1`]) + "\n");
    expect((await next()).state).not.toBe("oracle_missing");
    p.write(".ctx/baseline.json", "[]\n");
  });

  test("SCN-LOOP-021-1 repair before the gate, then start after the reopen", async () => {
    const d = await next();
    expect(d).toMatchObject({ action: "repair", human: false, state: "oracle_missing", task: `${CHANGE}/1.1` });
    expect(d.command).toBe(`specctx task reopen ${CHANGE}/1.1 "verify-misses-req: REQ-UA-001"`);
    expect(d.reason).toContain(`verify-misses-req ${CHANGE}/1.1 cites REQ-UA-001`);
    expect(d.reason).toContain("Run a test file with a Covers tag for a cited REQ");
    expect((await p.run("task", "reopen", `${CHANGE}/1.1`, "verify-misses-req: REQ-UA-001")).code).toBe(0);
    expect(await next()).toMatchObject({ action: "start", task: `${CHANGE}/1.1` });
  });
});
