// Covers: REQ-LOOP-034, REQ-LOOP-033, SCN-LOOP-034-1, SCN-LOOP-034-3, SCN-LOOP-033-2, REQ-LOOP-036, SCN-LOOP-036-1, REQ-JRN-002, SCN-JRN-002-4, REQ-LOOP-037, SCN-LOOP-037-6
// Three real worktrees with one process per command. Each worker runs only `next` and the command that it prints (095/4.1).
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, planFiles, REPO } from "../helpers.ts";
import { git, put, repo, type Repo } from "../git/repo.ts";
import { parsePlan } from "../../src/lanes/plan.ts";
import { scorePlan } from "../../src/lanes/score.ts";

const cleanups: (() => void)[] = [];
/** the switch of the run journal in each process */
let journal = "0";
afterEach(() => {
  journal = "0";
  for (const c of cleanups.splice(0)) c();
});

const A = "openspec/changes/001-a";
const line = (num: string, path: string): string => `- [ ] ${num} Edit \`${path}\` [REQ-SEA-001] Verify: \`test -f README.md\``;
const PLAN = [
  "## 1. Base", "", line("1.1", "src/base.ts"), "",
  "## 2. Two", "", "After: 1", "", line("2.1", "src/two.ts"), line("2.2", "src/two.ts"), "",
  "## 3. Three", "", "After: 1", "", line("3.1", "src/three.ts"), line("3.2", "src/three.ts"), "",
  "## 4. Four", "", "After: 1", "", line("4.1", "src/four.ts"), line("4.2", "src/four.ts"), "",
  "## 5. Close", "", line("5.1", "docs/close.md"), "",
].join("\n");

interface Run {
  code: number;
  out: string;
  err: string;
}
interface Decision {
  action: string;
  state: string;
  task: string | null;
  command: string | null;
  reason: string | null;
}

function sh(cwd: string, command: string): Promise<Run> {
  return new Promise((resolve, reject) => {
    const c = spawn("sh", ["-c", command], { cwd, env: cleanEnv({ GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", SPECCTX_JOURNAL: journal }), stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    c.stdout.on("data", (d) => (out += String(d)));
    c.stderr.on("data", (d) => (err += String(d)));
    c.on("error", reject);
    c.on("close", (code) => resolve({ code: code ?? -1, out, err }));
  });
}

const RUN = `node ${join(REPO, "dist/cli.js")}`;
async function next(cwd: string): Promise<Decision> {
  const r = await sh(cwd, `${RUN} next --json`);
  expect(r.code, r.err).toBe(0);
  return JSON.parse(r.out) as Decision;
}

/** run next and its command until the worker has a current task */
async function takeLane(cwd: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const d = await next(cwd);
    if (d.action !== "start") throw new Error(`no lane: ${JSON.stringify(d)}`);
    if ((await sh(cwd, d.command!)).code === 0) return d.task!;
  }
  throw new Error("20 starts lost");
}

/** run next and its command while next gives work, and list the closed tasks */
async function work(cwd: string): Promise<{ closed: string[]; stop: Decision }> {
  const closed: string[] = [];
  for (let i = 0; i < 20; i++) {
    const d = await next(cwd);
    if (d.action !== "start" && d.action !== "work") return { closed, stop: d };
    const r = await sh(cwd, d.command!);
    expect(r.code, `${d.command}\n${r.err}`).toBe(0);
    if (d.action === "work") closed.push(d.task!);
  }
  throw new Error("no stop after 20 steps");
}

function setup(plan = PLAN.replace("- [ ] 1.1", "- [x] 1.1")): { r: Repo; trees: string[] } {
  const r = repo();
  cleanups.push(r.cleanup);
  for (const [k, v] of [["user.name", "t"], ["user.email", "t@example.invalid"]]) execFileSync("git", ["config", k!, v!], { cwd: r.top });
  put(r.top, "spec-ctx.toml", `[cli]\nrun = "${RUN}"\n\n[loop]\ncommit = "task"\n`);
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n.ctx/handoff.md\n");
  planFiles({ write: (rel, t) => put(r.top, rel, t) }, "001-a");
  put(r.top, `${A}/tasks.md`, plan);
  if (plan !== PLAN) put(r.top, ".ctx/evidence/001/1.1.json", JSON.stringify({ at: "2026-01-01T00:00:00Z", kind: "command" }));
  put(r.top, ".ctx/questions/1-001abc.json", JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: "001-a", text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
  r.commit();
  const trees = ["w1", "w2", "w3"].map((n) => {
    const dir = join(r.tmp, n);
    git(r.top, "worktree", "add", "-q", "-b", n, dir);
    return dir;
  });
  return { r, trees };
}

describe("three worktrees and one word", () => {
  test("three workers that start together take three lanes, and the last lane waits for the merges", async () => {
    const { r, trees } = setup();
    const taken = await Promise.all(trees.map(takeLane));
    expect(taken.slice().sort()).toEqual(["001/2.1", "001/3.1", "001/4.1"]);

    const done = await Promise.all(trees.map(work));
    done.forEach((d, i) => {
      const lane = taken[i]!.slice(0, -2);
      expect(d.closed).toEqual([`${lane}.1`, `${lane}.2`]);
      expect(d.stop.state).toBe("lanes_busy");
    });

    // the reason in the main worktree holds each command that the user needs
    const stop = await next(r.top);
    expect(stop).toMatchObject({ action: "stop", state: "lanes_busy" });
    const merges = [...stop.reason!.matchAll(/git merge \S+?(?=[,.] )/g)].map((m) => m[0]);
    expect(merges.slice().sort(), stop.reason!).toEqual(["git merge w1", "git merge w2", "git merge w3"]);
    for (const m of merges) {
      const res = await sh(r.top, `${m} --no-edit`);
      expect(res.code, res.out + res.err).toBe(0);
    }
    expect(await next(r.top)).toMatchObject({ action: "start", task: "001/5.1" });
    const tasks = readFileSync(join(r.top, `${A}/tasks.md`), "utf8");
    expect(tasks.match(/- \[x\]/g)?.length).toBe(7);
    for (const n of ["2.1", "2.2", "3.1", "3.2", "4.1", "4.2"]) expect(existsSync(join(r.top, `.ctx/evidence/001/${n}.json`)), n).toBe(true);
  }, 180_000);

  test("SCN-LOOP-037-6 as many lanes run at the same time as the score says", async () => {
    const { r, trees } = setup();
    const taken = await Promise.all(trees.map(takeLane));
    expect(await next(r.top)).toMatchObject({ action: "stop", state: "lanes_busy" });
    const score = scorePlan(parsePlan(PLAN), "001-a")!;
    expect(new Set(taken).size).toBe(3);
    expect(score.peak).toBe(3);
  }, 180_000);

  test("SCN-LOOP-036-1 SCN-JRN-002-4 the agent that opens three lanes stops once, and the two that wait get their lanes", async () => {
    journal = "1";
    const { trees } = setup(PLAN);
    const [a, b, c] = trees as [string, string, string];
    const signals = (cwd: string): string[][] =>
      readFileSync(join(cwd, ".ctx/local/runs.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { cmd: string; signals: string[] })
        .filter((l) => l.cmd === "next").map((l) => l.signals);
    expect(await takeLane(c)).toBe("001/1.1");
    for (const w of [a, b]) expect(await next(w)).toMatchObject({ action: "stop", state: "lanes_busy" });
    expect(signals(a)).toEqual([["no-free-lane"]]);

    const { closed, stop } = await work(c);
    expect(closed).toEqual(["001/1.1"]);
    expect(stop.state).toBe("merge_first");
    const last = signals(c).at(-1);
    expect(last).toEqual(["merge-first"]);

    const merges = [...stop.reason!.matchAll(/git -C \S+ merge \S+(?=\. Then)/g)].map((m) => m[0]);
    expect(merges, stop.reason!).toEqual([`git -C ${a} merge w3`, `git -C ${b} merge w3`]);
    for (const m of merges) expect((await sh(c, m)).code).toBe(0);
    const taken = await Promise.all(trees.map(takeLane));
    expect(taken.sort()).toEqual(["001/2.1", "001/3.1", "001/4.1"]);
  }, 180_000);

  test("SCN-LOOP-036-4 with no merge, run goes on in the agent that stopped", async () => {
    journal = "1";
    const { trees } = setup(PLAN);
    const [a, , c] = trees as [string, string, string];
    await takeLane(c);
    await next(a);
    expect((await work(c)).stop.state).toBe("merge_first");
    const again = await work(c);
    // it takes lane 2, and it stops once more while lanes 3 and 4 can start
    expect(again).toMatchObject({ closed: ["001/2.1", "001/2.2"], stop: { state: "merge_first" } });
    expect((await work(c)).closed).toEqual(["001/3.1", "001/3.2", "001/4.1", "001/4.2", "001/5.1"]);
  }, 180_000);
});
