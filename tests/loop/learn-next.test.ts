// Covers: REQ-LEARN-006, SCN-LEARN-006-1, SCN-LEARN-006-2, SCN-LEARN-006-3, REQ-LOOP-026, SCN-LOOP-026-4, REQ-LOOP-015, SCN-LOOP-015-1, SCN-LEARN-002-6
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rmSync } from "node:fs";
import { addQuestion, fullName, resolveQuestion, type Verdict } from "../../src/handoff/questions.ts";
import { writeLesson, writeRan } from "../../src/learn/records.ts";
import { lintSte } from "../../src/lint/ste.ts";
import { Project } from "../helpers.ts";

// The learn step of 096/D4 to D7 on the base fixture. The answers are lane 6, so the lessons come from the function they will call.

let p: Project;
let clock = 0;
const C = "001-x";
const LEARN = `specctx learn --change ${C}`;
const ASK = `specctx handoff ask --change ${C} "archive ${C}?"`;
const REFRESH = "Unknown action? Run specctx init --skills --force, then specctx next.";
const WHAT = `Run the command. It prints what went wrong in ${C} and before. Look for a fault that came back, and give one of the three answers.`;
const line = (n: string): string => `- [ ] ${n} Work on \`src/a.ts\`. [REQ-AAA-001] Verify: \`test -f tests/a.cases.ts\``;

const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  clock = 0;
  tick();
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  p.write(`openspec/changes/${C}/tasks.md`, ["# Tasks", "", "## 1. Alpha", "", line("1.1"), line("1.2"), ""].join("\n"));
});
afterEach(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

async function next(): Promise<Record<string, unknown>> {
  const r = await p.run("next", "--json");
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Record<string, unknown>;
}
async function ok(...args: string[]): Promise<void> {
  tick();
  const r = await p.run(...args);
  expect(r.code, r.out + r.err).toBe(0);
}
const closeAll = async (): Promise<void> => {
  await ok("task", "done", "001/1.1");
  await ok("task", "done", "001/1.2");
};
const reopen = async (reason: string): Promise<void> => {
  await ok("task", "reopen", "001/1.2", reason);
  await ok("task", "done", "001/1.2");
};
const none = (change = C): void => {
  tick();
  writeLesson(p.root, { kind: "none", change, text: "one time slip", notes: [] });
};
const note = (change: string | null = C): void => {
  tick();
  writeLesson(p.root, { kind: "note", change, text: "the owner wants short lines" });
};
const archive = (answer: string, verdict: Verdict): void => {
  tick();
  const q = addQuestion(p.root, C, `archive ${C}?`, "archive");
  tick();
  resolveQuestion(p.root, fullName(q), answer, verdict);
};
const passGate = (): void => p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: tick(), duration_s: 1, failed_step: null, ok: true, steps: [], strict: true }) + "\n");

describe("the learn step of next", () => {
  test("SCN-LEARN-006-1 it comes once for a change with a reopen, before the stale evidence and the gate", async () => {
    await closeAll();
    await ok("task", "reopen", "001/1.2", "wrong path");
    expect((await next()).action).toBe("start");
    await ok("task", "done", "001/1.2");
    p.append("src/a.ts", "export const later = 2;\n");
    expect(await next()).toEqual({
      action: "learn", attempt: 0, change: C, command: LEARN, human: false, max_attempts: 3, reason: `${WHAT} ${REFRESH}`, state: "learn_due", task: null, tasks: [],
    });
    // the answer of another change does not close it
    none("002-y");
    expect((await next()).action).toBe("learn");
    none();
    expect((await next()).state).toBe("evidence_stale");
    await ok("task", "reverify", C);
    expect((await next()).state).toBe("gate_due");
    // it comes once, also after one more reopen
    await reopen("a second slip");
    expect((await next()).state).toBe("gate_due");
  });

  test("with no experience, or with stale evidence only, next stays as before", async () => {
    await closeAll();
    expect((await next()).state).toBe("gate_due");
    await reopen("stale evidence: src/a.ts");
    expect((await next()).state).toBe("gate_due");
  });

  test("the review skills come first", async () => {
    p.write("spec-ctx.toml", '[skills]\nreview = ["architect"]\n');
    await closeAll();
    await reopen("wrong path");
    expect((await next()).action).toBe("skill");
    tick();
    writeRan(p.root, C, { moment: "review", name: "architect", result: "no fault" });
    expect((await next()).action).toBe("learn");
  });

  test("SCN-LEARN-006-2 SCN-LOOP-015-1 a rejected archive brings it back, and then the stop still names the rejection", async () => {
    await closeAll();
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true, reason: null });
    archive("the docs are wrong", "rejected");
    expect(await next()).toMatchObject({
      action: "learn", human: false, command: LEARN, reason: `archive rejected in question 1: the docs are wrong. Repair the work first. ${WHAT} ${REFRESH}`,
    });
    await reopen("the docs are wrong");
    expect((await next()).action).toBe("learn");
    none();
    expect((await next()).state).toBe("gate_due");
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true, state: "gate_passed", command: ASK, reason: "archive rejected in question 1: the docs are wrong" });
    // each rejection asks once more, and an answer at the same time counts as before it
    archive("still wrong", "rejected");
    writeLesson(p.root, { kind: "none", change: C, text: "same time", notes: [] });
    expect((await next()).action).toBe("learn");
    none();
    passGate();
    archive("yes", "approved");
    expect(await next()).toMatchObject({ action: "archive", human: false, reason: "archive approved in question 3" });
  });

  test("SCN-LEARN-006-3 a note after the approval changes nothing, and it waits for the next change", async () => {
    await closeAll();
    passGate();
    archive("yes", "approved");
    note();
    expect(await next()).toMatchObject({ action: "archive", human: false });
    // the learn step does not come back when an edit voids the approval
    p.append("src/a.ts", "export const later = 2;\n");
    await ok("task", "reverify", C);
    expect((await next()).state).toBe("gate_due");
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true });
  });

  test("a note of another change, or of none, that no answer lists is an experience here", async () => {
    await closeAll();
    note(null);
    expect((await next()).action).toBe("learn");
  });

  test("a damaged lesson gives its line in the reason, before the refresh", async () => {
    await closeAll();
    note();
    p.write(".ctx/lessons/aaaaaa.json", "{");
    const d = await next();
    expect(d.reason).toBe(`${WHAT} .ctx/lessons/aaaaaa.json does not hold a lesson. ${REFRESH}`);
    expect(lintSte(String(d.reason)).findings.filter((f) => f.level === "advisory-free")).toEqual([]);
  });
});

describe("the gate is newer than each record", () => {
  test("SCN-LOOP-026-4 a record of a skill or a learn answer after the gate makes the gate due", async () => {
    await closeAll();
    passGate();
    expect((await next()).state).toBe("gate_passed");
    // a note does not count. With an older answer the learn step stays closed.
    none();
    expect((await next()).state).toBe("gate_due");
    passGate();
    note();
    expect((await next()).state).toBe("gate_passed");
    tick();
    writeRan(p.root, C, { moment: "review", name: "architect", result: "no fault" });
    expect((await next()).state).toBe("gate_due");
    // an equal time counts as before
    p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: process.env.SPECCTX_NOW, ok: true, steps: [], strict: true }) + "\n");
    expect((await next()).state).toBe("gate_due");
    passGate();
    // the records of another change do not count
    none("002-y");
    writeRan(p.root, "002-y", { moment: "plan", name: "architect", result: "no fault" });
    expect((await next()).state).toBe("gate_passed");
  });

  test("SCN-LOOP-026-4 an answer after the approval voids the approval", async () => {
    await closeAll();
    passGate();
    archive("yes", "approved");
    expect(await next()).toMatchObject({ action: "archive", human: false });
    none();
    expect((await next()).state).toBe("gate_due");
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true, command: ASK });
  });
});
