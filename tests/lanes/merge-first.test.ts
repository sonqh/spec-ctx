// Covers: REQ-LOOP-036, REQ-LOOP-034, SCN-LOOP-036-1, SCN-LOOP-036-2, SCN-LOOP-036-3, SCN-LOOP-036-4, SCN-LOOP-036-5, SCN-LOOP-036-6, SCN-LOOP-036-7, SCN-LOOP-036-8, SCN-LOOP-034-10
import { chmodSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";
import { git, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
let journal: string | undefined;
beforeEach(() => {
  journal = process.env.SPECCTX_JOURNAL;
  process.env.SPECCTX_JOURNAL = "1";
});
afterEach(() => {
  if (journal === undefined) delete process.env.SPECCTX_JOURNAL;
  else process.env.SPECCTX_JOURNAL = journal;
  for (const c of cleanups.splice(0)) c();
});

const dirOf = (change: string): string => `openspec/changes/${change}`;
const line = (num: string, path: string): string => `- [ ] ${num} Edit \`${path}\` [REQ-SEA-001] Verify: \`test -f README.md\``;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");
/** lane 1 opens lanes 2, 3, and 4 */
const PLAN = [
  lane(1, null, line("1.1", "src/one.ts")),
  lane(2, "1", line("2.1", "src/two.ts"), line("2.2", "src/two.ts")),
  lane(3, "1", line("3.1", "src/three.ts")),
  lane(4, "1", line("4.1", "src/four.ts")),
].join("\n");

function change(root: string, name: string, tasks: string): void {
  planFiles({ write: (rel, t) => put(root, rel, t) }, name);
  put(root, `${dirOf(name)}/tasks.md`, tasks);
  put(root, `.ctx/questions/1-${name.slice(0, 3)}abc.json`, JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: name, text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
}

const run = (cmd: string, signals: string[] = [], exit = 0): string => JSON.stringify({ at: "2026-02-02T10:00:00.000Z", cmd, exit, ms: 1, signals, v: 1, version: "0" });
const BUSY = run("next", ["no-free-lane"]);
const STOP = run("next", ["merge-first"]);
const runs = (root: string, ...lines: string[]): void => put(root, ".ctx/local/runs.jsonl", lines.map((l) => l + "\n").join(""));

/** close tasks in this worktree, as `task done` does. `text` is the plan here. */
function close(root: string, ...nums: string[]): void {
  let text = git(root, "show", `HEAD:${dirOf("001-a")}/tasks.md`) + "\n";
  for (const num of nums) {
    text = text.replace(`- [ ] ${num} `, `- [x] ${num} `);
    put(root, `.ctx/evidence/001/${num}.json`, JSON.stringify({ at: "2026-02-01T00:00:00Z", kind: "command" }));
  }
  put(root, `${dirOf("001-a")}/tasks.md`, text);
}

interface Made {
  r: Repo;
  p: Project;
  /** the worktree of the agent that waits */
  w: string;
}

/** Here is the main worktree, on branch `main`. It closed and committed 1.1. The agent in `w` found no free lane before that. */
function make(o: { plan?: string; commit?: boolean; toml?: string; setup?: (root: string) => void } = {}): Made {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", o.toml ?? "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n");
  change(r.top, "001-a", o.plan ?? PLAN);
  o.setup?.(r.top);
  r.commit();
  const w = join(r.tmp, "w");
  git(r.top, "worktree", "add", "-q", "-b", "w", w);
  runs(w, BUSY);
  runs(r.top, run("next"), run("task start"), run("task done"));
  close(r.top, "1.1");
  if (o.commit !== false) r.commit();
  return { r, p, w };
}

async function next(p: Project, root: string, ...args: string[]): Promise<Record<string, unknown>> {
  const res = await p.runIn(root, "next", "--json", ...args);
  expect(res.code, res.err).toBe(0);
  return JSON.parse(res.out) as Record<string, unknown>;
}
const START = { action: "start", state: "task_open" };
const MERGE = { action: "stop", state: "merge_first", task: null, command: null, human: false };

describe("next asks for the merge before a new lane", () => {
  test("SCN-LOOP-036-1 an agent waits for the lane that this worktree closed", async () => {
    const { r, p, w } = make();
    expect(await next(p, r.top)).toMatchObject({ ...MERGE, change: "001-a" });
    // after the merge the other agent has work, so nobody waits
    git(w, "merge", "-q", "main");
    expect(await next(p, w)).toMatchObject({ ...START, task: "001/2.1" });
    expect(await next(p, r.top)).toMatchObject({ ...START, task: "001/2.1" });
  });

  test("SCN-LOOP-036-2 the reason names the lanes, the time, the merge, and both ways out", async () => {
    const { r, p, w } = make();
    const reason = String((await next(p, r.top)).reason);
    for (const id of ["001/2", "001/3", "001/4"]) expect(reason).toContain(id);
    expect(reason).toContain(`worktree ${w} waits since 2026-02-02T10:00:00.000Z.`);
    expect(reason).toContain(`git -C ${w} merge main`);
    expect(reason).toContain("specctx next");
    expect(reason).toContain(`git worktree remove`);
    expect(reason).not.toContain("Commit");
  });

  test("SCN-LOOP-036-2 the merge command holds for a path with a space", async () => {
    const { r, p, w } = make();
    const spaced = join(r.tmp, "my work");
    git(r.top, "worktree", "move", w, spaced);
    expect(String((await next(p, r.top)).reason)).toContain(`git -C '${spaced}' merge main`);
  });

  test("SCN-LOOP-036-3 one agent alone never stops", async () => {
    const { r, p, w } = make();
    rmSync(join(w, ".ctx/local"), { recursive: true });
    expect(await next(p, r.top)).toMatchObject(START);
    runs(w, run("status"), run("lanes"));
    expect(await next(p, r.top)).toMatchObject(START);
    runs(w, BUSY);
    git(r.top, "worktree", "remove", "--force", w);
    expect(await next(p, r.top)).toMatchObject(START);
  });

  test("SCN-LOOP-036-4 the stop comes once for each lane", async () => {
    const { r, p } = make();
    runs(r.top, run("task start"), STOP);
    expect(await next(p, r.top)).toMatchObject({ ...START, task: "001/2.1" });
    runs(r.top, run("task start"), STOP, run("next"), run("task start", [], 1), run("next"));
    expect(await next(p, r.top)).toMatchObject(START);
    // lane 2 is closed now, and lanes 3 and 4 are free
    close(r.top, "1.1", "2.1", "2.2");
    r.commit();
    runs(r.top, STOP, run("next"), run("task start"), run("task done"));
    expect(await next(p, r.top)).toMatchObject(MERGE);
  });

  test("SCN-LOOP-036-5 nothing to share", async () => {
    const single = make({ plan: [lane(1, null, line("1.1", "src/one.ts")), lane(2, "1", line("2.1", "src/two.ts"))].join("\n") });
    expect(await next(single.p, single.r.top)).toMatchObject(START);

    const shared = make({ plan: [lane(1, null, line("1.1", "src/one.ts")), lane(2, "1", line("2.1", "src/two.ts")), lane(3, "1", line("3.1", "src/two.ts"))].join("\n") });
    expect(await next(shared.p, shared.r.top)).toMatchObject(START);

    // lane 4 needs no merge
    const own = make({ plan: PLAN.replace("## 4. Lane 4\n\nAfter: 1", "## 4. Lane 4\n\nAfter: none") });
    expect(await next(own.p, own.r.top)).toMatchObject(START);

    const half = make();
    close(half.r.top, "1.1", "2.1");
    half.r.commit();
    expect(await next(half.p, half.r.top)).toMatchObject({ ...START, task: "001/2.2" });

    // the merge came and the agent there did not run yet
    const merged = make();
    git(merged.w, "merge", "-q", "main");
    expect(await next(merged.p, merged.r.top)).toMatchObject(START);
  });

  test("SCN-LOOP-036-6 the first change wins, and a waiter needs the change", async () => {
    const { r, p, w } = make({ setup: (root) => change(root, "002-b", lane(1, null, line("1.1", "src/b.ts"))) });
    expect(await next(p, r.top)).toMatchObject({ ...MERGE, change: "001-a" });
    expect(await next(p, r.top, "--change", "002")).toMatchObject({ ...START, task: "002/1.1" });
    // `next --change` writes no signal
    runs(w, run("next"));
    expect(await next(p, r.top)).toMatchObject(START);
    runs(w, BUSY);
    rmSync(join(w, dirOf("001-a")), { recursive: true });
    expect(await next(p, r.top)).toMatchObject(START);
  });

  test("SCN-LOOP-036-7 no journal", async () => {
    const { r, p, w } = make();
    process.env.SPECCTX_JOURNAL = "0";
    expect(await next(p, r.top)).toMatchObject(START);
    process.env.SPECCTX_JOURNAL = "1";
    runs(w, BUSY, run("task start", [], 1));
    expect(await next(p, r.top)).toMatchObject(MERGE);
    runs(w, BUSY, run("task start"));
    expect(await next(p, r.top)).toMatchObject(START);
    put(w, ".ctx/local/runs.jsonl", "{ damaged");
    expect(await next(p, r.top)).toMatchObject(START);
    runs(w, BUSY);
    rmSync(join(r.top, ".ctx/local"), { recursive: true });
    expect(await next(p, r.top)).toMatchObject(START);
  });

  test("SCN-LOOP-036-8 work with no commit, and a detached head", async () => {
    for (const toml of ["", '[loop]\ncommit = "off"\n', '[loop]\ncommit = "task"\n']) {
      const { r, p } = make({ commit: false, toml });
      expect(String((await next(p, r.top)).reason)).toMatch(/^Commit the work here first\./);
      r.commit();
      const reason = String((await next(p, r.top)).reason);
      expect(reason).not.toContain("Commit");
      git(r.top, "checkout", "-q", "--detach");
      expect(String((await next(p, r.top)).reason)).toContain(` merge ${git(r.top, "rev-parse", "HEAD").slice(0, 7)}`);
    }
  });

  test("SCN-LOOP-036-8 work with no commit in the change that the lanes wait for", async () => {
    const plan = [lane(1, "001/1", line("1.1", "src/b1.ts")), lane(2, "001/1", line("2.1", "src/b2.ts"))].join("\n");
    const { r, p } = make({ commit: false, plan: lane(1, null, line("1.1", "src/one.ts")), setup: (root) => change(root, "002-b", plan) });
    const before = await next(p, r.top, "--change", "002");
    expect(before).toMatchObject({ ...MERGE, change: "002-b" });
    expect(String(before.reason)).toMatch(/^Commit the work here first\./);
    r.commit();
    expect(String((await next(p, r.top, "--change", "002")).reason)).not.toContain("Commit");
  });

  test("SCN-LOOP-036-8 the printed merge passes when the agent there has a finished lane with no commit", async () => {
    const { r, p, w } = make({ plan: `${PLAN}\n${lane(5, "none", line("5.1", "src/five.ts"))}` });
    close(w, "5.1");
    const reason = String((await next(p, r.top)).reason);
    expect(reason).toContain(`Commit the work there first. Then run git -C ${w} merge main`);
    r.commit(w);
    expect(String((await next(p, r.top)).reason)).not.toContain("Commit");
    git(w, "merge", "-q", "--no-edit", "main");
    expect(await next(p, w)).toMatchObject(START);
  });

  // root can write each file, so this one runs only for a normal user
  test.skipIf(process.getuid?.() === 0)("SCN-LOOP-036-7 a journal here that nobody can write gives no stop", async () => {
    const { r, p } = make();
    const file = join(r.top, ".ctx/local/runs.jsonl");
    chmodSync(file, 0o444);
    expect(await next(p, r.top)).toMatchObject(START);
    chmodSync(file, 0o644);
    expect(await next(p, r.top)).toMatchObject(MERGE);
  });

  test("SCN-LOOP-034-10 task next prints the pick behind the stop", async () => {
    const { r, p } = make();
    expect(await next(p, r.top)).toMatchObject(MERGE);
    const t = await p.runIn(r.top, "task", "next");
    expect(t.code).toBe(0);
    expect(t.out.split("  ")[0]).toBe("001/2.1");
  });
});
