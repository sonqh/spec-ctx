// Covers: REQ-LEARN-009, SCN-LEARN-009-1, SCN-LEARN-009-2, SCN-LEARN-009-3, REQ-LOOP-007
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rmSync } from "node:fs";
import { writeLesson } from "../../src/learn/records.ts";
import { Project, type Run } from "../helpers.ts";
import { asked } from "./asked.ts";

let p: Project;
let clock = 0;
const C = "001-x";
const Q = `archive ${C}?`;
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());

beforeEach(async () => {
  clock = 0;
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  p.write(`openspec/changes/${C}/tasks.md`, "# Tasks\n\n## 1. Alpha\n\n- [ ] 1.1 Work on `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n");
});
afterEach(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

async function ok(...args: string[]): Promise<Run> {
  tick();
  const r = await p.run(...args);
  expect(r.code, r.out + r.err).toBe(0);
  return r;
}
const next = async (): Promise<Record<string, unknown>> => JSON.parse((await ok("next", "--json")).out);
const lesson = (l: Parameters<typeof writeLesson>[1]) => {
  tick();
  return writeLesson(p.root, l);
};
const propose = (text: string, change = C) => lesson({ kind: "propose", change, text, notes: [] });
const none = () => lesson({ kind: "none", change: C, text: "one slip", notes: [] });
const passGate = (): void => p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: tick(), ok: true, steps: [], strict: true }) + "\n");
/** the words of the command that `next` printed. The question is the last one. */
const runAsk = async (command: unknown): Promise<Run> => {
  const m = /^specctx (handoff ask --change \S+) "([^"]*)"$/.exec(String(command))!;
  return ok(...m[1]!.split(" "), m[2]!);
};
const last = (): Record<string, unknown> => asked(p).at(-1);

describe("the lessons in the archive question", () => {
  test("SCN-LEARN-009-1 the printed command stores the text and one part for each lesson", async () => {
    await ok("task", "done", "001/1.1");
    lesson({ kind: "test", change: C, text: "wrong path", file: "tests/slip.test.ts", run: "bun test tests/slip.test.ts", notes: [] });
    const fix = propose("task done refuses a weak Verify");
    propose("a fix of another change", "000-old");
    passGate();
    const d = await next();
    expect(d).toMatchObject({ action: "archive", human: true, command: `specctx handoff ask --change ${C} "${Q}"` });
    await runAsk(d.command);
    const text = `${Q} | learned: test tests/slip.test.ts (wrong path) | learned: propose ${fix.key} "task done refuses a weak Verify"`;
    expect(last()).toMatchObject({ stage: "archive", status: "open", text });
    expect(await next()).toMatchObject({ action: "ask", human: true, reason: text });
  });

  test("SCN-LEARN-009-3 after a rejection and the answer none, the new question still names the proposal", async () => {
    await ok("task", "done", "001/1.1");
    const fix = propose("check the path");
    passGate();
    await ok("handoff", "ask", "--change", C, Q);
    await ok("handoff", "resolve", "1", "--reject", "the docs are wrong");
    none();
    passGate();
    await runAsk((await next()).command);
    expect(last()).toMatchObject({ n: 2, text: `${Q} | learned: propose ${fix.key} "check the path"` });
  });

  test("SCN-LEARN-009-2 with the answer none, a plan question, or a design question the text stays", async () => {
    await ok("task", "done", "001/1.1");
    none();
    lesson({ kind: "note", change: C, text: "short lines" });
    passGate();
    await ok("handoff", "ask", "--change", C, Q);
    expect(last()).toMatchObject({ stage: "archive", text: Q });
    propose("check the path");
    await ok("handoff", "ask", "--change", C, "--plan", "plan ready?");
    expect(last()).toMatchObject({ stage: "plan", text: "plan ready?" });
    await ok("task", "reopen", "001/1.1", "wrong path");
    await ok("handoff", "ask", "--change", C, "which cache?");
    expect(last()).toMatchObject({ stage: "design", text: "which cache?" });
    // a question with no change is no archive question
    await ok("handoff", "ask", "which color?");
    expect(last()).toMatchObject({ text: "which color?" });
  });

  test("an empty question still exits 2, and a damaged lesson gives one stderr line", async () => {
    await ok("task", "done", "001/1.1");
    propose("check the path");
    expect((await p.run("handoff", "ask", "--change", C, " ")).code).toBe(2);
    expect(asked(p)).toEqual([]);
    p.write(".ctx/lessons/aaaaaa.json", "{");
    passGate();
    const r = await ok("handoff", "ask", "--change", C, Q);
    expect(r.err).toContain("warning: .ctx/lessons/aaaaaa.json does not hold a lesson\n");
    expect(String(last().text)).toContain("learned: propose");
  });
});
