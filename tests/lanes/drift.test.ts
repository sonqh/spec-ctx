// Covers: REQ-LOOP-038, SCN-LOOP-038-1, SCN-LOOP-038-2, SCN-LOOP-038-3, SCN-LOOP-038-4, SCN-LOOP-038-5, SCN-LOOP-038-6
import { renameSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { planFiles, Project, type Run } from "../helpers.ts";
import { git, proof, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const line = (num: string, what: string, req = "001"): string => `- [ ] ${num} Edit ${what.startsWith("src/") ? `\`${what}\`` : what} [REQ-SEA-${req}] Verify: \`test -f README.md\``;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");
const plan = (first: string, second: string, ...rest: string[]): string => [lane(1, null, line("1.1", first)), lane(2, "none", line("2.1", second)), ...rest].join("\n");
const PLAN = plan("src/red.ts", "src/blue.ts");

interface Made {
  r: Repo;
  p: Project;
  w: string;
}

function change(root: string, tasks: string, name = "001-a"): void {
  planFiles({ write: (rel, t) => put(root, rel, t) }, name);
  put(root, `openspec/changes/${name}/tasks.md`, tasks);
  put(root, `.ctx/questions/1-${name.slice(0, 3)}abc.json`, JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: name, text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
}

/** a repo with change 001-a, and a second worktree `w` from its commit */
function make(tasks: string | null = PLAN): Made {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  const req = (n: string): string => `### Requirement: REQ-SEA-${n} Find ${n}\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-${n}-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n`;
  put(r.top, "openspec/specs/search/spec.md", `# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n${req("001")}\n${req("002")}`);
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n");
  if (tasks !== null) change(r.top, tasks);
  r.commit();
  return { r, p, w: tree(r, "w") };
}

function tree(r: Repo, name: string): string {
  const dir = join(r.tmp, name);
  git(r.top, "worktree", "add", "-q", "-b", name, dir);
  return dir;
}

const start = (p: Project, root: string, task: string, ...args: string[]): Promise<Run> => p.runIn(root, "task", "start", task, ...args);
async function ok(res: Promise<Run>): Promise<Run> {
  const r = await res;
  expect(r.code, r.err).toBe(0);
  return r;
}
async function refused(res: Promise<Run>, ...texts: string[]): Promise<void> {
  const r = await res;
  expect(r.code, r.err).toBe(1);
  for (const t of texts) expect(r.err).toContain(t);
}

describe("a place holds the files of its own plan", () => {
  test("SCN-LOOP-038-1 two worktrees swapped the paths of two lanes", async () => {
    const { r, p, w } = make();
    change(w, plan("src/blue.ts", "src/red.ts"));
    await ok(start(p, w, "001/1.1"));
    const d = JSON.parse((await ok(p.runIn(r.top, "next", "--json"))).out) as Record<string, unknown>;
    expect(d).toMatchObject({ action: "stop", state: "lanes_busy" });
    expect(d.reason).toContain("Lane 001/2 shares src/blue.ts with 001/1.");
    await refused(start(p, r.top, "001/2.1"), "shares src/blue.ts with 001/1", `worktree ${w}`);
    await ok(start(p, r.top, "001/2.1", "--here"));
  });

  test("the line of a running lane names the files of both plans", async () => {
    const { r, p, w } = make();
    change(w, plan("src/green.ts", "src/blue.ts"));
    await ok(start(p, w, "001/1.1"));
    expect((await ok(start(p, r.top, "001/2.1"))).err).toContain(`lane 001/1 runs in worktree ${w}. Files: src/green.ts, src/red.ts.`);
  });

  test("SCN-LOOP-038-2 a lane that only the other plan has", async () => {
    const { r, p, w } = make();
    change(w, plan("src/red.ts", "src/green.ts", lane(3, "none", line("3.1", "src/blue.ts"))));
    await ok(start(p, w, "001/3.1"));
    await refused(start(p, r.top, "001/2.1"), "shares src/blue.ts with 001/3", `worktree ${w}`);
    const { reason } = JSON.parse((await p.runIn(r.top, "next", "--json", "--change", "001")).out) as { reason: string | null };
    expect(reason).toBeNull();
    // lane 1 shares nothing, so it starts, and the line names the other lane
    expect((await ok(start(p, r.top, "001/1.1"))).err).toContain(`lane 001/3 runs in worktree ${w}. Files: src/blue.ts.`);
  });

  for (const [name, num, other] of [["another number", "1.1", plan("src/blue.ts", "src/green.ts").replace("REQ-SEA-001", "REQ-SEA-002")], ["the same number", "2.1", [lane(1, null, line("1.1", "src/red.ts")), lane(2, "none", line("2.1", "src/blue.ts", "002"))].join("\n")]] as const) {
    test(`SCN-LOOP-038-2 other requirements, ${name}`, async () => {
      const { r, p, w } = make();
      change(w, other);
      await ok(start(p, w, `001/${num}`));
      await refused(start(p, r.top, "001/2.1"), `shares src/blue.ts with 001/${num[0]}`, `worktree ${w}`);
    });
  }

  test("SCN-LOOP-038-3 a branch that added a path", async () => {
    const { r, p } = make();
    r.branch("b", {
      "openspec/changes/001-a/tasks.md": PLAN.replace("- [ ] 1.1 Edit `src/red.ts`", "- [x] 1.1 Edit `src/red.ts` and `src/blue.ts`"),
      ".ctx/evidence/001/1.1.json": proof("001/1.1"),
    });
    expect((await ok(p.runIn(r.top, "lanes"))).out).toMatch(/001\/2 +waiting .*shares src\/blue\.ts with 001\/1/);
  });

  for (const old of ["src/blue.ts", "the reds"]) {
    test(`the plan on disk there wins over its commit, which names ${old}`, async () => {
      const { r, p, w } = make();
      change(w, plan(old, "src/blue.ts"));
      r.commit(w);
      change(w, PLAN);
      await ok(start(p, w, "001/1.1"));
      await ok(start(p, r.top, "001/2.1"));
    });
  }

  test("two changes with one key: the message names the worktree that runs the other one", async () => {
    const { r, p, w } = make(plan("src/red.ts", "src/green.ts"));
    change(w, lane(1, null, line("1.1", "src/green.ts")), "001-b");
    renameSync(join(w, "openspec/changes/001-a"), join(r.tmp, "gone"));
    await ok(start(p, w, "001/1.1"));
    await refused(start(p, r.top, "001/2.1"), "shares src/green.ts with 001/1", `Lane 001/1 has this holder: worktree ${w}.`);
    await ok(start(p, r.top, "001/1.1"));
    await ok(p.runIn(r.top, "task", "done", "001/1.1"));
    const { reason } = JSON.parse((await p.runIn(r.top, "next", "--json")).out) as { reason: string };
    expect(reason).toContain(`Lane 001/2 shares src/green.ts with 001/1. Lane 001/1 runs in worktree ${w}.`);
  });

  test("a change that only a branch has holds nothing beside the lane that a worktree runs", async () => {
    const { r, p, w } = make(null);
    const text = plan("src/red.ts", "src/green.ts");
    change(w, text);
    await ok(start(p, w, "001/1.1"));
    r.branch("old", { "openspec/changes/001-a/tasks.md": text.replace("- [ ] 1.1 Edit `src/red.ts`", "- [x] 1.1 Edit `src/blue.ts`"), ".ctx/evidence/001/1.1.json": proof("001/1.1") });
    change(r.top, lane(1, null, line("1.1", "src/blue.ts")), "002-b");
    await ok(start(p, r.top, "002/1.1"));
  });

  for (const [name, here, there] of [["here", "the reds", "src/red.ts"], ["there", "src/red.ts", "the reds"]] as const) {
    test(`SCN-LOOP-038-4 the plan ${name} names no path`, async () => {
      const { r, p, w } = make(plan(here, "src/blue.ts"));
      change(w, plan(there, "src/blue.ts"));
      await ok(start(p, w, "001/1.1"));
      await refused(start(p, r.top, "001/2.1"), "the tasks of 001/1 name no file, so it overlaps");
    });
  }
});

describe("a task that is closed here", () => {
  const SAME = plan("src/x.ts", "src/x.ts");
  async function closedAndMerged(): Promise<Made> {
    const m = make(SAME);
    await ok(start(m.p, m.w, "001/1.1"));
    await ok(m.p.runIn(m.w, "task", "done", "001/1.1"));
    m.r.commit(m.w);
    git(m.r.top, "merge", "-q", "w");
    return m;
  }

  test("SCN-LOOP-038-5 a reopen there holds the files again", async () => {
    const { r, p, w } = await closedAndMerged();
    await ok(p.runIn(w, "task", "reopen", "001/1.1", "a fault"));
    await ok(start(p, w, "001/1.1"));
    await refused(start(p, r.top, "001/2.1"), "shares src/x.ts with 001/1", `worktree ${w}`);
  });

  test("SCN-LOOP-038-5 a reverify here does not free them", async () => {
    const { r, p, w } = await closedAndMerged();
    await ok(p.runIn(w, "task", "reopen", "001/1.1", "a fault"));
    await ok(start(p, w, "001/1.1"));
    put(r.top, ".ctx/evidence/001/1.1.json", proof("001/1.1", { at: "2026-01-01T00:00:00Z", verified_at: "2999-01-01T00:00:00Z" }));
    await refused(start(p, r.top, "001/2.1"), "shares src/x.ts with 001/1");
  });

  test("SCN-LOOP-038-5 an older start there holds nothing", async () => {
    const { r, p, w } = await closedAndMerged();
    put(w, ".ctx/current.json", JSON.stringify({ task: "001/1.1", started_at: "2026-01-01T00:00:00.000Z" }));
    await ok(start(p, r.top, "001/2.1"));
  });

  test("SCN-LOOP-038-5 a change that is archived here holds nothing", async () => {
    const { r, p, w } = make();
    change(r.top, lane(1, null, line("1.1", "src/red.ts")), "002-b");
    await ok(start(p, w, "001/1.1"));
    put(r.top, "openspec/changes/archive/.keep", "");
    renameSync(join(r.top, "openspec/changes/001-a"), join(r.top, "openspec/changes/archive/2026-01-01-001-a"));
    await ok(start(p, r.top, "002/1.1"));
  });
});

test("SCN-LOOP-038-6 a change that is not here, with two plans of it", async () => {
  const { r, p, w } = make(null);
  const w2 = tree(r, "w2");
  change(w, lane(1, null, line("1.1", "src/red.ts")));
  change(w2, plan("src/red.ts", "src/blue.ts"));
  await ok(start(p, w2, "001/2.1"));
  change(r.top, [lane(1, null, line("1.1", "src/blue.ts")), lane(2, "none", line("2.1", "src/red.ts"))].join("\n"), "002-b");
  await refused(start(p, r.top, "002/1.1"), "shares src/blue.ts with 001/2", `worktree ${w2}`);
  await ok(start(p, r.top, "002/2.1"));
});
