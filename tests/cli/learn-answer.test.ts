// Covers: REQ-LEARN-007, SCN-LEARN-007-1, SCN-LEARN-007-2, SCN-LEARN-007-3
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { rmSync } from "node:fs";
import { openProposals } from "../../src/learn/proposals.ts";
import { type Lesson, readLessons, type Stored, writeLesson } from "../../src/learn/records.ts";
import { git } from "../git/repo.ts";
import { planFiles, Project, type Run } from "../helpers.ts";

let p: Project;
let clock = 0;
const C = "001-x";
const LINE = "- [ ] 1.1 Work on `src/a.ts`. [REQ-AAA-001] Verify: `test -f tests/a.cases.ts`\n";
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  clock = 0;
  p = new Project();
  rmSync(p.path(".ctx/evidence/001/1.1.json"));
  p.write(`openspec/changes/${C}/tasks.md`, `# Tasks\n\n## 1. Alpha\n\n${LINE}`);
});
afterEach(() => {
  delete process.env.SPECCTX_NOW;
  p?.cleanup();
});

const run = (...args: string[]): Promise<Run> => {
  tick();
  return p.run(...args);
};
async function ok(...args: string[]): Promise<Run> {
  const r = await run(...args);
  expect(r.code, r.out + r.err).toBe(0);
  return r;
}
const next = async (...args: string[]): Promise<Record<string, unknown>> => JSON.parse((await ok("next", "--json", ...args)).out);
const lessons = (): Stored<Lesson>[] => readLessons(p.root, (l) => expect(l).toBe(""));
/** a second change with one open task. Its delta has a Purpose, so next can reach the gate. */
const second = (): void => {
  planFiles(p, "002-y");
  p.write("openspec/changes/002-y/specs/notes/spec.md", "# notes\n\n## Purpose\n\nNotes of the user.\n");
  p.write("openspec/changes/002-y/tasks.md", `# Tasks\n\n## 1. Beta\n\n${LINE}`);
};
const slip = async (task = "001/1.1"): Promise<void> => {
  await ok("task", "done", task);
  await ok("task", "reopen", task, "wrong path");
  await ok("task", "done", task);
};

describe("the answers of the learn step", () => {
  test("SCN-LEARN-007-1 none closes the step, and the file lists the notes that the step showed", async () => {
    await slip();
    await ok("learn", "note", "short lines");
    const note = lessons()[0]!;
    expect((await next()).action).toBe("learn");
    const r = await ok("learn", "none", "no fault", "came back");
    expect(r.out).toBe(`learned: none, for ${C}\n`);
    expect(lessons()[1]).toMatchObject({ kind: "none", change: C, text: "no fault came back", notes: [note.key] });
    expect((await next()).state).toBe("gate_due");
    // the note belongs to 001 now, so no other change asks for it
    second();
    await ok("task", "done", "002/1.1");
    expect((await next("--change", "002")).state).toBe("gate_due");
  });

  test("propose prints the key of the proposal and closes the step", async () => {
    await slip();
    const r = await ok("learn", "propose", "check the path before the write", "--change", "001");
    const l = lessons()[0]!;
    expect(l).toMatchObject({ kind: "propose", change: C, text: "check the path before the write", notes: [] });
    expect(r.out).toBe(`learned: propose ${l.key}, for ${C}\n`);
    expect((await next()).state).toBe("gate_due");
    expect(openProposals(p.root, () => {}).map((x) => x.key)).toEqual([l.key]);
  });

  test("--json prints the change, the kind, the key, and the path", async () => {
    await slip();
    const j = JSON.parse((await ok("learn", "none", "one slip", "--json")).out);
    expect(j).toEqual({ change: C, key: lessons()[0]!.key, kind: "none", path: lessons()[0]!.path });
  });

  test("SCN-LEARN-007-2 it exits 1 and writes nothing when next does not ask", async () => {
    for (const [args, action] of [[["learn", "propose", "x"], "ask"], [["learn", "none", "x", "--change", C], "ask"]] as [string[], string][]) {
      const r = await run(...args);
      expect(r.code).toBe(1);
      expect(r.out).toBe("");
      expect(r.err).toContain(`next does not ask for the learn step. It returns ${action}. No file changed. Run specctx next`);
    }
    await ok("task", "start", "001/1.1");
    expect((await run("learn", "propose", "x")).err).toContain("It returns work.");
    await slip();
    await ok("learn", "none", "one slip");
    expect((await run("learn", "none", "again")).err).toContain("It returns gate.");
    expect(lessons()).toHaveLength(1);
    rmSync(p.path(`openspec/changes/${C}`), { recursive: true });
    expect((await run("learn", "none", "x")).err).toContain("It returns plan.");
  });

  test("an empty text or an unknown change exits 2", async () => {
    await slip();
    for (const args of [["none"], ["none", " "], ["propose"], ["propose", ""]]) {
      const r = await run("learn", ...args);
      expect(r.code, args.join(" ")).toBe(2);
      expect(r.err).toContain("the text must not be empty");
    }
    expect((await run("learn", "none", "x", "--change", "009")).code).toBe(2);
    expect(lessons()).toEqual([]);
  });

  test("SCN-LEARN-007-3 two branches propose for their own change and merge with no conflict", async () => {
    second();
    p.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n.ctx/handoff.md\n");
    git(p.root, "init", "-q", "-b", "main");
    git(p.root, "config", "core.hooksPath", "/dev/null");
    const commit = (): void => {
      git(p.root, "add", "-A");
      git(p.root, "commit", "-q", "-m", "c");
    };
    commit();
    for (const [branch, key, c] of [["one", "001", C], ["two", "002", "002-y"]] as const) {
      git(p.root, "checkout", "-q", "-b", branch, "main");
      await slip(`${key}/1.1`);
      await ok("learn", "propose", "one fix", "--change", c);
      commit();
    }
    git(p.root, "merge", "-q", "--no-edit", "one");
    expect(openProposals(p.root, (l) => expect(l).toBe("")).map((x) => x.change).sort()).toEqual([C, "002-y"]);
  });

  test("the subcommands are in the error of an unknown one", async () => {
    expect((await run("learn", "maybe")).err).toContain("Use none, test, propose, note, drop");
    // a drop is no answer, so it does not close the step
    await slip();
    const l = writeLesson(p.root, { kind: "propose", change: "000-old", text: "x", notes: [] });
    await ok("learn", "drop", l.key, "no");
    expect((await next()).action).toBe("learn");
  });
});
