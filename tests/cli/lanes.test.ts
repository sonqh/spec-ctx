// Covers: REQ-LOOP-032, SCN-LOOP-032-1, SCN-LOOP-032-2, SCN-LOOP-032-3, SCN-LOOP-032-4, SCN-LOOP-032-5, SCN-LOOP-032-6, SCN-LOOP-032-7, SCN-LOOP-032-8
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";
import { breakBlob, git, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const A = "openspec/changes/001-a";
const line = (num: string, path: string, box = " "): string => `- [${box}] ${num} Edit \`${path}\` [REQ-SEA-001] Verify: \`true\``;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");
/** done, running elsewhere, two ready lanes, and one that waits */
const PLAN = [
  lane(1, null, line("1.1", "src/one.ts", "x")),
  lane(2, "1", line("2.1", "src/two.ts"), line("2.2", "src/two.ts")),
  lane(3, "1", line("3.1", "src/three.ts")),
  lane(4, "1", line("4.1", "src/four.ts")),
  lane(5, null, line("5.1", "src/five.ts")),
].join("\n");

function make(plan = PLAN): { r: Repo; p: Project; lanes: (...args: string[]) => Promise<{ code: number; out: string; err: string }> } {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n");
  put(r.top, `${A}/tasks.md`, plan);
  r.commit();
  return { r, p, lanes: (...args) => p.runIn(r.top, "lanes", ...args) };
}

function runs(r: Repo, task: string): string {
  const dir = join(r.tmp, "w");
  git(r.top, "worktree", "add", "-q", "-b", "w", dir);
  put(dir, ".ctx/current.json", JSON.stringify({ task }));
  return dir;
}

describe("lanes", () => {
  test("SCN-LOOP-032-1 the human form", async () => {
    const { r, lanes } = make();
    const w = runs(r, "001/2.1");
    const res = await lanes();
    expect(res).toMatchObject({ code: 0, err: "" });
    expect(res.out.split("\n")).toEqual([
      "2 lanes can start now.",
      "001/1  done     1/1  Lane 1",
      `001/2  running  0/2  Lane 2  worktree ${w}`,
      "001/3  ready    0/1  Lane 3  specctx task start 001/3.1",
      "001/4  ready    0/1  Lane 4  specctx task start 001/4.1",
      "001/5  waiting  0/1  Lane 5  waits for 001/2",
      "",
    ]);
  });

  test("two ready lanes with one common file count as 1", async () => {
    const { lanes } = make(PLAN.replace("src/four.ts", "src/three.ts"));
    const out = (await lanes()).out;
    expect(out.split("\n")[0]).toBe("2 lanes can start now.");
    const one = make([lane(1, null, line("1.1", "src/a.ts")), lane(2, "none", line("2.1", "src/a.ts"))].join("\n"));
    put(one.r.top, ".ctx/questions/1-abcdef.json", JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: "001-a", text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
    const lines = (await one.lanes()).out.split("\n");
    expect(lines.slice(0, 3).map((l) => l.split(/ +/).slice(0, 2).join(" "))).toEqual(["1 lane", "001/1 ready", "001/2 ready"]);
  });

  test("a lane that finished elsewhere and is not committed says so", async () => {
    const { r, lanes } = make();
    const w = runs(r, "001/3.1");
    put(w, `${A}/tasks.md`, PLAN.replace("- [ ] 3.1", "- [x] 3.1"));
    put(w, ".ctx/evidence/001/3.1.json", JSON.stringify({ at: "2026-02-01T00:00:00Z" }));
    expect((await lanes()).out).toContain(`001/3  running  0/1  Lane 3  worktree ${w} (finished, not committed)\n`);
    r.commit(w);
    expect((await lanes()).out).toContain("001/3  merge    0/1  Lane 3  branch w\n");
  });

  test("SCN-LOOP-032-2 JSON with ten sorted keys", async () => {
    const { r, lanes } = make();
    const w = runs(r, "001/2.1");
    const res = await lanes("--json");
    expect((await lanes("--json")).out).toBe(res.out);
    const list = JSON.parse(res.out) as Record<string, unknown>[];
    for (const o of list) expect(Object.keys(o)).toEqual(["after", "change", "closed", "files", "id", "state", "title", "total", "where", "why"]);
    expect(list[1]).toEqual({ after: ["001/1"], change: "001-a", closed: 0, files: ["src/two.ts"], id: "001/2", state: "running", title: "Lane 2", total: 2, where: [`worktree ${w}`], why: null });
    expect(list[4]).toMatchObject({ after: ["001/1", "001/2", "001/3", "001/4"], state: "waiting", where: [], why: "waits for 001/2" });
  });

  test("--change limits the lines to one change", async () => {
    const { r, lanes } = make();
    put(r.top, "openspec/changes/002-b/tasks.md", lane(1, null, line("1.1", "src/b.ts")));
    const ids = async (c: string): Promise<string[]> => (JSON.parse((await lanes("--change", c, "--json")).out) as { id: string }[]).map((l) => l.id);
    expect(await ids("002")).toEqual(["002/1"]);
    expect(await ids("002-b")).toEqual(["002/1"]);
    expect(await lanes("--change", "009")).toMatchObject({ code: 2, err: "specctx: no change 009\n" });
    expect((await lanes("extra")).code).toBe(2);
  });

  test("SCN-LOOP-032-3 nothing active", async () => {
    const { r, lanes } = make();
    git(r.top, "rm", "-q", "-r", A);
    r.commit();
    expect(await lanes()).toEqual({ code: 0, out: "no active change\n", err: "" });
    expect((await lanes("--json")).out).toBe("[]\n");
  });

  test("SCN-LOOP-032-4 a branch that git cannot read", async () => {
    const { r, lanes } = make();
    r.branch("bad", { [`${A}/tasks.md`]: `${PLAN}\nbroken\n` });
    breakBlob(r.top, "bad", `${A}/tasks.md`);
    const res = await lanes();
    expect(res.code).toBe(0);
    expect(res.err).toBe("specctx: cannot read branch bad. The result does not include all of it.\n");
    expect(res.out.split("\n")).toHaveLength(7);
  });

  test("SCN-LOOP-032-6 a change that only old branches have gets one line", async () => {
    const plan = (groups: number): string => Array.from({ length: groups }, (_, i) => lane(i + 1, null, line(`${i + 1}.1`, `src/${i}.ts`))).join("\n");
    // a closed task here, so the plan of this worktree has no score
    const { r, lanes } = make(plan(4).replace("- [ ] 1.1", "- [x] 1.1"));
    // two branches with two different changes of one number
    r.branch("old-a", { "openspec/changes/092-rows/tasks.md": plan(5) });
    r.branch("old-b", { "openspec/changes/092-refs/tasks.md": plan(7) });
    const out = (await lanes()).out.split("\n");
    expect(out[0]).toBe("1 lane can start now.");
    expect(out.slice(1, 5).map((l) => l.split(/ +/)[0])).toEqual(["001/1", "001/2", "001/3", "001/4"]);
    expect(out.slice(5)).toEqual(["092-refs  only in branch old-b  7 lanes", "092-rows  only in branch old-a  5 lanes", ""]);
    expect(JSON.parse((await lanes("--json")).out)).toHaveLength(16);
  });

  /** the longest chain is lane 1, lane 2, and lane 5, and only lanes 1 and 2 share a file */
  const FRESH = [
    lane(1, null, line("1.1", "src/one.ts")),
    lane(2, "1", line("2.1", "src/one.ts"), line("2.2", "src/two.ts")),
    lane(3, "1", line("3.1", "src/three.ts")),
    lane(4, "none", line("4.1", "src/four.ts")),
    lane(5, null, line("5.1", "src/five.ts")),
  ].join("\n");

  test("SCN-LOOP-032-7 a plan that did not start gets its score and its longest chain", async () => {
    const { r, lanes } = make(FRESH);
    put(r.top, "openspec/changes/002-b/tasks.md", lane(1, null, line("1.1", "src/b.ts")));
    const out = (await lanes()).out.split("\n");
    expect(out.slice(0, 6).map((l) => l.split(/ +/)[0])).toEqual(["0", "001/1", "001/2", "001/3", "001/4", "001/5"]);
    // the score comes after the lanes of its own change, and before the next change
    expect(out.slice(6, 10)).toEqual([
      "Plan 001-a. It has 5 lanes. At most 2 can run at the same time, and 4 of 6 tasks run one after the other.",
      "  lane 1  starts the longest chain",
      "  lane 2  shares src/one.ts with lane 1",
      "  lane 5  waits for lane 2, and they share no file",
    ]);
    expect(out[10]).toMatch(/^002\/1 /);
    expect(out).toHaveLength(12);
    expect((await lanes("--change", "001")).out).toContain("Plan 001-a. It has 5 lanes.");
  });

  test("SCN-LOOP-032-8 no score for one lane, a closed task, a circle, another place, or JSON", async () => {
    const { r, lanes } = make(FRESH);
    const human = async (plan: string): Promise<string> => {
      put(r.top, `${A}/tasks.md`, plan);
      return (await lanes()).out;
    };
    expect(await human(FRESH)).toContain("Plan 001-a.");
    expect((await lanes("--json")).out).not.toContain("at the same time");
    expect(JSON.parse((await lanes("--json")).out)).toHaveLength(5);
    expect(await human(FRESH.replace("- [ ] 1.1", "- [x] 1.1"))).not.toContain("Plan ");
    expect(await human(lane(1, null, line("1.1", "src/one.ts")))).not.toContain("Plan ");
    expect(await human([lane(1, "2", line("1.1", "src/a.ts")), lane(2, "1", line("2.1", "src/b.ts"))].join("\n"))).not.toContain("Plan ");
    // another place closed a task of the plan, and this worktree did not merge it yet
    await human(FRESH);
    r.branch("work", { [`${A}/tasks.md`]: FRESH.replace("- [ ] 1.1", "- [x] 1.1"), ".ctx/evidence/001/1.1.json": JSON.stringify({ task: "001/1.1", at: "2026-01-01T00:00:00Z" }) });
    expect(await human(FRESH)).not.toContain("Plan ");
    git(r.top, "branch", "-D", "work");
    expect(await human(FRESH)).toContain("Plan 001-a.");
    r.branch("old", { "openspec/changes/092-rows/tasks.md": FRESH });
    const old = await human(FRESH.replace("- [ ] 1.1", "- [x] 1.1"));
    expect(old).toContain("092-rows  only in branch old  5 lanes\n");
    expect(old).not.toContain("Plan ");
  });

  test("SCN-LOOP-032-5 help lists the command and the flag", async () => {
    const { p } = make();
    const help = (await p.run("--help")).out.split("\n");
    const read = help.slice(help.indexOf("Read:") + 1, help.indexOf("Write:"));
    expect(read.some((l) => l.startsWith("  `lanes`"))).toBe(true);
    expect(help.some((l) => l.startsWith("  `lanes --change <name>`"))).toBe(true);
    expect(help.some((l) => l.startsWith("  `task start --here`"))).toBe(true);
    expect((await p.run("task", "start", "--help")).out).toContain("`--here`");
  });
});
