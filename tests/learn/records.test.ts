// Covers: REQ-LEARN-005, SCN-LEARN-005-1, SCN-LEARN-005-2, SCN-LEARN-005-3, REQ-LEARN-003, SCN-LEARN-003-4
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { addQuestion, fullName, resolveQuestion } from "../../src/handoff/questions.ts";
import { type Experience, experiences, experiencesNow, type Lesson, readLessons, readRan, writeLesson, writeRan } from "../../src/learn/records.ts";
import { Project } from "../helpers.ts";

let p: Project;
let clock = 0;
let lines: string[] = [];
const warn = (l: string): void => void lines.push(l);
const oldNow = process.env.SPECCTX_NOW;

/** each call moves the clock, so the order of the experiences is known */
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 0, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  p = new Project(null);
  clock = 0;
  lines = [];
});
afterEach(() => {
  p.cleanup();
  if (oldNow === undefined) delete process.env.SPECCTX_NOW;
  else process.env.SPECCTX_NOW = oldNow;
});

/** the evidence of a closed task with one reopen for each reason */
const evidence = (task: string, ...reasons: string[]): void =>
  p.write(`.ctx/evidence/${task}.json`, JSON.stringify({ task, at: tick(), reopens: reasons.map((reason) => ({ at: tick(), reason })) }));
const reject = (folder: string, stage: "plan" | "archive", answer: string): void => {
  tick();
  const q = addQuestion(p.root, folder, `${stage} ${folder}?`, stage);
  tick();
  resolveQuestion(p.root, fullName(q), answer, "rejected");
};
const lesson = (l: Parameters<typeof writeLesson>[1]) => {
  tick();
  return writeLesson(p.root, l);
};
const show = (list: Experience[]): string[] => list.map((x) => `${x.kind} ${x.ref} ${x.text}`);

describe("experiences", () => {
  test("SCN-LEARN-005-1 four kinds now, and the 40 newest before", () => {
    for (let i = 1; i <= 50; i++) evidence(`001/1.${i}`, `old fault ${i}`);
    evidence("002/1.1", "wrong path");
    tick();
    addQuestion(p.root, "002/1.2", "task 002/1.2 failed Verify 3 times. Last: x. What should change?", "cap");
    reject("002-b", "plan", "split lane 2");
    lesson({ kind: "note", change: "002-b", text: "the owner wants\n short lines" });
    const { now, before } = experiences(p.root, "002-b", warn);
    expect(show(now)).toEqual([
      "note 002-b the owner wants short lines",
      "rejected 002-b plan rejected: split lane 2",
      "cap 002/1.2 task 002/1.2 failed Verify 3 times. Last: x. What should change?",
      "reopen 002/1.1 wrong path",
    ]);
    expect(before).toHaveLength(40);
    expect(show(before)[0]).toBe("reopen 001/1.50 old fault 50");
    expect(show(before)[39]).toBe("reopen 001/1.11 old fault 11");
    // the other change sees the same facts from the other side
    expect(experiences(p.root, "001-a", warn).now.filter((x) => x.kind === "reopen")).toHaveLength(50);
    expect(show(experiences(p.root, "001-a", warn).before)).toEqual([
      "rejected 002-b plan rejected: split lane 2",
      "cap 002/1.2 task 002/1.2 failed Verify 3 times. Last: x. What should change?",
      "reopen 002/1.1 wrong path",
    ]);
    expect(lines).toEqual([]);
  });

  test("a cap question that next printed has no stage, and an approval or another question is no experience", () => {
    tick();
    addQuestion(p.root, "001/1.1", "task 001/1.1 failed Verify 3 times. Last: y. What should change?");
    addQuestion(p.root, "001/1.1", "which color?");
    addQuestion(p.root, "001-a", "design?", "design");
    const q = addQuestion(p.root, "001-a", "archive 001-a?", "archive");
    resolveQuestion(p.root, fullName(q), "yes", "approved");
    expect(experiencesNow(p.root, "001-a", warn).map((x) => x.kind)).toEqual(["cap"]);
  });

  test("SCN-LEARN-005-2 stale evidence is no experience, in each spelling of the history", () => {
    evidence("001/1.1", "stale-evidence 001/1.1", "stale evidence: README.md", '"stale evidence: scripts/recall.mjs" && x', "Stale evidence: a.md");
    expect(experiencesNow(p.root, "001-a", warn)).toEqual([]);
    evidence("001/1.2", "the evidence of a stale lane was wrong");
    expect(show(experiencesNow(p.root, "001-a", warn))).toEqual(["reopen 001/1.2 the evidence of a stale lane was wrong"]);
  });

  test("a reopen of a task that is still open comes from the local record", () => {
    const at = tick();
    p.write(".ctx/local/reopen/001/1.1.json", JSON.stringify({ task: "001/1.1", at: tick(), reason: "second", reopens: [{ at, reason: "first" }] }));
    expect(show(experiencesNow(p.root, "001-a", warn))).toEqual(["reopen 001/1.1 second", "reopen 001/1.1 first"]);
    expect(show(experiences(p.root, "002-b", warn).before)).toEqual(["reopen 001/1.1 second", "reopen 001/1.1 first"]);
  });

  test("SCN-LEARN-005-3 a note that no answer lists belongs to the next change", () => {
    const seen = lesson({ kind: "note", change: "001-a", text: "seen" });
    lesson({ kind: "none", change: "001-a", text: "one slip", notes: [seen.key] });
    const late = lesson({ kind: "note", change: "001-a", text: "late" });
    const none = lesson({ kind: "note", change: null, text: "no change" });
    // 001 answered for `seen`, so 001 keeps it and 002 reads it as an older one
    expect(show(experiencesNow(p.root, "001-a", warn))).toEqual(["note none no change", "note 001-a late", "note 001-a seen"]);
    const two = experiences(p.root, "002-b", warn);
    expect(two.now.map((x) => x.key)).toEqual([none.key, late.key]);
    expect(show(two.before)).toEqual(["note 001-a seen"]);
    // with no active change only the notes that wait are left
    expect(experiencesNow(p.root, null, warn).map((x) => x.key)).toEqual([none.key, late.key]);
    lesson({ kind: "none", change: "002-b", text: "both once", notes: [none.key, late.key] });
    expect(experiencesNow(p.root, "003-c", warn)).toEqual([]);
  });

  test("each test and propose answer shows before, past the 40, and none and drop do not", () => {
    const fix = lesson({ kind: "propose", change: "001-a", text: "check the path", notes: [] });
    lesson({ kind: "test", change: "001-a", text: "wrong path", file: "tests/slip.test.ts", run: "bun test tests/slip.test.ts", notes: [] });
    lesson({ kind: "none", change: "001-a", text: "nothing", notes: [] });
    lesson({ kind: "drop", change: null, text: "not worth it", proposal: fix.key });
    evidence("001/1.1", ...Array.from({ length: 45 }, (_, i) => `r${i}`));
    const { now, before } = experiences(p.root, "002-b", warn);
    expect(now).toEqual([]);
    expect(before).toHaveLength(42);
    expect(show(before).slice(-2)).toEqual(["test 001-a tests/slip.test.ts (wrong path)", "propose 001-a check the path"]);
    expect(before.at(-1)!.key).toBe(fix.key);
  });
});

describe("the files", () => {
  test("each call writes a file of its own, also at one time with one text", () => {
    tick();
    const n: Parameters<typeof writeLesson>[1] = { kind: "note", change: null, text: "twice" };
    const [a, b] = [writeLesson(p.root, n), writeLesson(p.root, n)];
    expect(a.path).toMatch(/^\.ctx\/lessons\/[0-9a-f]{6}\.json$/);
    expect(b.path).not.toBe(a.path);
    expect(JSON.parse(p.read(a.path))).toEqual({ at: process.env.SPECCTX_NOW, change: null, kind: "note", text: "twice" });
    const r = { moment: "plan", name: "architect", result: "2 faults, both fixed" } as const;
    const [c, d] = [writeRan(p.root, "002-b", r), writeRan(p.root, "002-b", r)];
    expect(c.path).toMatch(/^\.ctx\/ran\/002\/plan-[0-9a-f]{6}\.json$/);
    expect(d.path).not.toBe(c.path);
    expect(JSON.parse(p.read(c.path))).toEqual({ at: process.env.SPECCTX_NOW, change: "002-b", ...r });
  });

  test("the readers give each kind back, oldest first, and only the records of the change", () => {
    const made: Lesson[] = [
      lesson({ kind: "note", change: null, text: "a" }),
      lesson({ kind: "none", change: "001-a", text: "b", notes: ["aaaaaa"] }),
      lesson({ kind: "test", change: "001-a", text: "c", file: "tests/c.test.ts", run: "bun test tests/c.test.ts", notes: [] }),
      lesson({ kind: "propose", change: "001-a", text: "d", notes: [] }),
      lesson({ kind: "drop", change: null, text: "e", proposal: "aaaaaa" }),
    ];
    expect(readLessons(p.root, warn)).toEqual(made);
    tick();
    const one = writeRan(p.root, "001-a", { moment: "review", name: "x", result: "ok" });
    tick();
    const two = writeRan(p.root, "001-a", { moment: "plan", name: "y", result: "ok" });
    writeRan(p.root, "002-b", { moment: "plan", name: "z", result: "ok" });
    expect(readRan(p.root, "001-a", warn)).toEqual([one, two]);
    expect(readRan(p.root, "003-c", warn)).toEqual([]);
    // SCN-LEARN-003-4 a dropped 001-a leaves its records, and a new 001-b takes the number
    expect(readRan(p.root, "001-b", warn)).toEqual([]);
    expect(lines).toEqual([]);
  });

  test("an empty text writes no file", () => {
    expect(() => writeLesson(p.root, { kind: "note", change: null, text: " \n " })).toThrow("the text must not be empty");
    expect(() => writeRan(p.root, "001-a", { moment: "plan", name: "x", result: "" })).toThrow("the result must not be empty");
    expect(existsSync(p.path(".ctx"))).toBe(false);
  });

  test("a damaged file gives one line, and the others still count", () => {
    const good = lesson({ kind: "note", change: "001-a", text: "good" });
    p.write(".ctx/lessons/aaaaaa.json", "{");
    p.write(".ctx/lessons/bbbbbb.json", '{"at":"2026-01-01T00:00:00.000Z","change":null,"kind":"other","text":"x"}');
    p.write(".ctx/lessons/cccccc.json", "[]");
    p.write(".ctx/lessons/README.md", "no record");
    p.write(".ctx/evidence/001/1.1.json", "{");
    p.write(".ctx/evidence/002/1.1.json", "{");
    p.write(".ctx/local/reopen/001/1.2.json", "{}");
    expect(experiences(p.root, "001-a", warn).now.map((x) => x.key)).toEqual([good.key]);
    expect(lines.sort()).toEqual([
      ".ctx/evidence/001/1.1.json does not hold evidence",
      ".ctx/evidence/002/1.1.json does not hold evidence",
      ".ctx/lessons/aaaaaa.json does not hold a lesson",
      ".ctx/lessons/bbbbbb.json does not hold a lesson",
      ".ctx/lessons/cccccc.json does not hold a lesson",
      ".ctx/local/reopen/001/1.2.json does not hold the record of a reopen",
    ]);
    lines = [];
    p.write(".ctx/ran/001/plan-aaaaaa.json", '{"at":"x"}');
    expect(readRan(p.root, "001-a", warn)).toEqual([]);
    expect(lines).toEqual([".ctx/ran/001/plan-aaaaaa.json does not hold the record of a skill"]);
    expect(readdirSync(p.path(".ctx/lessons"))).toHaveLength(5);
  });
});
