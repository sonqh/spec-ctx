// Covers: REQ-LEARN-002, SCN-LEARN-002-1, SCN-LEARN-002-2, SCN-LEARN-002-3, SCN-LEARN-002-4, SCN-LEARN-002-5, SCN-LEARN-002-6, REQ-LOOP-009, REQ-LOOP-015, REQ-LOOP-007, SCN-LOOP-007-5, REQ-LOOP-026, SCN-LOOP-026-4
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rmSync } from "node:fs";
import { fullName, addQuestion, resolveQuestion, type QuestionStage, type Verdict } from "../../src/handoff/questions.ts";
import { type Moment, writeRan } from "../../src/loop/ran.ts";
import { lintSte } from "../../scripts/lint/ste.ts";
import { Project } from "../helpers.ts";
import { asked } from "../handoff/asked.ts";

// The skill step of 096/D2 on the base fixture. `ran` is lane 6, so the records come from the function that it will call.

let p: Project;
let clock = 0;
const C = "001-x";
const TASKS = `openspec/changes/${C}/tasks.md`;
const PLAN = "skill_plan";
const REFRESH = "Unknown action? Run specctx init --skills --force, then specctx next.";
const task = (n: string, box = " "): string => `- [${box}] ${n} Work on \`src/a.ts\`. [REQ-AAA-001] Verify: \`test -f tests/a.cases.ts\``;
const tasks = (...lines: string[]): void => p.write(TASKS, ["# Tasks", "", "## 1. Alpha", "", ...lines, ""].join("\n"));

beforeEach(() => {
  clock = 0;
  tick();
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  tasks(task("1.1"), task("1.2"));
});
afterEach(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());
const skills = (plan: string[], review: string[] = []): void => p.write("spec-ctx.toml", `[skills]\nplan = ${JSON.stringify(plan)}\nreview = ${JSON.stringify(review)}\n`);

async function next(...args: string[]): Promise<Record<string, unknown>> {
  const r = await p.run("next", "--json", ...args);
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Record<string, unknown>;
}
async function ok(...args: string[]): Promise<void> {
  tick();
  const r = await p.run(...args);
  expect(r.code, r.out + r.err).toBe(0);
}
const ran = (moment: Moment, name: string, change = C): void => {
  tick();
  writeRan(p.root, change, { moment, name, result: "no fault" });
};
const answer = (stage: QuestionStage, text: string, verdict: Verdict): void => {
  tick();
  const q = addQuestion(p.root, C, `${stage}?`, stage);
  tick();
  resolveQuestion(p.root, fullName(q), text, verdict);
};
const command = (name: string, change = C): string => `specctx ran ${name} "<result>" --change ${change}`;
const passGate = (): void => p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: tick(), duration_s: 1, failed_step: null, ok: true, steps: [], strict: true }) + "\n");

describe("the skill step of next", () => {
  test("SCN-LEARN-002-1 each plan skill comes once, in order, before the plan question", async () => {
    skills(["product-manager", "docs/skills/x/SKILL.md"]);
    expect(await next()).toEqual({
      action: "skill", attempt: 0, change: C, command: command("product-manager"), human: false, max_attempts: 3,
      reason: `Run the skill product-manager on the plan of ${C} and fix what it finds. Then run the command with the result. ${REFRESH}`,
      state: PLAN, task: null, tasks: [],
    });
    // the record of another change, of the other moment, or of another name does not count
    ran("plan", "product-manager", "002-y");
    ran("review", "product-manager");
    ran("plan", "architect");
    expect((await next()).command).toBe(command("product-manager"));
    ran("plan", "product-manager");
    expect(await next()).toMatchObject({ action: "skill", human: false, state: PLAN, command: command("docs/skills/x/SKILL.md") });
    ran("plan", "docs/skills/x/SKILL.md");
    expect(await next()).toMatchObject({ action: "ask", human: true, state: "plan_stop" });
  });

  test("SCN-LEARN-002-1 the command goes through the run prefix", async () => {
    p.write("spec-ctx.toml", '[cli]\nrun = "npx spec-ctx"\n[skills]\nplan = ["architect"]\n');
    const d = await next();
    expect(d.command).toBe(`npx spec-ctx ran architect "<result>" --change ${C}`);
    expect(d.reason).toContain("Unknown action? Run npx spec-ctx init --skills --force, then npx spec-ctx next.");
  });

  test("SCN-LOOP-007-5 an answer to another question before the archive stop approves no archive and skips no step", async () => {
    skills([], ["architect"]);
    answer("plan", "yes", "approved");
    await ok("task", "done", "001/1.1");
    await ok("task", "reopen", "001/1.1", "wrong path");
    await ok("task", "done", "001/1.1");
    await ok("task", "done", "001/1.2");
    const other = async (n: number): Promise<void> => {
      await ok("handoff", "ask", "--change", C, "May I rename a file later?");
      expect(asked(p).at(-1)).toMatchObject({ n, stage: "design" });
      // it is no approval question, so the flag is an error and the plain answer is not a verdict
      expect((await p.run("handoff", "resolve", String(n), "--approve", "yes")).code).toBe(2);
      await ok("handoff", "resolve", String(n), "yes");
    };
    await other(2);
    expect(await next()).toMatchObject({ action: "skill", state: "skill_review" });
    ran("review", "architect");
    await other(3);
    expect((await next()).action).toBe("gate");
    await other(4);
    expect((await next()).action).toBe("gate");
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true, command: `specctx handoff ask --change ${C} "archive ${C}?"` });

    // the old gate still counts after a rejection, and the owner has not seen the repair
    await ok("handoff", "ask", "--change", C, `archive ${C}?`);
    expect(asked(p).at(-1)).toMatchObject({ n: 5, stage: "archive" });
    await ok("handoff", "resolve", "5", "--reject", "the docs are wrong");
    await other(6);
    expect(await next()).toMatchObject({ action: "skill", state: "skill_review", human: false });
    ran("review", "architect");
    await other(7);
    // the new record is newer than the gate run
    expect((await next()).action).toBe("gate");
  });

  test("SCN-LEARN-002-2 the review comes after the last task, before the stale evidence and the gate", async () => {
    skills([], ["architect"]);
    await ok("task", "start", "001/1.1");
    expect((await next()).action).toBe("work");
    await ok("task", "done", "001/1.1");
    expect((await next()).action).toBe("start");
    await ok("task", "done", "001/1.2");
    expect(await next()).toMatchObject({
      action: "skill", human: false, state: "skill_review", command: command("architect"), task: null,
      reason: `Run the skill architect on the work of ${C} and fix what it finds. Then run the command with the result. ${REFRESH}`,
    });
    p.append("src/a.ts", "export const later = 2;\n");
    expect((await next()).state).toBe("skill_review");
    ran("review", "architect");
    expect((await next()).state).toBe("evidence_stale");
    await ok("task", "reverify", C);
    expect((await next()).state).toBe("gate_due");
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true, state: "gate_passed" });
  });

  test("SCN-LEARN-002-3 a task that opens again after the review does not bring the skill back", async () => {
    skills([], ["architect"]);
    await ok("task", "done", "001/1.1");
    await ok("task", "done", "001/1.2");
    ran("review", "architect");
    await ok("task", "reopen", "001/1.2", "the review found a fault");
    expect((await next()).action).toBe("start");
    await ok("task", "done", "001/1.2");
    expect((await next()).action).not.toBe("skill");
  });

  test("SCN-LEARN-002-4 a rejected plan brings each skill back, and the reason starts with the answer", async () => {
    skills(["product-manager", "architect"]);
    ran("plan", "product-manager");
    ran("plan", "architect");
    answer("plan", "split lane 2", "rejected");
    const start = "plan rejected in question 1: split lane 2. Change the plan first. Run the skill ";
    for (const name of ["product-manager", "architect"]) {
      const d = await next();
      expect(d).toMatchObject({ action: "skill", human: false, state: PLAN, command: command(name) });
      expect(d.reason).toBe(`${start}${name} on the plan of ${C} and fix what it finds. Then run the command with the result. ${REFRESH}`);
      ran("plan", name);
    }
    expect(await next()).toMatchObject({ action: "ask", human: true, state: "plan_stop", reason: "plan rejected in question 1: split lane 2" });
    answer("plan", "yes", "approved");
    expect((await next()).action).toBe("start");
  });

  test("SCN-LEARN-002-4 a rejected archive brings the review back, an approved one does not", async () => {
    skills([], ["architect"]);
    await ok("task", "done", "001/1.1");
    await ok("task", "done", "001/1.2");
    ran("review", "architect");
    passGate();
    answer("archive", "the docs are wrong.", "rejected");
    const d = await next();
    expect(d).toMatchObject({ action: "skill", human: false, state: "skill_review" });
    expect(d.reason).toMatch(/^archive rejected in question 1: the docs are wrong\. Repair the work first\. Run the skill architect /);
    ran("review", "architect");
    expect((await next()).action).not.toBe("skill");
    passGate();
    answer("archive", "yes", "approved");
    // a skill that the project adds after the approval waits for the next change
    skills([], ["architect", "late"]);
    expect(await next()).toMatchObject({ action: "archive", human: false });
  });

  test("a record at the time of the rejection counts as before it", async () => {
    skills(["architect"]);
    answer("plan", "no", "rejected");
    writeRan(p.root, C, { moment: "plan", name: "architect", result: "x" });
    expect((await next()).action).toBe("skill");
  });

  test("SCN-LEARN-002-5 an empty list, an open question, or an approved plan gives no plan skill", async () => {
    expect((await next()).state).toBe("plan_stop");
    skills([], []);
    expect((await next()).state).toBe("plan_stop");
    skills(["architect"]);
    tick();
    const q = addQuestion(p.root, C, "plan?", "plan");
    expect((await next()).state).toBe("question_open");
    resolveQuestion(p.root, fullName(q), "yes", "approved");
    expect((await next()).action).toBe("start");
    await ok("task", "done", "001/1.1");
    expect((await next()).action).toBe("start");
  });

  test("a missing citation comes before the skill", async () => {
    skills(["architect"]);
    tasks("- [ ] 1.1 No requirement. Verify: `test -f tests/a.cases.ts`");
    expect((await next()).action).toBe("cite");
  });

  test("SCN-LEARN-002-6 a damaged record gives the skill again, and the reason still ends with the refresh", async () => {
    skills(["architect"]);
    p.write(".ctx/ran/001/plan-aaaaaa.json", "{");
    const d = await next();
    expect(d.action).toBe("skill");
    expect(d.reason).toContain(".ctx/ran/001/plan-aaaaaa.json does not hold the record of a skill.");
    expect(String(d.reason).endsWith(REFRESH)).toBe(true);
    expect(lintSte(String(d.reason)).findings.filter((f) => f.level === "advisory-free")).toEqual([]);
  });

  test("SCN-LOOP-026-4 a record of a skill after the gate makes the gate due and voids the approval", async () => {
    skills([], []);
    await ok("task", "done", "001/1.1");
    await ok("task", "done", "001/1.2");
    passGate();
    expect((await next()).state).toBe("gate_passed");
    ran("review", "architect");
    expect((await next()).state).toBe("gate_due");
    // an equal time counts as before
    p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: process.env.SPECCTX_NOW, ok: true, steps: [], strict: true }) + "\n");
    expect((await next()).state).toBe("gate_due");
    passGate();
    // the records of another change do not count
    ran("plan", "architect", "002-y");
    expect((await next()).state).toBe("gate_passed");
    answer("archive", "yes", "approved");
    expect(await next()).toMatchObject({ action: "archive", human: false });
    ran("review", "architect");
    passGate();
    expect(await next()).toMatchObject({ action: "archive", human: true });
  });
});
