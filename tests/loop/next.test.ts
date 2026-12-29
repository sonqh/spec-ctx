// Covers: REQ-LOOP-001, REQ-LOOP-003, REQ-CLI-007, REQ-LOOP-004, REQ-DIST-016, SCN-DIST-016-3
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, statSync, renameSync } from "node:fs";
import { join } from "node:path";
import { ACTIONS, KEYS } from "../../src/loop/next.ts";
import { lintSte } from "../../scripts/lint/ste.ts";
import { INDEX_FILES, NO_ID_FIXTURE, Project } from "../helpers.ts";
import { asked } from "../handoff/asked.ts";

// The walk goes through every state of 024/D2 in order on one copy of the no-ID fixture.
// The planning state comes from the files of the change, so no OpenSpec process starts (075).

let p: Project;
const seen: Record<string, unknown>[] = [];
const outputs: string[] = [];
const CHANGE = "add-mfa";
const TASKS = `openspec/changes/${CHANGE}/tasks.md`;
const SPEC = `openspec/changes/${CHANGE}/specs/user-auth/spec.md`;

const DESIGN = `openspec/changes/${CHANGE}/design.md`;

/** Hide the design file, so planning is open, and give it back. */
function hideDesign(): () => void {
  const text = p.read(DESIGN);
  rmSync(p.path(DESIGN));
  return () => p.write(DESIGN, text);
}

/** Every file under .ctx except the index cache, with its bytes. */
function ctxSnapshot(): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (abs: string, rel: string): void => {
    for (const n of readdirSync(abs).sort()) {
      const q = join(abs, n);
      const r = rel ? `${rel}/${n}` : n;
      if (statSync(q).isDirectory()) walk(q, r);
      else if (!INDEX_FILES.includes(`.ctx/${r}`)) out.set(r, readFileSync(q).toString("base64"));
    }
  };
  try {
    walk(p.path(".ctx"), "");
  } catch {
    // no .ctx yet
  }
  return out;
}

/** Run next in both forms. The JSON object is recorded for the enum test. The human form is recorded for the lint test. */
async function next(...args: string[]): Promise<Record<string, unknown>> {
  const before = ctxSnapshot();
  const j = await p.run("next", "--json", ...args);
  expect(j.code, j.err).toBe(0);
  const h = await p.run("next", ...args);
  expect(h.code, h.err).toBe(0);
  expect(ctxSnapshot()).toEqual(before);
  const obj = JSON.parse(j.out) as Record<string, unknown>;
  expect(Object.keys(obj)).toEqual([...KEYS]);
  seen.push(obj);
  outputs.push(h.out);
  // the human form: action first, next last, one line per other key
  const lines = h.out.trimEnd().split("\n");
  expect(lines[0]).toBe(`action: ${obj.action}`);
  expect(lines.at(-1)).toBe(`next: ${obj.command ?? "none"}`);
  expect(lines.length).toBe(KEYS.length);
  return obj;
}

const base = (o: Record<string, unknown>): Record<string, unknown> => {
  const r = { action: "stop", attempt: 0, change: CHANGE, command: null, human: false, max_attempts: 3, reason: null, state: "unknown", task: null, ...o };
  return { tasks: r.task === null ? [] : [r.task], ...r };
};

beforeAll(() => {
  p = new Project(NO_ID_FIXTURE);
  process.env.SPECCTX_NOW = "2026-10-28T10:00:00.000Z";
});

afterAll(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

describe("specctx next walks the decision order", () => {
  test("SCN-LOOP-001-2 no change: plan with new change", async () => {
    const q = new Project(NO_ID_FIXTURE);
    try {
      rmSync(q.path(`openspec/changes/${CHANGE}`), { recursive: true });
      const r = await q.run("next", "--json");
      expect(r.code, r.err).toBe(0);
      expect(JSON.parse(r.out)).toEqual(base({ action: "plan", change: null, command: "specctx new change <name>", human: true, reason: "no active change", state: "no_change" }));
      // a --change that names no folder gives the same, with the name filled
      const n = await p.run("next", "--json", "--change", "nope");
      expect(JSON.parse(n.out)).toEqual(base({ action: "plan", change: "nope", command: "specctx new change nope", human: true, reason: "no change nope", state: "no_change" }));
    } finally {
      q.cleanup();
    }
  });

  test("SCN-LOOP-001-4 an open question for the change comes before every other rule", async () => {
    p.write(".ctx/questions.json", JSON.stringify([{ n: 1, asked_at: "2026-10-28", task: CHANGE, text: "Keep the 15 minute timeout?", status: "open" }]) + "\n");
    expect(await next()).toEqual(base({ action: "ask", command: 'specctx handoff resolve 1 "<answer>"', human: true, reason: "Keep the 15 minute timeout?", state: "question_open", task: null }));
    // REQ-LOOP-041 a question on a task leaves the other steps free
    p.write(".ctx/questions.json", JSON.stringify([{ n: 1, asked_at: "2026-10-28", task: `${CHANGE}/1.3`, text: "Keep the 15 minute timeout?", status: "open" }]) + "\n");
    expect((await next()).action).toBe("cite");
    // a question with task none blocks nothing
    p.write(".ctx/questions.json", JSON.stringify([{ n: 1, asked_at: "2026-10-28", task: "none", text: "Keep the 15 minute timeout?", status: "open" }]) + "\n");
    const restore = hideDesign();
    expect((await next()).action).toBe("plan");
    restore();
    rmSync(p.path(".ctx/questions.json"));
    rmSync(p.path(".ctx/handoff.md"), { force: true }); // no old handoff to migrate (069/D4)
  });

  test("SCN-LOOP-001-2 planning incomplete: plan with the step text. Another schema: stop", async () => {
    const restore = hideDesign();
    // REQ-LOOP-042 a task has [x], so no approval of the proposal is due, and the agent goes on
    expect(await next()).toEqual(base({
      action: "plan", command: "Write design.md of add-mfa, the design artifact. See the plan action of specctx-run.", human: false, reason: "planning is not complete", state: "planning",
    }));
    restore();
    // SCN-LOOP-024-2 a schema that spec-driven does not name stops next
    p.write(`openspec/changes/${CHANGE}/.openspec.yaml`, "schema: custom\ncreated: 2026-11-01\n");
    expect(await next()).toEqual(base({
      action: "stop", reason: "schema custom is not supported. Planning needs schema spec-driven.", state: "planning_unsupported",
    }));
    p.write(`openspec/changes/${CHANGE}/.openspec.yaml`, "schema: spec-driven\ncreated: 2026-11-01\n");
  });

  test("SCN-LOOP-001-3 cite: a header without an ID or a task without a REQ", async () => {
    expect(await next()).toEqual(base({
      action: "cite", command: `specctx query --change ${CHANGE} --kind req`, reason: `missing-id Second factor at ${SPEC}:5`, state: "citation_missing", task: `${CHANGE}/1.1`,
    }));
    // IDs in the delta, then the tasks still lack a REQ and a Verify
    p.write(SPEC, "# user-auth\n\n## ADDED Requirements\n\n### Requirement: REQ-UA-001 Second factor\nThe system SHALL ask for a TOTP code after a valid password.\n\n#### Scenario: SCN-UA-001-1 Valid code\n- **WHEN** the user enters the current TOTP code\n- **THEN** the system opens a session\n");
    p.touchForward(SPEC);
    const r = await next();
    expect(r.action).toBe("cite");
    expect(r.reason).toBe(`task-without-req ${CHANGE}/1.1 at ${TASKS}:5`);
    // SCN-LOOP-004-1 a weak Verify on the first open task is a citation gap
    p.write(TASKS, "# Tasks\n\n## 1. Second factor\n\n- [ ] 1.1 Add the TOTP secret store [REQ-UA-001] Verify: `true`\n- [ ] 1.2 Shorten the session timeout [REQ-UA-001] Verify: `node -e 0`\n");
    p.touchForward(TASKS);
    expect(await next()).toEqual(base({
      action: "cite", command: `specctx query --change ${CHANGE} --kind req`, reason: `weak-verify ${CHANGE}/1.1 at ${TASKS}:5`, state: "citation_missing", task: `${CHANGE}/1.1`,
    }));
    // SCN-LOOP-004-2 a real command clears the gap
    p.write(TASKS, p.read(TASKS).replace("Verify: `true`", "Verify: `bun test tests/a.test.ts`"));
    p.touchForward(TASKS, 6000);
    // REQ-LOOP-009 SCN-LOOP-009-1 the plan stop comes first. SCN-LOOP-009-2 the printed command with a resolve ends it.
    const text = `plan ready for ${CHANGE}. Approve to start the tasks?`;
    // REQ-LEARN-002 a plan skill comes before the plan question
    p.write("spec-ctx.toml", '[skills]\nplan = ["architect"]\n');
    expect(await next()).toMatchObject({ action: "skill", command: `specctx ran architect "<result>" --change ${CHANGE}`, human: false, state: "skill_plan", task: null });
    rmSync(p.path("spec-ctx.toml"));
    expect(await next()).toEqual(base({
      action: "ask", command: `specctx handoff ask --change ${CHANGE} --plan "${text}"`, human: true, reason: text, state: "plan_stop",
    }));
    expect((await p.run("handoff", "ask", "--change", CHANGE, "--plan", text)).code).toBe(0);
    expect((await p.run("handoff", "resolve", "1", "--approve", "yes")).code).toBe(0);
    expect(await next()).toEqual(base({ action: "start", command: `specctx task start ${CHANGE}/1.1`, state: "task_open", task: `${CHANGE}/1.1` }));
    rmSync(p.path(".ctx/questions"), { recursive: true, force: true });
    rmSync(p.path(".ctx/handoff.md"), { force: true }); // no old handoff to migrate (069/D4)
    p.write(TASKS, "# Tasks\n\n## 1. Second factor\n\n- [x] 1.1 Add the TOTP secret store [REQ-UA-001] Verify: `node -e 0`\n- [x] 1.2 Shorten the session timeout [REQ-UA-001] Verify: `node -e 0`\n- [ ] 1.3 Add the TOTP prompt to the login form [REQ-UA-001] Verify: `echo boom && exit 1`\n");
    p.touchForward(TASKS);
  });

  test("SCN-LOOP-001-3 repair: a ticked task without evidence", async () => {
    expect(await next()).toEqual(base({ action: "repair", command: `specctx task done ${CHANGE}/1.1`, state: "done_without_evidence", task: `${CHANGE}/1.1` }));
    expect((await p.run("task", "done", `${CHANGE}/1.1`)).code).toBe(0);
    expect((await next()).task).toBe(`${CHANGE}/1.2`);
    expect((await p.run("task", "done", `${CHANGE}/1.2`)).code).toBe(0);
  });

  test("SCN-LOOP-001-3 start, work, fix, and the cap", async () => {
    expect(await next()).toEqual(base({ action: "start", command: `specctx task start ${CHANGE}/1.3`, state: "task_open", task: `${CHANGE}/1.3` }));
    process.env.SPECCTX_NOW = "2026-10-28T10:10:00.000Z";
    expect((await p.run("task", "start", `${CHANGE}/1.3`)).code).toBe(0);
    expect(await next()).toEqual(base({ action: "work", command: `specctx task done ${CHANGE}/1.3`, state: "task_started", task: `${CHANGE}/1.3` }));
    process.env.SPECCTX_NOW = "2026-10-28T10:11:00.000Z";
    expect((await p.run("task", "done", `${CHANGE}/1.3`)).code).toBe(1);
    expect(await next()).toEqual(base({
      action: "fix", attempt: 1, command: `specctx task done ${CHANGE}/1.3`, reason: "Verify failed (exit 1): boom", state: "task_failed", task: `${CHANGE}/1.3`,
    }));
    process.env.SPECCTX_NOW = "2026-10-28T10:12:00.000Z";
    await p.run("task", "done", `${CHANGE}/1.3`);
    process.env.SPECCTX_NOW = "2026-10-28T10:13:00.000Z";
    const cap = await p.run("task", "done", `${CHANGE}/1.3`);
    expect(cap.out).toContain("blocked: question 1 written.");
    // the question that task done wrote blocks the change
    const ask = await next();
    expect(ask).toEqual(base({
      action: "ask", attempt: 3, command: 'specctx handoff resolve 1 "<answer>"', human: true,
      reason: `task ${CHANGE}/1.3 failed Verify 3 times. Last: boom. What should change?`, state: "question_open", task: `${CHANGE}/1.3`,
    }));
    // without the question file the cap still stops the loop, and next names the question to ask
    renameSync(p.path(".ctx/questions"), p.path(".ctx/saved"));
    rmSync(p.path(".ctx/handoff.md"), { force: true }); // no old handoff to migrate (069/D4)
    expect(await next()).toEqual(base({
      action: "ask", attempt: 3, command: `specctx handoff ask "task ${CHANGE}/1.3 failed Verify 3 times. Last: boom. What should change?"`, human: true,
      reason: "Verify failed (exit 1): boom", state: "attempts_exhausted", task: `${CHANGE}/1.3`,
    }));
    renameSync(p.path(".ctx/saved"), p.path(".ctx/questions"));
    // a resolve resets the window, so the loop goes back to work
    process.env.SPECCTX_NOW = "2026-10-28T10:14:00.000Z";
    expect((await p.run("handoff", "resolve", "1", "mock the clock")).code).toBe(0);
    expect(await next()).toEqual(base({ action: "work", command: `specctx task done ${CHANGE}/1.3`, state: "task_started", task: `${CHANGE}/1.3` }));
    // a current.json that names a done task is stale and changes nothing
    rmSync(p.path(".ctx/current.json"));
    expect((await next()).action).toBe("start");
  });

  test("SCN-LOOP-001-4 gate, then archive with the human flag from [loop] archive", async () => {
    p.write(TASKS, p.read(TASKS).replace("Verify: `echo boom && exit 1`", "Verify: `node -e 0`"));
    p.touchForward(TASKS);
    process.env.SPECCTX_NOW = "2026-10-28T10:20:00.000Z";
    expect((await p.run("task", "done", `${CHANGE}/1.3`)).code).toBe(0);
    expect(await next()).toEqual(base({ action: "gate", command: "specctx gate --strict", state: "gate_due" }));
    // a pass before the newest evidence does not count, and a failed run does not count
    p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: "2026-10-28T10:15:00.000Z", duration_s: 1, failed_step: null, ok: true, steps: [], strict: true }) + "\n");
    expect((await next()).action).toBe("gate");
    p.append(".ctx/gate-log.jsonl", JSON.stringify({ at: "2026-10-28T10:21:00.000Z", duration_s: 1, failed_step: "check", ok: false, steps: ["check"], strict: true }) + "\n");
    expect((await next()).action).toBe("gate");
    p.append(".ctx/gate-log.jsonl", JSON.stringify({ at: "2026-10-28T10:22:00.000Z", duration_s: 1, failed_step: null, ok: true, steps: [], strict: true }) + "\n");
    // REQ-LOOP-007 the archive stop under ask names the archive question (031/D2)
    expect(await next()).toEqual(base({ action: "archive", command: `specctx handoff ask --change ${CHANGE} "archive ${CHANGE}?"`, human: true, state: "gate_passed" }));
    p.write("spec-ctx.toml", "[loop]\narchive = \"auto\"\n");
    expect(await next()).toEqual(base({ action: "archive", command: `specctx archive ${CHANGE} -y`, human: false, state: "gate_passed" }));
    rmSync(p.path("spec-ctx.toml"));
  });

  test("SCN-LOOP-001-1 every action over every state is in the closed list", () => {
    expect(seen.length).toBeGreaterThanOrEqual(14);
    const actions = new Set(seen.map((o) => o.action));
    for (const a of actions) expect(ACTIONS, String(a)).toContain(a);
    // the walk reached every action of the list
    expect([...ACTIONS].filter((a) => !actions.has(a))).toEqual([]);
  });

  test("SCN-LOOP-001-1 the human form of every state passes lint ste with baseline 0", () => {
    expect(outputs.length).toBe(seen.length);
    for (const text of outputs) {
      // the question text is quoted data, not help text
      const own = text.split("\n").filter((l) => !l.startsWith("reason: ") && !l.includes("handoff ask"));
      const hard = lintSte(own.join("\n")).findings.filter((f) => f.level === "advisory-free");
      expect(hard, text).toEqual([]);
    }
  });

  test("the flag and the usage errors", async () => {
    const r = await p.run("next", "extra");
    expect(r.code).toBe(2);
    expect(r.err).toContain("next takes no arguments");
    expect((await p.run("next", "--change")).code).toBe(2);
    expect((await p.run("next", "--change", CHANGE, "--json")).code).toBe(0);
  });
});

describe("next under a nested npx", () => {
  const savedPackage = process.env.npm_config_package;
  const savedCall = process.env.npm_config_call;
  afterEach(() => {
    if (savedPackage === undefined) delete process.env.npm_config_package;
    else process.env.npm_config_package = savedPackage;
    if (savedCall === undefined) delete process.env.npm_config_call;
    else process.env.npm_config_call = savedCall;
    delete process.env.SPECCTX_OPENSPEC;
  });

  test("SCN-DIST-016-3 next starts no OpenSpec process under the nested npx variables", async () => {
    const q = new Project(NO_ID_FIXTURE);
    try {
      q.write("stub.sh", `#!/bin/sh\ntouch "${q.path("marker")}"\nexit 1\n`);
      chmodSync(q.path("stub.sh"), 0o755);
      process.env.npm_config_package = "@fission-ai/openspec@1.0.0";
      process.env.npm_config_call = "specctx next";
      process.env.SPECCTX_OPENSPEC = q.path("stub.sh");
      const r = await q.run("next", "--json");
      expect(r.code, r.err).toBe(0);
      expect(JSON.parse(r.out).state).not.toBe("planning_unsupported");
      expect(existsSync(q.path("marker"))).toBe(false);
    } finally {
      q.cleanup();
    }
  });
});
