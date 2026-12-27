// Covers: REQ-LOOP-031, REQ-LOOP-035, SCN-LOOP-031-1, SCN-LOOP-031-2, SCN-LOOP-031-3, SCN-LOOP-031-4, SCN-LOOP-031-5, SCN-LOOP-031-6, SCN-LOOP-031-7, SCN-LOOP-035-1, SCN-LOOP-035-2, SCN-LOOP-035-3, SCN-LOOP-035-4, SCN-LOOP-035-5, SCN-LOOP-035-6, SCN-LOOP-035-7
import { existsSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { defaults } from "../../src/config.ts";
import { holdersOf, laneIdOf, readLanes, stateOf, stopsOf, type LaneFacts } from "../../src/lanes/state.ts";
import { breakBlob, git, proof, put, repo, type Repo } from "../git/repo.ts";

const repos: Repo[] = [];
afterEach(() => {
  for (const r of repos.splice(0)) r.cleanup();
});

const A = "openspec/changes/001-a";
const line = (num: string, path = `src/${num.split(".")[0]}.ts`, req = "001"): string => `- [ ] ${num} Edit \`${path}\` [REQ-SEA-${req}] Verify: \`true\``;
const tasks = (...groups: string[][]): string => groups.map((g, i) => [`## ${i + 1}. Group ${i + 1}`, "", ...g, ""].join("\n")).join("\n");
/** lane 1, then lanes 2 and 3 that wait for it only */
const PLAN = tasks([line("1.1")], ["After: 1", line("2.1"), line("2.2")], ["After: 1", line("3.1")]);

const approve = (root: string, change: string, n = 1, verdict = "approved"): void =>
  put(root, `.ctx/questions/${n}-abcdef.json`, JSON.stringify({ n, asked_at: "2026-01-01T00:00:00Z", task: change, text: "plan?", status: "resolved", stage: "plan", verdict }));

function make(plan = PLAN): Repo {
  const r = repo();
  repos.push(r);
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/local/\n");
  put(r.top, `${A}/tasks.md`, plan);
  approve(r.top, "001-a");
  r.commit();
  return r;
}

function tree(r: Repo, name: string, ...args: string[]): string {
  const dir = join(r.tmp, name);
  git(r.top, "worktree", "add", "-q", ...(args.length ? args : ["-b", name]), dir);
  return dir;
}

const read = (root: string, rel: string): string => readFileSync(join(root, rel), "utf8");
const tick = (root: string, num: string, change = A): void => put(root, `${change}/tasks.md`, read(root, `${change}/tasks.md`).replace(`- [ ] ${num} `, `- [x] ${num} `));
const open = (root: string, num: string): void => put(root, `${A}/tasks.md`, read(root, `${A}/tasks.md`).replace(`- [x] ${num} `, `- [ ] ${num} `));
const evidence = (root: string, num: string, at = "2026-02-01T00:00:00Z", key = "001"): void => put(root, `.ctx/evidence/${key}/${num}.json`, proof(`${key}/${num}`, { at }));
/** what task done leaves: the tick and the evidence */
const close = (root: string, num: string, at?: string): void => {
  tick(root, num);
  evidence(root, num, at);
};
const start = (root: string, id: string): void => put(root, ".ctx/current.json", JSON.stringify({ task: id }));
const stop = (root: string): void => rmSync(join(root, ".ctx/current.json"), { force: true });

function facts(root: string, warnings: string[] = []): LaneFacts {
  return readLanes(root, defaults(), (l) => warnings.push(l));
}
const states = (root: string): Record<string, string> => {
  const f = facts(root);
  return Object.fromEntries(f.lanes.map((l) => [l.id, stateOf(f, l.id).state]));
};
const held = (root: string, id: string): string[] => holdersOf(facts(root), id).map((h) => h.label);

describe("who holds a lane", () => {
  test("SCN-LOOP-031-1 a current task in another worktree, not committed", () => {
    const r = make();
    const w = tree(r, "w");
    start(w, "001/2.1");
    expect(held(r.top, "001/2")).toEqual([`worktree ${w}`]);
    expect(held(r.top, "001/3")).toEqual([]);
  });

  test("SCN-LOOP-031-2 progress from the base holds nothing", () => {
    const r = make();
    close(r.top, "1.1");
    r.commit();
    const all = [tree(r, "a"), tree(r, "b"), tree(r, "c")];
    for (const w of all) {
      expect(held(w, "001/1")).toEqual([]);
      expect(states(w)).toEqual({ "001/1": "done", "001/2": "ready", "001/3": "ready" });
    }
  });

  test("SCN-LOOP-031-3 a take-over that ended", () => {
    const r = make();
    const w = tree(r, "crashed");
    start(w, "001/2.1");
    close(r.top, "2.1");
    expect(held(r.top, "001/2")).toEqual([]);
    expect(states(r.top)["001/2"]).toBe("waiting");
  });

  test("SCN-LOOP-031-4 a reopen after a merge and after a squash merge", () => {
    for (const how of ["--no-ff", "--squash"]) {
      const r = make();
      const w = tree(r, "w");
      close(w, "1.1");
      r.commit(w);
      git(r.top, "merge", "-q", how, "w");
      // a message of its own, or the squash commit is the very commit of the branch and holds nothing
      if (how === "--squash") git(r.top, "commit", "-q", "-m", "squash");
      // task reopen: the box opens, the evidence goes, and the local record keeps the time
      open(r.top, "1.1");
      rmSync(join(r.top, ".ctx/evidence/001/1.1.json"));
      put(r.top, ".ctx/local/reopen/001/1.1.json", JSON.stringify({ task: "001/1.1", at: "2026-03-01T00:00:00Z", reason: "x", reopens: [] }));
      expect(held(r.top, "001/1")).toEqual([]);
      r.commit();
      if (how === "--no-ff") expect(held(tree(r, "fresh"), "001/1")).toEqual([]);
    }
  });

  test("a close after the reopen counts again", () => {
    const r = make();
    r.branch("feat", { [`${A}/tasks.md`]: PLAN.replace("- [ ] 1.1", "- [x] 1.1"), ".ctx/evidence/001/1.1.json": proof("001/1.1", { verified_at: "2026-04-01T00:00:00Z" }) });
    put(r.top, ".ctx/local/reopen/001/1.1.json", JSON.stringify({ task: "001/1.1", at: "2026-03-01T00:00:00Z", reason: "x", reopens: [] }));
    expect(held(r.top, "001/1")).toEqual(["branch feat"]);
  });

  test("SCN-LOOP-031-5 a tick with no evidence", () => {
    const r = make();
    r.branch("feat", { [`${A}/tasks.md`]: PLAN.replace("- [ ] 2.1", "- [x] 2.1") });
    expect(held(r.top, "001/2")).toEqual([]);
  });

  test("SCN-LOOP-031-6 another plan with the same number", () => {
    const r = make();
    const done = (text: string): Record<string, string> => ({ [`${A}/tasks.md`]: text.replace("- [ ] 3.1", "- [x] 3.1"), ".ctx/evidence/001/3.1.json": proof("001/3.1") });
    r.branch("old", done(PLAN.replace(line("3.1"), line("3.1", "src/3.ts", "009"))));
    expect(held(r.top, "001/3")).toEqual([]);
    r.branch("more", done(PLAN.replace("`src/3.ts`", "`src/3.ts` and `src/3b.ts`")));
    expect(held(r.top, "001/3")).toEqual(["branch more"]);
  });

  test("SCN-LOOP-031-7 a change that another branch archived", () => {
    const r = make();
    git(r.top, "checkout", "-q", "-b", "done");
    git(r.top, "mv", A, "openspec/changes/archive-tmp");
    put(r.top, "openspec/changes/archive/.keep", "");
    git(r.top, "mv", "openspec/changes/archive-tmp", "openspec/changes/archive/2026-05-01-001-a");
    r.commit();
    git(r.top, "checkout", "-q", "main");
    for (const id of ["001/1", "001/2", "001/3"]) expect(held(r.top, id)).toEqual(["branch done"]);
    expect(states(r.top)).toEqual({ "001/1": "merge", "001/2": "merge", "001/3": "merge" });
  });

  test("a damaged current.json of another worktree counts as none", () => {
    const r = make();
    const w = tree(r, "w");
    put(w, ".ctx/current.json", "{");
    expect(held(r.top, "001/2")).toEqual([]);
  });

  test("a branch that git cannot read gives one line, and the others count", () => {
    const r = make();
    const done = { [`${A}/tasks.md`]: PLAN.replace("- [ ] 1.1", "- [x] 1.1"), ".ctx/evidence/001/1.1.json": proof("001/1.1") };
    r.branch("good", done);
    r.branch("bad", { [`${A}/tasks.md`]: `${PLAN}\nbroken\n` });
    breakBlob(r.top, "bad", `${A}/tasks.md`);
    const warnings: string[] = [];
    const f = facts(r.top, warnings);
    expect(holdersOf(f, "001/1").map((h) => h.label)).toEqual(["branch good"]);
    expect(warnings).toEqual([expect.stringContaining("branch bad")]);
  });

  test("a branch with a damaged commit gives one line, and the worktrees still count", () => {
    const r = make();
    const w = tree(r, "w");
    start(w, "001/2.1");
    r.branch("gone", { "x.md": "x\n" });
    const sha = git(r.top, "rev-parse", "gone");
    const object = `.git/objects/${sha.slice(0, 2)}/${sha.slice(2)}`;
    rmSync(join(r.top, object));
    put(r.top, object, "junk");
    const warnings: string[] = [];
    expect(holdersOf(facts(r.top, warnings), "001/2").map((h) => h.label)).toEqual([`worktree ${w}`]);
    expect(warnings).toEqual(["specctx: cannot read the list of branches. The result does not include all of them."]);
  });

  test("a project with no git has no place", () => {
    const r = make();
    rmSync(join(r.top, ".git"), { recursive: true });
    expect(states(r.top)).toEqual({ "001/1": "ready", "001/2": "waiting", "001/3": "waiting" });
  });

  test("a project in a folder of the repository", () => {
    const r = repo();
    repos.push(r);
    const app = join(r.top, "app");
    put(app, `${A}/tasks.md`, PLAN);
    r.commit();
    git(r.top, "checkout", "-q", "-b", "feat");
    close(app, "1.1");
    r.commit();
    git(r.top, "checkout", "-q", "main");
    const w = tree(r, "w");
    start(join(w, "app"), "001/2.1");
    expect(held(app, "001/1")).toEqual(["branch feat"]);
    expect(held(app, "001/2")).toEqual([`worktree ${w}`]);
  });
});

describe("state of a lane", () => {
  const two = tasks([line("1.1")], ["After: none", line("2.1")]);
  const view = (root: string, id: string) => {
    const s = stateOf(facts(root), id);
    return [s.state, s.where, s.why];
  };

  test("SCN-LOOP-035-1 from running to done", () => {
    const r = make(two);
    const w = tree(r, "w");
    start(w, "001/2.1");
    expect(view(r.top, "001/2")).toEqual(["running", [`worktree ${w}`], null]);
    close(w, "2.1");
    stop(w);
    expect(view(r.top, "001/2")).toEqual(["running", [`worktree ${w}`], "finished, not committed"]);
    r.commit(w);
    expect(view(r.top, "001/2")).toEqual(["merge", ["branch w"], null]);
    expect(stateOf(facts(r.top), "001/2").merge).toBe("w");
    git(r.top, "merge", "-q", "w");
    expect(view(r.top, "001/2")).toEqual(["done", [], null]);
  });

  test("a current task here is running", () => {
    const r = make(two);
    start(r.top, "001/1.1");
    expect(view(r.top, "001/1")).toEqual(["running", ["here"], null]);
  });

  test("SCN-LOOP-035-2 an overlap between two changes", () => {
    const r = make(two);
    put(r.top, "openspec/changes/002-b/tasks.md", tasks([line("1.1", "src/2.ts")]));
    approve(r.top, "002-b", 2);
    r.commit();
    const w = tree(r, "w");
    start(w, "001/2.1");
    expect(view(r.top, "002/1")).toEqual(["waiting", [], "shares src/2.ts with 001/2"]);
    expect(stopsOf(facts(r.top), "002/1")).toEqual([{ kind: "overlap", lane: "001/2", why: "shares src/2.ts with 001/2" }]);
  });

  test("SCN-LOOP-035-3 an abandoned branch holds nothing back", () => {
    const r = make(two);
    r.branch("old", {
      "openspec/changes/079-x/tasks.md": tasks([line("1.1")], [line("2.1").replace("[ ]", "[x]")]),
      ".ctx/evidence/079/2.1.json": proof("079/2.1"),
    });
    const f = facts(r.top);
    expect(f.lanes.map((l) => l.id)).toEqual(["001/1", "001/2", "079/1", "079/2"]);
    expect(stateOf(f, "079/2")).toMatchObject({ state: "merge", where: ["branch old"] });
    expect(stateOf(f, "079/1")).toMatchObject({ state: "waiting", why: "only in branch old" });
    expect(stateOf(f, "001/2").state).toBe("ready");
  });

  test("two changes on branches with one key keep their own state", () => {
    const r = make(two);
    r.branch("x", { "openspec/changes/092-x/tasks.md": tasks([line("1.1")]) });
    r.branch("y", { "openspec/changes/092-y/tasks.md": tasks([line("1.1").replace("[ ]", "[x]")]), ".ctx/evidence/092/1.1.json": proof("092/1.1") });
    const f = facts(r.top);
    expect(f.lanes.filter((l) => l.id === "092/1").map((l) => [l.change, stateOf(f, l).state])).toEqual([["092-x", "waiting"], ["092-y", "merge"]]);
  });

  test("a current task of a change in another worktree only holds its files", () => {
    const r = make(two);
    const w = tree(r, "w");
    put(w, "openspec/changes/002-b/tasks.md", tasks([line("1.1", "src/2.ts")]));
    start(w, "002/1.1");
    expect(view(r.top, "001/2")).toEqual(["waiting", [], "shares src/2.ts with 002/1"]);
    expect(view(r.top, "002/1")).toEqual(["running", [`worktree ${w}`], null]);
  });

  test("SCN-LOOP-035-4 no approval", () => {
    const r = make(two);
    rmSync(join(r.top, ".ctx/questions"), { recursive: true });
    for (const id of ["001/1", "001/2"]) expect(view(r.top, id)).toEqual(["waiting", [], "waits for the plan approval"]);
    close(r.top, "1.1");
    expect(states(r.top)["001/2"]).toBe("ready");
    approve(r.top, "001-a", 3, "rejected");
    expect(view(r.top, "001/2")).toEqual(["waiting", [], "the plan was rejected in question 3"]);
  });

  test("SCN-LOOP-035-7 a change in planning is not finished", () => {
    const r = make(tasks(["After: 006", line("1.1")]));
    expect(states(r.top)["001/1"]).toBe("waiting");
    put(r.top, "openspec/changes/006-b/proposal.md", "## Why\n");
    expect(states(r.top)["001/1"]).toBe("waiting");
    put(r.top, "openspec/changes/006-b/tasks.md", "## 1. Later\n");
    expect(states(r.top)["001/1"]).toBe("waiting");
    put(r.top, "openspec/changes/006-b/tasks.md", tasks([line("1.1", "src/b.ts").replace("[ ]", "[x]")]));
    evidence(r.top, "1.1", undefined, "006");
    expect(states(r.top)["001/1"]).toBe("ready");
  });

  test("the lane of a task ID", () => {
    expect(["095/2.1", "095/2.1.3", "add-v1.2/12.4"].map(laneIdOf)).toEqual(["095/2", "095/2", "add-v1.2/12"]);
  });

  test("SCN-LOOP-035-5 a lane that names no file", () => {
    const r = make(tasks([line("1.1")], ["After: none", "- [ ] 2.1 think [REQ-SEA-001] Verify: `true`"]));
    const w = tree(r, "w");
    start(w, "001/1.1");
    expect(view(r.top, "001/2")).toEqual(["waiting", [], "its tasks name no file, so it overlaps 001/1"]);
  });

  test("SCN-LOOP-035-6 a detached head", () => {
    const r = make(two);
    const w = tree(r, "w", "--detach");
    close(w, "2.1");
    r.commit(w);
    const sha = git(w, "rev-parse", "HEAD").slice(0, 7);
    expect(view(r.top, "001/2")).toEqual(["merge", [`commit ${sha}`], null]);
    expect(stateOf(facts(r.top), "001/2").merge).toBe(sha);
  });

  test("the order: an earlier lane, another lane, a change, and an archived change", () => {
    const r = make(tasks([line("1.1")], [line("2.1")], ["After: 002/1, 003, 004", line("3.1")]));
    put(r.top, "openspec/changes/002-b/tasks.md", tasks([line("1.1", "src/b.ts")]));
    put(r.top, "openspec/changes/archive/2026-01-01-003-c/tasks.md", tasks([line("1.1", "src/c.ts")]));
    const f = facts(r.top);
    expect(f.get("001/2")!.after).toEqual(["001/1"]);
    expect(f.get("001/3")!.after).toEqual(["002/1", "003", "004"]);
    expect(stopsOf(f, "001/3").filter((s) => s.kind === "order").map((s) => s.why)).toEqual(["waits for 002/1", "waits for 004, which this worktree does not have"]);
    expect(existsSync(join(r.top, A))).toBe(true);
    renameSync(join(r.top, "openspec/changes/002-b"), join(r.top, "openspec/changes/archive/2026-01-02-002-b"));
    expect(stopsOf(facts(r.top), "001/3").map((s) => s.lane)).toEqual(["004"]);
  });
});
