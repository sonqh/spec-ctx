// Covers: REQ-LEARN-004, SCN-LEARN-004-1, SCN-LEARN-004-2, REQ-LEARN-005, SCN-LEARN-005-1, SCN-LEARN-005-2, SCN-LEARN-005-3, REQ-LEARN-010, SCN-LEARN-010-3
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import { addQuestion, fullName, resolveQuestion } from "../../src/handoff/questions.ts";
import { type Lesson, readLessons, type Stored, writeLesson } from "../../src/learn/records.ts";
import { planFiles, Project, type Run } from "../helpers.ts";

let p: Project;
let clock = 0;
const C = "001-x";
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  clock = 0;
  tick();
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
const next = async (): Promise<unknown> => JSON.parse((await ok("next", "--json")).out);
const lessons = (): Stored<Lesson>[] => readLessons(p.root, (l) => expect(l).toBe(""));
const evidence = (task: string, ...reasons: string[]): void =>
  p.write(`.ctx/evidence/${task}.json`, JSON.stringify({ task, at: tick(), reopens: reasons.map((reason) => ({ at: tick(), reason })) }));

describe("learn note", () => {
  test("SCN-LEARN-004-1 it writes one file with a current task and with no active change, and next stays", async () => {
    await ok("task", "start", "001/1.1");
    const before = await next();
    const r = await ok("learn", "note", "the owner wants\nshort lines");
    const [a] = lessons();
    expect(r.out).toBe(`noted ${a!.key}\n`);
    expect(a!.path).toMatch(/^\.ctx\/lessons\/[0-9a-f]{6}\.json$/);
    expect(JSON.parse(p.read(a!.path))).toEqual({ at: a!.at, change: C, kind: "note", text: "the owner wants short lines" });
    expect(await next()).toEqual(before);

    renameSync(p.path(`openspec/changes/${C}`), p.path("saved"));
    rmSync(p.path(".ctx/current.json"));
    const none = await next();
    // words with no quotes are one text, as in task reopen
    const j = await ok("learn", "note", "wrong", "path", "--json");
    const b = lessons()[1]!;
    expect(JSON.parse(j.out)).toEqual({ key: b.key, path: b.path });
    expect(b).toMatchObject({ change: null, text: "wrong path" });
    expect(await next()).toEqual(none);
    expect(readdirSync(p.path(".ctx/lessons"))).toHaveLength(2);
  });

  test("with two active changes the note names the change of the current task", async () => {
    planFiles(p, "002-y");
    p.write("openspec/changes/002-y/tasks.md", "# Tasks\n\n## 1. Beta\n\n- [ ] 1.1 Work. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n");
    await ok("task", "start", "002/1.1", "--here");
    await ok("learn", "note", "x");
    expect(lessons()[0]!.change).toBe("002-y");
  });

  test("SCN-LEARN-004-2 a note after the approval keeps the archive approved", async () => {
    await ok("task", "done", "001/1.1");
    p.write(".ctx/gate-log.jsonl", JSON.stringify({ at: tick(), ok: true, steps: [], strict: true }) + "\n");
    tick();
    const q = addQuestion(p.root, C, `archive ${C}?`, "archive");
    tick();
    resolveQuestion(p.root, fullName(q), "yes", "approved");
    expect(await next()).toMatchObject({ action: "archive", human: false });
    await ok("learn", "note", "the owner wants short lines");
    expect(await next()).toMatchObject({ action: "archive", human: false });
  });

  test("an empty text exits 2 and writes nothing", async () => {
    for (const args of [[], [""], [" \n "]]) {
      const r = await p.run("learn", "note", ...args);
      expect(r.code).toBe(2);
      expect(r.err).toContain("the text must not be empty");
    }
    expect(existsSync(p.path(".ctx/lessons"))).toBe(false);
  });
});

describe("learn", () => {
  const ANSWERS = [
    `  specctx learn none "<why>" --change ${C}`,
    `  specctx learn test <file> "<fault>" --run "<command>" --change ${C}`,
    `  specctx learn propose "<fix>" --change ${C}`,
  ];

  test("SCN-LEARN-005-1 it prints the four kinds now, the 40 newest before, and the three answers last", async () => {
    for (let i = 1; i <= 50; i++) evidence(`000/1.${i}`, `old fault ${i}`);
    evidence("001/1.1", "wrong path");
    tick();
    addQuestion(p.root, "001/1.2", "task 001/1.2 failed Verify 3 times. Last: x. What should change?", "cap");
    tick();
    const q = addQuestion(p.root, C, "plan?", "plan");
    tick();
    resolveQuestion(p.root, fullName(q), "split lane 2", "rejected");
    await ok("learn", "note", "short lines");
    const key = lessons()[0]!.key;
    const before = p.snapshot();
    const lines = (await ok("learn", "--change", "001")).out.trimEnd().split("\n");
    expect(lines.slice(0, 7)).toEqual([
      `now, in ${C}:`,
      `  2026-06-01  note      ${C}  short lines (${key})`,
      `  2026-06-01  rejected  ${C}  plan rejected: split lane 2`,
      "  2026-06-01  cap       001/1.2  task 001/1.2 failed Verify 3 times. Last: x. What should change?",
      "  2026-06-01  reopen    001/1.1  wrong path",
      "before:",
      "  2026-06-01  reopen    000/1.50  old fault 50",
    ]);
    expect(lines.filter((l) => l.includes("old fault"))).toHaveLength(40);
    expect(lines.slice(-4)).toEqual(["Look for a fault that came back, or that the user corrected. Then give one answer:", ...ANSWERS]);
    const j = JSON.parse((await ok("learn", "--json")).out);
    expect(Object.keys(j)).toEqual(["before", "now"]);
    expect([j.now.length, j.before.length]).toEqual([4, 40]);
    expect(j.now[3]).toEqual({ at: expect.any(String), kind: "reopen", ref: "001/1.1", text: "wrong path" });
    // it reads only
    before.delete(".ctx/index.json");
    const after = p.snapshot();
    after.delete(".ctx/index.json");
    expect(after).toEqual(before);
  });

  test("SCN-LEARN-005-2 stale evidence gives an empty list", async () => {
    evidence("001/1.1", "stale-evidence 001/1.1", "stale evidence: README.md");
    const r = await ok("learn");
    expect(r.out.split("\n").slice(0, 4)).toEqual([`now, in ${C}:`, "  none", "before:", "  none"]);
  });

  test("SCN-LEARN-005-3 a note after the answer of one change shows in the next change", async () => {
    tick();
    writeLesson(p.root, { kind: "none", change: "000-old", text: "one slip", notes: [] });
    tick();
    writeLesson(p.root, { kind: "note", change: "000-old", text: "late" });
    expect((await ok("learn", "--change", C)).out).toContain("note      000-old  late (");
  });

  test("with no active change it prints the notes that wait, and the answers name no change", async () => {
    rmSync(p.path(`openspec/changes/${C}`), { recursive: true });
    await ok("learn", "note", "wait");
    const lines = (await ok("learn")).out.trimEnd().split("\n");
    expect(lines[0]).toBe("now, with no active change:");
    expect(lines[1]).toContain("note      none  wait");
    expect(lines.at(-1)).toBe('  specctx learn propose "<fix>"');
  });

  test("a damaged file gives one stderr line, and the run prefix is in the answers", async () => {
    p.write("spec-ctx.toml", '[cli]\nrun = "npx spec-ctx"\n');
    p.write(".ctx/lessons/aaaaaa.json", "{");
    const r = await ok("learn");
    expect(r.err).toBe("warning: .ctx/lessons/aaaaaa.json does not hold a lesson\n");
    expect(r.out).toContain(`\n  npx spec-ctx learn none "<why>" --change ${C}\n`);
  });

  test("an unknown change or an unknown subcommand exits 2", async () => {
    const c = await p.run("learn", "--change", "009");
    expect(c.code).toBe(2);
    expect(c.err).toContain("no active change 009");
    const s = await p.run("learn", "nothing");
    expect(s.code).toBe(2);
    expect(s.err).toMatch(/unknown subcommand nothing\. Use none, test, propose, note, drop/);
  });
});

describe("learn drop", () => {
  test("SCN-LEARN-010-3 it writes a file of its own, and the proposal stays", async () => {
    const fix = writeLesson(p.root, { kind: "propose", change: C, text: "check the path", notes: [] });
    const text = p.read(fix.path);
    const r = await ok("learn", "drop", fix.key, "not", "worth it");
    expect(r.out).toBe(`dropped ${fix.key}\n`);
    const drop = lessons().find((l) => l.kind === "drop")!;
    expect(drop).toMatchObject({ kind: "drop", proposal: fix.key, text: "not worth it" });
    expect(p.read(fix.path)).toBe(text);
    // a second drop has nothing to do
    expect((await ok("learn", "drop", fix.key, "again")).out).toBe(`${fix.key} is dropped already\n`);
    expect(lessons()).toHaveLength(2);
  });

  test("an unknown key, the key of a note, or no reason exits 2 and writes nothing", async () => {
    const fix = writeLesson(p.root, { kind: "propose", change: C, text: "check the path", notes: [] });
    const note = writeLesson(p.root, { kind: "note", change: C, text: "x" });
    for (const [args, err] of [
      [["a1b2c3", "why"], "no proposal a1b2c3"],
      [[note.key, "why"], `no proposal ${note.key}`],
      [[fix.key], "the text must not be empty"],
      [[], "learn drop needs the key of a proposal"],
    ] as [string[], string][]) {
      const r = await p.run("learn", "drop", ...args);
      expect(r.code).toBe(2);
      expect(r.err).toContain(err);
    }
    expect(lessons()).toHaveLength(2);
  });
});
