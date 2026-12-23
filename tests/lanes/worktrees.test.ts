// Covers: REQ-LOOP-034, REQ-LOOP-033, SCN-LOOP-034-1, SCN-LOOP-034-3, SCN-LOOP-033-2
// Three real worktrees with one process per command. Each worker runs only `next` and the command that it prints (095/4.1).
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, planFiles, REPO } from "../helpers.ts";
import { git, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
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
    const c = spawn("sh", ["-c", command], { cwd, env: cleanEnv({ GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" }), stdio: ["ignore", "pipe", "pipe"] });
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

/** run next and its command until next returns stop, and list the closed tasks */
async function work(cwd: string): Promise<{ closed: string[]; stop: Decision }> {
  const closed: string[] = [];
  for (let i = 0; i < 20; i++) {
    const d = await next(cwd);
    if (d.action === "stop") return { closed, stop: d };
    expect(["start", "work"], JSON.stringify(d)).toContain(d.action);
    const r = await sh(cwd, d.command!);
    expect(r.code, `${d.command}\n${r.err}`).toBe(0);
    if (d.action === "work") closed.push(d.task!);
  }
  throw new Error("no stop after 20 steps");
}

function setup(): { r: Repo; trees: string[] } {
  const r = repo();
  cleanups.push(r.cleanup);
  for (const [k, v] of [["user.name", "t"], ["user.email", "t@example.invalid"]]) execFileSync("git", ["config", k!, v!], { cwd: r.top });
  put(r.top, "spec-ctx.toml", `[cli]\nrun = "${RUN}"\n\n[loop]\ncommit = "task"\n`);
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n.ctx/handoff.md\n");
  planFiles({ write: (rel, t) => put(r.top, rel, t) }, "001-a");
  put(r.top, `${A}/tasks.md`, PLAN.replace("- [ ] 1.1", "- [x] 1.1"));
  put(r.top, ".ctx/evidence/001/1.1.json", JSON.stringify({ at: "2026-01-01T00:00:00Z", kind: "command" }));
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
});
