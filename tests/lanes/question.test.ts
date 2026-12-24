// Covers: REQ-LOOP-041, REQ-HND-009, REQ-LOOP-034, REQ-LOOP-035, SCN-LOOP-041-1, SCN-LOOP-041-2, SCN-LOOP-041-3, SCN-LOOP-041-4, SCN-LOOP-041-5, SCN-LOOP-041-6, SCN-LOOP-041-7, SCN-LOOP-041-8, SCN-LOOP-041-9, SCN-LOOP-041-10, SCN-HND-009-1, SCN-HND-009-2
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";
import { git, proof, put, repo, type Repo } from "../git/repo.ts";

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
