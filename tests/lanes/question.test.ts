// Covers: REQ-LOOP-041, REQ-HND-009, REQ-LOOP-034, REQ-LOOP-035, SCN-LOOP-041-1, SCN-LOOP-041-2, SCN-LOOP-041-3, SCN-LOOP-041-4, SCN-LOOP-041-5, SCN-LOOP-041-6, SCN-LOOP-041-7, SCN-LOOP-041-8, SCN-LOOP-041-9, SCN-LOOP-041-10, SCN-HND-009-1, SCN-HND-009-2
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";
import { git, proof, put, repo, type Repo } from "../git/repo.ts";
import { UsageExit } from "../../src/cli/errors.ts";
import { cloneQuestions } from "../../src/lanes/questions.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const line = (num: string, path: string, box = " "): string => `- [${box}] ${num} Edit \`${path}\` [REQ-SEA-001] Verify: \`test -f README.md\``;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");

interface Made {
  r: Repo;
  p: Project;
  next: (...args: string[]) => Promise<Record<string, unknown>>;
  ok: (...args: string[]) => Promise<string>;
}

function plan(root: string, name: string, tasks: string, verdict: "approved" | "open" = "approved"): void {
  planFiles({ write: (rel, t) => put(root, rel, t) }, name);
  put(root, `openspec/changes/${name}/tasks.md`, tasks);
  const n = Number(name.slice(0, 3)) + 100;
  const end = verdict === "approved" ? { status: "resolved", verdict, answer: "yes", resolved_at: "2026-01-01T00:01:00Z" } : { status: "open" };
  put(root, `.ctx/questions/${n}-abcdef.json`, JSON.stringify({ n, asked_at: "2026-01-01T00:00:00Z", task: name, text: `plan ${name}?`, stage: "plan", ...end }));
}

function make(setup: (root: string) => void): Made {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/handoff.md\n.ctx/local/\n");
  setup(r.top);
  r.commit();
  const ok = async (...args: string[]): Promise<string> => {
    const res = await p.runIn(r.top, ...args);
    expect(res.code, res.out + res.err).toBe(0);
    return res.out;
  };
  return { r, p, ok, next: async (...args) => JSON.parse(await ok("next", "--json", ...args)) as Record<string, unknown> };
}

const TWO = lane(1, null, line("1.1", "src/one.ts"), line("1.2", "src/one.ts")) + lane(2, "none", line("2.1", "src/two.ts"));
const CHAIN = lane(1, null, line("1.1", "src/one.ts")) + lane(2, "1", line("2.1", "src/two.ts"));
const CHAIN_AND_FREE = CHAIN + lane(3, "none", line("3.1", "src/three.ts"));
const ASK = { action: "ask", state: "question_open", human: true };
const lanes = async (m: Made): Promise<Record<string, { state: string; why: string }>> =>
  Object.fromEntries((JSON.parse(await m.ok("lanes", "--json")) as { id: string; state: string; why: string }[]).map((l) => [l.id, l]));
const count = (m: Made): number => (existsSync(join(m.r.top, ".ctx/questions")) ? readdirSync(join(m.r.top, ".ctx/questions")).length : 0);

describe("an open question holds only what waits for it", () => {
  test("SCN-LOOP-041-1 the next free lane goes on, and the answer brings the task back", async () => {
    const m = make((root) => plan(root, "001-a", TWO));
    await m.ok("task", "start", "001/1.1");
    await m.ok("handoff", "ask", "Red or blue?");
    const d = await m.next();
    expect(d).toMatchObject({ action: "start", task: "001/2.1", human: false });
    expect(d.reason).toBe("Question 102 on 001/1.1 is open: Red or blue?");
    expect((await lanes(m))["001/1"]).toMatchObject({ state: "waiting", why: "waits for the answer to question 102" });
    expect(await m.ok("task", "next")).toContain("001/2.1");
    await m.ok("handoff", "resolve", "102", "blue");
    expect(await m.next()).toMatchObject({ action: "work", task: "001/1.1" });
  });

  test("SCN-LOOP-041-1 the held lane comes back after the other task started", async () => {
    const m = make((root) => plan(root, "001-a", TWO));
    await m.ok("task", "start", "001/1.1");
    await m.ok("handoff", "ask", "Red or blue?");
    await m.ok("task", "start", "001/2.1");
    expect(await m.next()).toMatchObject({ action: "work", task: "001/2.1" });
    await m.ok("task", "done", "001/2.1");
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1", reason: "Red or blue?" });
    await m.ok("handoff", "resolve", "102", "blue");
    expect(await m.next()).toMatchObject({ action: "start", task: "001/1.1", reason: null });
  });

  test("SCN-LOOP-041-2 with a lane that waits for this one, the question comes", async () => {
    const m = make((root) => plan(root, "001-a", CHAIN));
    await m.ok("task", "start", "001/1.1");
    await m.ok("handoff", "ask", "Red or blue?");
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1", reason: "Red or blue?", command: 'specctx handoff resolve 102 "<answer>"' });
    const res = await m.p.runIn(m.r.top, "task", "next");
    expect(res.code).toBe(1);
    expect(res.out).toBe("no free lane in 001-a. Lane 001/1 waits for the answer to question 102. Lane 001/2 waits for 001/1.\n");
  });

  test("SCN-LOOP-041-3 a new, changed, or deleted file and a skill copy keep the task", async () => {
    const edits: ((root: string) => void)[] = [
      (root) => put(root, "src/one.ts", "x\n"),
      (root) => put(root, "README.md", "x\n"),
      (root) => rmSync(join(root, "README.md")),
      (root) => put(root, ".claude/skills/k/SKILL.md", "new\n"),
    ];
    for (const edit of edits) {
      const m = make((root) => {
        put(root, "README.md", "readme\n");
        put(root, "old.txt", "old\n");
        put(root, ".claude/skills/k/SKILL.md", "k\n");
        plan(root, "001-a", TWO);
        plan(root, "002-b", TWO);
      });
      // a deletion from before the start belongs to no task
      rmSync(join(m.r.top, "old.txt"));
      await m.ok("task", "start", "001/1.1");
      await m.ok("handoff", "ask", "Red or blue?");
      expect((await m.next()).task).toBe("001/2.1");
      edit(m.r.top);
      expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1" });
      expect(await m.ok("task", "next")).toContain("001/1.1");
    }
  });

  test("SCN-LOOP-041-3 a question on the change keeps a task with changed files too", async () => {
    const m = make((root) => {
      plan(root, "001-a", TWO);
      plan(root, "002-b", TWO);
    });
    await m.ok("task", "start", "001/1.1");
    await m.ok("handoff", "ask", "--change", "001", "Which store?");
    // the current task still holds src/one.ts, so the other lane of 002 comes
    expect(await m.next()).toMatchObject({ action: "start", change: "002-b", task: "002/2.1" });
    put(m.r.top, "src/one.ts", "x\n");
    expect(await m.next()).toMatchObject({ ...ASK, change: "001-a", task: null });
  });

  test("SCN-LOOP-041-4 the next approved change goes on while a plan waits", async () => {
    const m = make((root) => {
      plan(root, "001-a", TWO, "open");
      plan(root, "002-b", TWO);
    });
    const d = await m.next();
    expect(d).toMatchObject({ action: "start", change: "002-b", task: "002/1.1" });
    expect(d.reason).toBe("Question 101 on 001-a is open: plan 001-a?");
    expect(await m.next("--change", "001")).toMatchObject({ ...ASK, change: "001-a", reason: "plan 001-a?" });
    // no work is left, so the question comes
    for (const t of ["1.1", "1.2", "2.1"]) await m.ok("handoff", "ask", "--task", `002/${t}`, `${t}?`);
    expect(await m.next()).toMatchObject({ ...ASK, change: "001-a" });
  });

  test("SCN-LOOP-041-4 an open plan question of a later change comes after the busy lanes", async () => {
    const m = make((root) => {
      plan(root, "001-a", CHAIN);
      plan(root, "002-b", TWO, "open");
    });
    const w = join(m.r.tmp, "w");
    git(m.r.top, "worktree", "add", "-q", "-b", "w", w);
    put(w, ".ctx/current.json", JSON.stringify({ task: "001/1.1" }));
    expect(await m.next()).toMatchObject({ ...ASK, change: "002-b" });
  });

  test("SCN-LOOP-041-5 an archive question stops plain next", async () => {
    const m = make((root) => {
      plan(root, "001-a", lane(1, null, line("1.1", "src/one.ts", "x")));
      put(root, ".ctx/evidence/001/1.1.json", proof("001/1.1"));
      put(root, ".ctx/questions/7-aaaaaa.json", JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task: "001-a", text: "archive 001-a?", stage: "archive", status: "open" }));
      plan(root, "002-b", TWO);
    });
    expect(await m.next()).toMatchObject({ ...ASK, change: "001-a", reason: "archive 001-a?" });
  });

  test("SCN-LOOP-041-6 a question on a closed task holds the lanes after it, and comes before the archive steps", async () => {
    const m = make((root) => {
      plan(root, "001-a", CHAIN_AND_FREE.replace("- [ ] 1.1", "- [x] 1.1"));
      put(root, "README.md", "x\n");
      put(root, ".ctx/evidence/001/1.1.json", proof("001/1.1"));
      put(root, ".ctx/questions/7-aaaaaa.json", JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task: "001/1.1", text: "Is one enough?", status: "open" }));
    });
    expect(await m.next()).toMatchObject({ action: "start", task: "001/3.1" });
    expect((await lanes(m))["001/2"]).toMatchObject({ state: "waiting", why: "waits for the answer to question 7" });
    await m.ok("task", "start", "001/3.1");
    await m.ok("task", "done", "001/3.1");
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1" });
    await m.ok("handoff", "resolve", "7", "yes");
    expect(await m.next()).toMatchObject({ action: "start", task: "001/2.1" });
  });

  test("SCN-LOOP-041-6 with every task closed, the question comes before the gate", async () => {
    const m = make((root) => {
      plan(root, "001-a", lane(1, null, line("1.1", "src/one.ts", "x")));
      put(root, ".ctx/evidence/001/1.1.json", proof("001/1.1"));
      put(root, "spec-ctx.toml", '[loop]\narchive = "auto"\n[skills]\nreview = ["architect"]\n');
      put(root, ".ctx/questions/7-aaaaaa.json", JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task: "001/1.1", text: "Is one enough?", status: "open" }));
    });
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1" });
    await m.ok("handoff", "resolve", "7", "yes");
    expect((await m.next()).state).not.toBe("question_open");
  });

  test("SCN-LOOP-041-7 a ticked task with no evidence and a question gets no repair", async () => {
    const m = make((root) => {
      plan(root, "001-a", TWO.replace("- [ ] 1.1", "- [x] 1.1"));
      put(root, ".ctx/questions/7-aaaaaa.json", JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task: "001/1.1", text: "task 001/1.1 failed Verify 3 times.", stage: "cap", status: "open" }));
    });
    expect(await m.next()).toMatchObject({ action: "start", task: "001/2.1" });
    await m.ok("handoff", "resolve", "7", "try again");
    expect(await m.next()).toMatchObject({ action: "repair", state: "done_without_evidence", task: "001/1.1" });
  });

  test("SCN-LOOP-041-7 a weak Verify that a human must judge gets no citation step", async () => {
    const m = make((root) => {
      plan(root, "001-a", TWO.replace("- [ ] 1.1", "- [x] 1.1").replace("test -f README.md", "true"));
      put(root, ".ctx/evidence/001/1.1.json", proof("001/1.1"));
      put(root, ".ctx/questions/7-aaaaaa.json", JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task: "001/1.1", text: "The Verify of 001/1.1 changed.", stage: "drift", status: "open" }));
    });
    expect(await m.next()).toMatchObject({ action: "start", task: "001/2.1" });
    await m.ok("task", "start", "001/2.1");
    await m.ok("task", "done", "001/2.1");
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1", command: 'specctx handoff resolve 7 <--approve|--reject> "<answer>"' });
  });

  test("SCN-LOOP-041-8 a question on a later task leaves the tasks before it free", async () => {
    const m = make((root) => {
      put(root, "README.md", "x\n");
      plan(root, "001-a", lane(1, null, line("1.1", "src/one.ts"), line("1.2", "src/one.ts")));
    });
    await m.ok("handoff", "ask", "--task", "001/1.2", "Red or blue?");
    expect(await m.next()).toMatchObject({ action: "start", task: "001/1.1", reason: "Question 102 on 001/1.2 is open: Red or blue?" });
    await m.ok("task", "start", "001/1.1");
    expect(await m.next()).toMatchObject({ action: "work", task: "001/1.1" });
    expect((await lanes(m))["001/1"]).toMatchObject({ state: "running" });
    await m.ok("task", "done", "001/1.1");
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.2" });
  });

  test("SCN-LOOP-041-9 a question that another worktree asked holds the lane here", async () => {
    const m = make((root) => plan(root, "001-a", TWO + lane(3, "none", line("3.1", "src/three.ts"))));
    const w = join(m.r.tmp, "w");
    git(m.r.top, "worktree", "add", "-q", "-b", "w", w);
    const there = async (...args: string[]): Promise<void> => {
      const res = await m.p.runIn(w, ...args);
      expect(res.code, res.err).toBe(0);
    };
    await there("handoff", "ask", "--task", "001/1.1", "Red or blue?");
    await there("task", "start", "001/2.1");
    expect(await m.next()).toMatchObject({ action: "start", task: "001/3.1" });
    const l = (await lanes(m))["001/1"]!;
    expect(l.state).toBe("waiting");
    expect(l.why).toMatch(/^waits for the answer to question 102 in worktree /);
    // the same question with its answer here
    const [file] = readdirSync(join(w, ".ctx/questions")).filter((f) => f.startsWith("102-"));
    const q = JSON.parse(readFileSync(join(w, ".ctx/questions", file!), "utf8")) as object;
    put(m.r.top, `.ctx/questions/${file}`, JSON.stringify({ ...q, status: "resolved", answer: "blue", resolved_at: "2027-01-01T00:00:00Z" }));
    expect(await m.next()).toMatchObject({ action: "start", task: "001/1.1" });
    // a damaged file there gives a warning, and next goes on
    put(w, ".ctx/questions/9-bbbbbb.json", "{");
    expect((await m.next()).reason).toContain("cannot read the questions of worktree");
  });
});

describe("a question of another worktree", () => {
  const closed = (): Made => make((root) => {
    plan(root, "001-a", lane(1, null, line("1.1", "src/one.ts", "x")));
    put(root, ".ctx/evidence/001/1.1.json", proof("001/1.1"));
    put(root, "spec-ctx.toml", '[loop]\narchive = "auto"\n');
  });
  const tree = (m: Made, name: string): string => {
    const w = join(m.r.tmp, name);
    git(m.r.top, "worktree", "add", "-q", "-b", name, w);
    return w;
  };
  const q = (task: string, over: object = {}): string => JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task, text: "Is it wrong?", status: "open", ...over });

  test("SCN-LOOP-041-10 it comes before the gate and the archive", async () => {
    for (const task of ["001-a", "001/1.1"]) {
      const m = closed();
      const w = tree(m, "w");
      expect((await m.next()).action).toBe("gate");
      put(w, ".ctx/questions/7-aaaaaa.json", q(task));
      const d = await m.next();
      expect(d).toMatchObject({ action: "stop", state: "lanes_busy", change: "001-a" });
      expect(d.reason).toBe(`Question 7 is open in worktree ${w}: Is it wrong? Answer it there and merge that work here. When nobody works there any more, git worktree remove ends this stop.`);
      // the answer ends it, also in a third worktree that merged the question
      put(tree(m, "w3"), ".ctx/questions/7-aaaaaa.json", q(task, { status: "resolved", answer: "no", resolved_at: "2026-02-02T00:00:00Z" }));
      expect((await m.next()).action).toBe("gate");
    }
  });

  test("SCN-LOOP-041-9 a question there on the change holds each lane here", async () => {
    const m = make((root) => plan(root, "001-a", TWO));
    put(tree(m, "w"), ".ctx/questions/7-aaaaaa.json", q("001-a"));
    expect(await m.next()).toMatchObject({ action: "stop", state: "lanes_busy" });
    expect((await lanes(m))["001/2"]!.why).toMatch(/^waits for the answer to question 7 in worktree /);
  });

  test("SCN-LOOP-041-3 an edited task is not left for another change, and an untouched one is", async () => {
    const m = make((root) => {
      plan(root, "001-a", CHAIN);
      plan(root, "002-b", TWO.replaceAll("src/", "src/b/"));
    });
    const w = tree(m, "w");
    put(w, ".ctx/questions/7-aaaaaa.json", q("001/1.1"));
    await m.ok("task", "start", "001/1.1");
    const d = await m.next();
    expect(d).toMatchObject({ action: "start", change: "002-b", task: "002/1.1" });
    expect(d.reason).toBe(`Question 7 on 001/1.1 is open in worktree ${w}: Is it wrong?`);
    put(m.r.top, "src/one.ts", "x\n");
    expect(await m.next()).toMatchObject({ action: "stop", state: "lanes_busy", change: "001-a", human: false });
  });

  test("with no free lane, the reason holds each lane and the question", async () => {
    const m = make((root) => plan(root, "001-a", CHAIN));
    const w = tree(m, "w");
    put(w, ".ctx/questions/7-aaaaaa.json", q("001/1.1"));
    const d = await m.next();
    expect(d).toMatchObject({ action: "stop", state: "lanes_busy" });
    expect(d.reason).toBe(`no free lane in 001-a. Lane 001/1 waits for the answer to question 7 in worktree ${w}. Lane 001/2 waits for 001/1. Question 7 is open in worktree ${w}: Is it wrong? Answer it there and merge that work here. When nobody works there any more, git worktree remove ends this stop.`);
    const res = await m.p.runIn(m.r.top, "task", "next");
    expect(res).toMatchObject({ code: 1, out: `${String(d.reason)}\n`, err: "" });
  });

  test("one approval of a plan or an archive starts one agent", async () => {
    const yes = { status: "resolved", verdict: "approved", answer: "yes", resolved_at: "2026-02-02T00:00:00Z" };
    const planned = make((root) => plan(root, "001-a", TWO, "open"));
    const file = ".ctx/questions/101-abcdef.json";
    put(tree(planned, "w"), file, JSON.stringify({ ...JSON.parse(readFileSync(join(planned.r.top, file), "utf8")) as object, ...yes }));
    expect(await planned.next()).toMatchObject({ ...ASK, change: "001-a", reason: "plan 001-a?" });

    const m = closed();
    const w = tree(m, "w");
    // the archive question of another worktree is about the work there
    put(w, ".ctx/questions/7-aaaaaa.json", q("001-a", { stage: "archive" }));
    expect((await m.next()).action).toBe("gate");
    put(m.r.top, ".ctx/questions/7-aaaaaa.json", q("001-a", { stage: "archive" }));
    put(w, ".ctx/questions/7-aaaaaa.json", q("001-a", { stage: "archive", ...yes }));
    expect(await m.next()).toMatchObject({ ...ASK, change: "001-a", reason: "Is it wrong?" });
  });

  test("each decision names the worktree whose questions it cannot read", async () => {
    const m = make((root) => plan(root, "001-a", TWO));
    const w = tree(m, "w");
    await m.ok("task", "start", "001/1.1");
    put(w, ".ctx/questions/9-bbbbbb.json", "{");
    const line = `specctx: cannot read the questions of worktree ${w}: .ctx/questions/9-bbbbbb.json is not valid JSON.`;
    expect(await m.next()).toMatchObject({ action: "work", task: "001/1.1", reason: line });
    await m.ok("handoff", "ask", "--change", "001", "Which store?");
    expect(await m.next()).toMatchObject({ ...ASK, reason: `Which store? ${line}` });
    // the lanes of two changes give the line once
    expect((await m.p.runIn(m.r.top, "task", "next")).err).toBe(`${line}\n`);
  });

  describe("a command that asks takes the answer of another worktree, as next does", () => {
    const json = async (m: Made, ...args: string[]): Promise<Record<string, unknown>> => JSON.parse((await m.p.runIn(m.r.top, ...args, "--json")).out) as Record<string, unknown>;
    /** worktree w has question 102 from a merge, and a human answers it there */
    const answerIn = async (m: Made, w: string, ...args: string[]): Promise<{ file: string; open: string }> => {
      const file = join(".ctx/questions", readdirSync(join(m.r.top, ".ctx/questions")).find((f) => f.startsWith("102-"))!);
      const open = readFileSync(join(m.r.top, file), "utf8");
      put(w, file, open);
      const res = await m.p.runIn(w, "handoff", "resolve", "102", ...args);
      expect(res.code, res.out + res.err).toBe(0);
      return { file, open };
    };
    const ONE = lane(1, null, line("1.1", "src/one.ts").replace("README.md", "src/one.ts"));

    test("task done at the cap", async () => {
      const m = make((root) => plan(root, "001-a", ONE));
      const w = tree(m, "w");
      await m.ok("task", "start", "001/1.1");
      // nobody can answer the question of w here, so task done does not name it
      put(w, ".ctx/questions/7-aaaaaa.json", q("001/1.1", { stage: "cap" }));
      for (const attempt of [1, 2, 3]) expect(await json(m, "task", "done", "001/1.1")).toMatchObject({ attempt, question: attempt === 3 ? 102 : null });
      rmSync(join(w, ".ctx/questions/7-aaaaaa.json"));
      const { file, open } = await answerIn(m, w, "Write the file.");
      expect(await m.next()).toMatchObject({ action: "work", attempt: 0, reason: `Question 102 on 001/1.1 has an answer in worktree ${w}: Write the file.` });
      expect(await json(m, "task", "done", "001/1.1")).toMatchObject({ attempt: 1, question: null });
      put(m.r.top, "src/one.ts", "x\n");
      await m.ok("task", "done", "001/1.1");
      // a second answer here would give a conflict in the merge
      expect(readFileSync(join(m.r.top, file), "utf8")).toBe(open);
    });

    test("task reverify at the cap, and after a second drift", async () => {
      const m = make((root) => plan(root, "001-a", ONE));
      const w = tree(m, "w");
      await m.ok("task", "start", "001/1.1");
      put(m.r.top, "src/one.ts", "x\n");
      await m.ok("task", "done", "001/1.1");
      rmSync(join(m.r.top, "src/one.ts"));
      for (const attempt of [1, 2, 3]) expect(await json(m, "task", "reverify", "001")).toMatchObject({ attempt, question: attempt === 3 ? 102 : null });
      const { file } = await answerIn(m, w, "Write it again.");
      expect(await json(m, "task", "reverify", "001")).toMatchObject({ attempt: 1, question: null });

      for (const dir of [m.r.top, w]) rmSync(join(dir, file));
      // with no Purpose, `next` asks for one before it looks at the drift
      const notes = "openspec/changes/001-a/specs/notes/spec.md";
      put(m.r.top, notes, `## Purpose\nNotes.\n\n${readFileSync(join(m.r.top, notes), "utf8")}`);
      const tasks = "openspec/changes/001-a/tasks.md";
      const verify = (command: string): void => put(m.r.top, tasks, readFileSync(join(m.r.top, tasks), "utf8").replace(/Verify: `.*`/, `Verify: \`${command}\``));
      verify("test -d src");
      expect(await json(m, "task", "reverify", "001")).toMatchObject({ question: 102 });
      await answerIn(m, w, "--approve", "yes");
      expect(await m.next()).toMatchObject({ action: "repair", state: "verify_drift", command: expect.stringContaining("task reopen 001/1.1") as string });
      // the approval is for the first new command only
      verify("test -d .");
      expect(await m.next()).toMatchObject({ action: "repair", state: "verify_drift", command: expect.stringContaining("task reverify") as string });
      expect(await json(m, "task", "reverify", "001")).toMatchObject({ question: 103 });
      expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1" });
    });
  });

  test("a branch with no worktree holds nothing before the merge", async () => {
    const m = make((root) => plan(root, "001-a", CHAIN));
    m.r.branch("b", { ".ctx/questions/7-aaaaaa.json": q("001/1.1") });
    expect(await m.next()).toMatchObject({ action: "start", task: "001/1.1", reason: null });
    git(m.r.top, "merge", "-q", "b");
    expect(await m.next()).toMatchObject({ ...ASK, task: "001/1.1" });
  });

  test("two other worktrees: one entry for one question, and the newest answer counts", () => {
    const m = make(() => {});
    const dirs = ["here", "x", "y"].map((n) => join(m.r.tmp, "q", n));
    const [here, x, y] = dirs as [string, string, string];
    const trees = [{ label: "worktree x", dir: x }, { label: "worktree y", dir: y }];
    const list = (): string[] => cloneQuestions(here, (l) => expect(l).toBe(""), trees).map((c) => `${c.name} ${c.status} ${c.answer ?? "-"} ${c.place ?? "here"}`);
    for (const dir of [x, y]) put(dir, ".ctx/questions/7-aaaaaa.json", q("001/1.1"));
    expect(list()).toEqual(["7 open - worktree x"]);
    // the name is the one that `handoff resolve` takes there
    put(x, ".ctx/questions/7-bbbbbb.json", q("001/2.1"));
    expect(list()).toEqual(["7-aaaaaa open - worktree x", "7-bbbbbb open - worktree x"]);
    rmSync(join(x, ".ctx/questions/7-bbbbbb.json"));
    put(here, ".ctx/questions/7-aaaaaa.json", q("001/1.1"));
    put(x, ".ctx/questions/7-aaaaaa.json", q("001/1.1", { status: "resolved", answer: "new", resolved_at: "2026-02-03T00:00:00Z" }));
    put(y, ".ctx/questions/7-aaaaaa.json", q("001/1.1", { status: "resolved", answer: "old", resolved_at: "2026-02-02T00:00:00Z" }));
    expect(list()).toEqual(["7 resolved new worktree x"]);
    // after the merge the answer is here
    put(here, ".ctx/questions/7-aaaaaa.json", q("001/1.1", { status: "resolved", answer: "new", resolved_at: "2026-02-03T00:00:00Z" }));
    expect(list()).toEqual(["7 resolved new here"]);
    // REQ-HND-006 a damaged file here stops the command
    put(here, ".ctx/questions/8-cccccc.json", "{");
    expect(list).toThrow(UsageExit);
  });

  test("two open questions with one number print their full names", async () => {
    const m = make((root) => plan(root, "001-a", TWO + lane(3, "none", line("3.1", "src/three.ts"))));
    put(m.r.top, ".ctx/questions/7-aaaaaa.json", q("001/1.1"));
    put(m.r.top, ".ctx/questions/7-bbbbbb.json", q("001/2.1"));
    const d = await m.next();
    expect(d.task).toBe("001/3.1");
    expect(d.reason).toBe("Question 7-aaaaaa on 001/1.1 is open: Is it wrong? Question 7-bbbbbb on 001/2.1 is open: Is it wrong?");
  });

  test("a plan that waits for its own question gets a mention", async () => {
    const m = make((root) => {
      plan(root, "001-a", TWO, "open");
      plan(root, "002-b", TWO);
      rmSync(join(root, ".ctx/questions/102-abcdef.json"));
    });
    expect(await m.next()).toMatchObject({ ...ASK, change: "001-a", reason: "plan 001-a? 002 waits for its plan approval." });
  });
});

/**
 * One row for each state of the agent here. `free` is what `next` gives with no open question on `on`, and `held` what it
 * gives while the question is open. The worktree of the question must not matter, so a new step of `next` gets a row.
 */
describe("a question holds the same work from each worktree", () => {
  const Q = ".ctx/questions/7-aaaaaa.json";
  const PLAN = lane(1, null, line("1.1", "src/one.ts"), line("1.2", "src/one.ts")) + lane(2, "1", line("2.1", "src/two.ts")) + lane(3, "none", line("3.1", "src/three.ts"));
  const ALL = ["1.1", "1.2", "2.1", "3.1"];
  const tick = (text: string, nums: string[]): string => nums.reduce((t, n) => t.replace(`- [ ] ${n}`, `- [x] ${n}`), text);
  const start = (m: Made): Promise<string> => m.ok("task", "start", "001/1.1");

  interface Row {
    /** the subject of the question */
    on: string;
    free: string;
    held: string;
    /** the closed tasks of 001, with their evidence */
    done?: string[];
    /** the `After:` line of the only lane of 002. Then `next` gets --change 002 */
    after?: string;
    plan?: string;
    evidence?: string;
    act?: (m: Made) => Promise<unknown>;
  }
  const rows: [string, Row][] = [
    ["a task that nobody started", { on: "001/1.1", free: "start 001/1.1", held: "start 001/3.1, question 7" }],
    ["the current task", { on: "001/1.1", act: start, free: "work 001/1.1", held: "start 001/3.1, question 7" }],
    ["the current task with an edit", { on: "001/1.1", act: async (m) => { await start(m); put(m.r.top, "src/one.ts", "x\n"); }, free: "work 001/1.1", held: "wait, question 7" }],
    ["the current task after a failed Verify", {
      on: "001/1.1", plan: PLAN.replace("test -f README.md", "test -f never"), free: "fix 001/1.1", held: "start 001/3.1, question 7",
      act: async (m) => { await start(m); expect((await m.p.runIn(m.r.top, "task", "done", "001/1.1")).code).toBe(1); },
    }],
    ["a closed task of a lane that goes on", { on: "001/1.1", done: ["1.1"], free: "start 001/1.2", held: "start 001/3.1, question 7" }],
    ["a closed task of a lane that another lane waits for", { on: "001/1.1", done: ["1.1", "1.2"], free: "start 001/2.1", held: "start 001/3.1, question 7" }],
    ["a closed task of a finished change", { on: "001/1.1", done: ALL, free: "gate", held: "wait, question 7" }],
    ["the change", { on: "001-a", free: "start 001/1.1", held: "wait, question 7" }],
    ["the change of the current task", { on: "001-a", act: start, free: "work 001/1.1", held: "wait, question 7" }],
    ["a closed task that another change waits for", { on: "001/1.1", done: ["1.1", "1.2"], after: "001/1", free: "start 002/1.1", held: "wait, question 7" }],
    ["a finished change that another change waits for", { on: "001-a", done: ALL, after: "001", free: "start 002/1.1", held: "wait, question 7" }],
    ["a ticked task with no evidence", { on: "001/1.1", plan: tick(PLAN, ["1.1"]), free: "repair 001/1.1", held: "start 001/3.1, question 7" }],
    ["a ticked task with damaged evidence", { on: "001/1.1", plan: tick(PLAN, ["1.1"]), evidence: '{"task":"001/1.1","kind":"command"}', free: "repair 001/1.1", held: "start 001/3.1, question 7" }],
    ["a task with no Verify", { on: "001/1.1", plan: PLAN.replace(" Verify: `test -f README.md`", ""), free: "cite 001/1.1", held: "start 001/3.1, question 7" }],
    // the work that is next does not wait for these
    ["a later task", { on: "001/1.2", free: "start 001/1.1", held: "start 001/1.1, question 7" }],
    ["a task after the current one", { on: "001/1.2", act: start, free: "work 001/1.1", held: "work 001/1.1" }],
    ["another lane than the current one", { on: "001/3.1", act: start, free: "work 001/1.1", held: "work 001/1.1" }],
  ];

  test.each(rows)("SCN-LOOP-041-9 a question on %s", async (_, row) => {
    const m = make((root) => {
      put(root, "README.md", "x\n");
      plan(root, "001-a", tick(row.plan ?? PLAN, row.done ?? []));
      for (const n of row.done ?? []) put(root, `.ctx/evidence/001/${n}.json`, proof(`001/${n}`));
      if (row.evidence) put(root, ".ctx/evidence/001/1.1.json", row.evidence);
      if (row.after) plan(root, "002-b", lane(1, row.after, line("1.1", "src/four.ts")));
    });
    const w = join(m.r.tmp, "w");
    git(m.r.top, "worktree", "add", "-q", "-b", "w", w);
    await row.act?.(m);
    const text = (over: object): string => JSON.stringify({ n: 7, asked_at: "2026-02-01T00:00:00Z", task: row.on, text: "Is it wrong?", ...over });
    const open = text({ status: "open" });
    const answer = text({ status: "resolved", answer: "no", resolved_at: "2026-02-02T00:00:00Z" });
    /** what `next` gives with this file here and that one in the other worktree */
    const cell = async (here: string | null, there: string | null): Promise<string> => {
      for (const [root, file] of [[m.r.top, here], [w, there]] as const) {
        if (file === null) rmSync(join(root, Q), { force: true });
        else put(root, Q, file);
      }
      const d = await m.next(...(row.after ? ["--change", "002"] : []));
      const waits = d.action === "ask" || d.action === "stop";
      const lost = !waits && (await lanes(m))[String(d.task).replace(/\..*/, "")]?.state === "waiting";
      const answered = String(d.reason).endsWith(`Question 7 on ${row.on} has an answer in worktree ${w}: no.`);
      const named = !answered && (/question 7/i.test(String(d.reason)) || d.reason === "Is it wrong?");
      return [waits ? "wait" : `${d.action} ${d.task ?? ""}`.trim(), ...(named ? ["question 7"] : []), ...(answered ? ["answer 7"] : []), ...(lost ? ["and lanes shows this lane as waiting"] : [])].join(", ");
    };
    expect({
      none: await cell(null, null), "open here": await cell(open, null), "open there": await cell(null, open),
      "open there, answer here": await cell(answer, open), "open here, answer there": await cell(open, answer),
    }).toEqual({
      none: row.free, "open here": row.held, "open there": row.held, "open there, answer here": row.free,
      // the text of the answer is not in the files here, so the reason holds it. 002 does not need the answer of 001.
      "open here, answer there": row.after ? row.free : `${row.free}, answer 7`,
    });
  });
});

describe("handoff ask --task", () => {
  test("SCN-HND-009-1 the question goes to a later task, and the current one goes on", async () => {
    const m = make((root) => plan(root, "001-a", TWO));
    await m.ok("task", "start", "001/1.1");
    await m.ok("handoff", "ask", "--task", "001/2.1", "Red or blue?");
    const file = readdirSync(join(m.r.top, ".ctx/questions")).find((f) => f.startsWith("102-"))!;
    const q = JSON.parse(readFileSync(join(m.r.top, ".ctx/questions", file), "utf8")) as Record<string, unknown>;
    expect(q).toMatchObject({ task: "001/2.1", status: "open" });
    expect(q.stage).toBeUndefined();
    expect(await m.next()).toMatchObject({ action: "work", task: "001/1.1" });
  });

  test("SCN-HND-009-2 an unknown or closed task, or --change too, exits 2 and writes nothing", async () => {
    const m = make((root) => plan(root, "001-a", TWO.replace("- [ ] 1.1", "- [x] 1.1")));
    const before = count(m);
    for (const args of [["--task", "001/9.9"], ["--task", "001/1.1"], ["--task", "001/2.1", "--change", "001"]]) {
      expect((await m.p.runIn(m.r.top, "handoff", "ask", ...args, "x?")).code, args.join(" ")).toBe(2);
    }
    expect(count(m)).toBe(before);
  });
});
