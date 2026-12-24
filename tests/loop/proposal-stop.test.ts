// Covers: REQ-LOOP-042, REQ-LOOP-009, SCN-LOOP-042-1, SCN-LOOP-042-2, SCN-LOOP-042-3, SCN-LOOP-042-4
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rmSync } from "node:fs";
import { planFiles, Project } from "../helpers.ts";

// One approval on the proposal, and then the agent writes the rest of the plan and starts.

let p: Project;
const C = "002-ids";
const DIR = `openspec/changes/${C}`;
const TEXT = `proposal ready for ${C}. Approve to write the spec and the tasks, and to build?`;
const STOP = { action: "ask", human: true, state: "plan_stop", command: `specctx handoff ask --change ${C} --plan "${TEXT}"` };
const TASKS = "# Tasks\n\n## 1. Work\n\n- [ ] 1.1 Work on `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n";

beforeEach(() => {
  p = new Project();
  rmSync(p.path("openspec/changes/001-x"), { recursive: true, force: true });
  planFiles(p, C);
  p.write(`${DIR}/tasks.md`, TASKS);
});
afterEach(() => p.cleanup());

async function next(): Promise<Record<string, unknown>> {
  const r = await p.run("next", "--json", "--change", C);
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Record<string, unknown>;
}
async function ok(...args: string[]): Promise<void> {
  const r = await p.run(...args);
  expect(r.code, r.out + r.err).toBe(0);
}
const answer = async (n: number, ...args: string[]): Promise<void> => {
  await ok("handoff", "ask", "--change", C, "--plan", TEXT);
  expect((await next()).state).toBe("question_open");
  await ok("handoff", "resolve", String(n), ...args);
};
/** remove files of the plan, and give the function that writes them back */
function hide(...names: string[]): () => void {
  const saved = names.map((n) => [n, p.read(`${DIR}/${n}`)] as const);
  for (const n of names) rmSync(p.path(`${DIR}/${n}`));
  return () => saved.forEach(([n, text]) => p.write(`${DIR}/${n}`, text));
}

describe("the approval of the proposal", () => {
  test("SCN-LOOP-042-1 SCN-LOOP-042-2 one question after the proposal, and none after the tasks", async () => {
    const restore = hide("design.md", "tasks.md");
    expect(await next()).toMatchObject({ ...STOP, reason: TEXT });
    p.write("spec-ctx.toml", '[skills]\nplan = ["architect"]\n');
    expect(await next()).toMatchObject({ action: "skill", state: "skill_plan", human: false });
    rmSync(p.path("spec-ctx.toml"));
    await answer(1, "--approve", "yes");
    expect(await next()).toMatchObject({ action: "plan", state: "planning", human: false });
    restore();
    expect(await next()).toMatchObject({ action: "start", task: "002/1.1", human: false });
  });

  test("the proposal itself still needs a human", async () => {
    hide("proposal.md", "design.md", "tasks.md");
    expect(await next()).toMatchObject({ action: "plan", state: "planning", human: true });
  });

  test("SCN-LOOP-042-3 a rejection holds until a new approval, also after an approval and after a start", async () => {
    const restore = hide("tasks.md");
    await answer(1, "--reject", "smaller");
    expect(await next()).toMatchObject({ ...STOP, reason: "plan rejected in question 1: smaller" });
    await answer(2, "--approve", "yes");
    expect(await next()).toMatchObject({ action: "plan", human: false });
    await answer(3, "--reject", "smaller still");
    p.write(".ctx/current.json", JSON.stringify({ task: "002/1.1" }));
    expect(await next()).toMatchObject({ ...STOP, reason: "plan rejected in question 3: smaller still" });
    rmSync(p.path(".ctx/current.json"));
    await answer(4, "--approve", "yes");
    restore();
    expect((await next()).action).toBe("start");
  });

  test("a started change with a missing file gets no such stop", async () => {
    p.write(".ctx/current.json", JSON.stringify({ task: "002/1.1" }));
    hide("design.md");
    expect(await next()).toMatchObject({ action: "plan", state: "planning", human: false });
  });

  test("SCN-LOOP-042-4 a complete plan with no question keeps its stop", async () => {
    expect(await next()).toMatchObject({ action: "ask", state: "plan_stop", reason: `plan ready for ${C}. Approve to start the tasks?` });
  });
});
