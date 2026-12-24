// Covers: REQ-LOOP-034, REQ-TASK-001, REQ-TASK-014, SCN-LOOP-034-1, SCN-LOOP-034-2, SCN-LOOP-034-3, SCN-LOOP-034-4, SCN-LOOP-034-5, SCN-LOOP-034-6, SCN-LOOP-034-7, SCN-LOOP-034-8, SCN-LOOP-034-9, SCN-TASK-014-6, SCN-TASK-001-4, SCN-TASK-014-5
import { rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { COVERS, planFiles, Project } from "../helpers.ts";
import { breakBlob, git, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const dirOf = (change: string): string => `openspec/changes/${change}`;
const VERIFY = "test -f README.md";
const line = (num: string, path: string, box = " ", verify = VERIFY): string => `- [${box}] ${num} Edit \`${path}\` [REQ-SEA-001] Verify: \`${verify}\``;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");
/** lane 1 is closed, lanes 2 and 3 are free, lane 4 waits for both */
const PLAN = [
  lane(1, null, line("1.1", "src/one.ts", "x")),
  lane(2, "1", line("2.1", "src/two.ts")),
  lane(3, "1", line("3.1", "src/three.ts"), line("3.2", "src/three.ts")),
  lane(4, null, line("4.1", "src/four.ts")),
].join("\n");

interface Made {
  r: Repo;
  p: Project;
  w: string;
}

function approve(root: string, change: string, verdict = "approved"): void {
  put(root, `.ctx/questions/1-${change.slice(0, 3)}abc.json`, JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: change, text: "plan?", status: "resolved", stage: "plan", verdict }));
}

function change(root: string, name: string, tasks: string, approved = true): void {
  planFiles({ write: (rel, t) => put(root, rel, t) }, name);
  put(root, `${dirOf(name)}/tasks.md`, tasks);
  if (approved) approve(root, name);
}

const closeEvidence = (root: string, num: string, key = "001"): void => put(root, `.ctx/evidence/${key}/${num}.json`, JSON.stringify({ at: "2026-02-01T00:00:00Z", kind: "command" }));
const current = (root: string, task: string): void => put(root, ".ctx/current.json", JSON.stringify({ task }));
/** a repo with one commit and a second worktree `w` */
function make(setup: (root: string) => void): Made {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n");
  setup(r.top);
  r.commit();
  const w = join(r.tmp, "w");
  git(r.top, "worktree", "add", "-q", "-b", "w", w);
  return { r, p, w };
}

const one = (tasks = PLAN, approved = true): Made => make((root) => {
  change(root, "001-a", tasks, approved);
  closeEvidence(root, "1.1");
});

async function next(p: Project, root: string, ...args: string[]): Promise<Record<string, unknown>> {
  const res = await p.runIn(root, "next", "--json", ...args);
  expect(res.code, res.err).toBe(0);
  return JSON.parse(res.out) as Record<string, unknown>;
}

/** SCN-LOOP-034-6 next returns start, and task start of that task passes */
async function starts(p: Project, root: string, task: string): Promise<Record<string, unknown>> {
  const d = await next(p, root);
  expect(d, JSON.stringify(d)).toMatchObject({ action: "start", state: "task_open", task });
  const res = await p.runIn(root, "task", "start", task);
  expect(res.code, res.err).toBe(0);
  return d;
}

describe("next picks a free lane", () => {
  test("SCN-LOOP-034-1 the other worktree runs lane 2", async () => {
    const { r, p, w } = one();
    current(w, "001/2.1");
    await starts(p, r.top, "001/3.1");
  });

  test("SCN-LOOP-034-2 a lane with a task closed here comes first", async () => {
    const { r, p } = one(PLAN.replace("- [ ] 3.1", "- [x] 3.1"));
    closeEvidence(r.top, "3.1");
    await starts(p, r.top, "001/3.2");
  });

  test("SCN-LOOP-034-3 nothing free names the worktree and the merge", async () => {
    const { r, p, w } = one();
    current(w, "001/2.1");
    r.branch("b3", {
      [`${dirOf("001-a")}/tasks.md`]: PLAN.replace("- [ ] 3.1", "- [x] 3.1").replace("- [ ] 3.2", "- [x] 3.2"),
      ".ctx/evidence/001/3.1.json": '{"at":"2026-02-01T00:00:00Z"}',
      ".ctx/evidence/001/3.2.json": '{"at":"2026-02-01T00:00:00Z"}',
    });
    const d = await next(p, r.top);
    expect(d).toMatchObject({ action: "stop", state: "lanes_busy", task: null, command: null, tasks: [] });
    const reason = String(d.reason);
    expect(reason).toContain(`001/2 runs in worktree ${w}`);
    expect(reason).toContain("git merge b3");
    expect(reason.lastIndexOf("specctx next")).toBeGreaterThan(reason.indexOf("git merge b3"));
    const t = await p.runIn(r.top, "task", "next");
    expect(t).toMatchObject({ code: 1, out: `${reason}\n` });
  });

  test("SCN-LOOP-034-4 the next approved change", async () => {
    const made = (with004: boolean): Made => make((root) => {
      change(root, "002-b", lane(1, null, line("1.1", "src/b.ts", "x"), line("1.2", "src/b.ts")));
      closeEvidence(root, "1.1", "002");
      change(root, "003-c", lane(1, null, line("1.1", "src/c.ts")), false);
      if (with004) change(root, "004-d", lane(1, null, line("1.1", "src/d.ts")));
    });
    const { r, p, w } = made(true);
    current(w, "002/1.2");
    expect(await next(p, r.top, "--change", "002")).toMatchObject({ action: "stop", state: "lanes_busy", change: "002-b" });
    expect((await p.runIn(r.top, "task", "next")).out.split("  ")[0]).toBe("004/1.1");
    current(r.top, "002/1.1");
    await starts(p, r.top, "004/1.1");

    const two = made(false);
    current(two.w, "002/1.2");
    const d = await next(two.p, two.r.top);
    expect(d).toMatchObject({ state: "lanes_busy", change: "002-b" });
    expect(String(d.reason)).toContain("003 waits for its plan approval");
  });

  test("SCN-LOOP-034-4 the change of the current task comes first", async () => {
    const { r, p } = make((root) => {
      change(root, "002-b", lane(1, null, line("1.1", "src/b.ts")));
      change(root, "004-d", lane(1, null, line("1.1", "src/d.ts", "x"), line("1.2", "src/d.ts")));
      closeEvidence(root, "1.1", "004");
    });
    current(r.top, "004/1.1");
    await starts(p, r.top, "004/1.2");
  });

  test("SCN-LOOP-034-5 one worktree and no label keeps the old pick", async () => {
    // a reopen in lane 1 while lane 2 is half done
    const reopen = one([
      lane(1, null, line("1.1", "src/one.ts")),
      lane(2, null, line("2.1", "src/two.ts", "x"), line("2.2", "src/two.ts")),
    ].join("\n"));
    closeEvidence(reopen.r.top, "2.1");
    await starts(reopen.p, reopen.r.top, "001/1.1");

    // tasks with no heading, and groups that are not in one block
    const bare = one([line("1.1", "src/one.ts", "x"), line("2.1", "src/two.ts"), line("1.2", "src/one.ts"), ""].join("\n"));
    await starts(bare.p, bare.r.top, "001/2.1");

    // a baselined tick with no evidence
    const based = one([lane(1, null, "- [x] 1.1 Edit `src/one.ts` [REQ-SEA-001]"), lane(2, null, line("2.1", "src/two.ts"))].join("\n"));
    put(based.r.top, ".ctx/baseline.json", JSON.stringify(["task-without-verify 001/1.1"]));
    await starts(based.p, based.r.top, "001/2.1");
  });

  test("SCN-LOOP-034-7 the human stops stay", async () => {
    const none = one(PLAN.replace("- [x] 1.1", "- [ ] 1.1"), false);
    current(none.w, "001/1.1");
    expect(await next(none.p, none.r.top)).toMatchObject({ action: "ask", state: "plan_stop" });

    const rejected = one();
    current(rejected.w, "001/2.1");
    approve(rejected.r.top, "001-a", "rejected");
    expect(await next(rejected.p, rejected.r.top)).toMatchObject({ action: "ask", state: "plan_stop" });

    const asked = one();
    current(asked.w, "001/2.1");
    put(asked.r.top, ".ctx/questions/2-aaaaaa.json", JSON.stringify({ n: 2, asked_at: "2026-01-02T00:00:00Z", task: "001-a", text: "which?", status: "open" }));
    expect(await next(asked.p, asked.r.top)).toMatchObject({ action: "ask", state: "question_open" });
  });

  test("SCN-LOOP-034-9 a shared file is in the reason", async () => {
    const { r, p, w } = one([
      lane(1, null, line("1.1", "src/one.ts", "x")),
      lane(2, "1", line("2.1", "src/two.ts")),
      lane(3, "1", line("3.1", "src/two.ts")),
    ].join("\n"));
    current(w, "001/2.1");
    const d = await next(p, r.top);
    expect(d.state).toBe("lanes_busy");
    expect(String(d.reason)).toContain("Lane 001/3 shares src/two.ts with 001/2.");
    expect(String(d.reason)).toContain(`Lane 001/2 runs in worktree ${w}.`);
  });

  test("SCN-LOOP-034-8 a plan that nobody committed", async () => {
    const { r, p, w } = make(() => {});
    change(r.top, "001-a", PLAN);
    const d = await next(p, w);
    expect(d).toMatchObject({ action: "plan", state: "no_change", change: null, human: true });
    expect(d.reason).toBe(`no active change here. worktree ${r.top} has 001-a. To build it here, commit it there and merge that branch here.`);
    // an old branch with a change says nothing about this worktree
    rmSync(join(r.top, "openspec/changes"), { recursive: true });
    r.branch("old", { [`${dirOf("002-b")}/tasks.md`]: PLAN });
    expect((await next(p, w)).reason).toBe("no active change");
  });

  test("SCN-LOOP-034-5 with no git, and with a branch that git cannot read", async () => {
    const p = new Project(null);
    cleanups.push(() => p.cleanup());
    p.write("openspec/config.yaml", "schema: spec-driven\n");
    p.write("openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
    p.write("README.md", "x\n");
    change(p.root, "001-a", PLAN);
    closeEvidence(p.root, "1.1");
    await starts(p, p.root, "001/2.1");

    const broken = one();
    broken.r.branch("old", { [`${dirOf("001-a")}/tasks.md`]: PLAN.replace("- [ ] 2.1", "- [x] 2.1") });
    breakBlob(broken.r.top, "old", `${dirOf("001-a")}/tasks.md`);
    const d = await next(broken.p, broken.r.top);
    expect(d).toMatchObject({ action: "start", task: "001/2.1" });
    expect(String(d.reason)).toContain("cannot read");
  });
});

describe("task next", () => {
  test("SCN-TASK-001-4 the only open lane runs elsewhere", async () => {
    const { r, p, w } = one([lane(1, null, line("1.1", "src/one.ts", "x")), lane(2, null, line("2.1", "src/two.ts"))].join("\n"));
    current(w, "001/2.1");
    const d = await next(p, r.top);
    expect(d.state).toBe("lanes_busy");
    expect(String(d.reason)).toContain(`worktree ${w}`);
    expect(await p.runIn(r.top, "task", "next")).toMatchObject({ code: 1, out: `${String(d.reason)}\n` });
    expect((await p.runIn(r.top, "task", "next", "--json")).out).toBe("null\n");
  });
});

describe("a hand tick with a weak oracle", () => {
  test("SCN-TASK-014-6 the reason of a started task says what to cover", async () => {
    const { r, p } = one([lane(1, null, line("1.1", "src/one.ts", "x")), lane(2, null, line("2.1", "src/two.ts", " ", "test -f tests/b.test.ts"))].join("\n"));
    put(r.top, "tests/b.test.ts", `// ${COVERS}REQ-ZZZ-001\n`);
    current(r.top, "001/2.1");
    const d = await next(p, r.top);
    expect(d).toMatchObject({ action: "work", state: "task_started" });
    expect(String(d.reason)).toContain("task done refuses until a test file in the Verify covers REQ-SEA-001");
    put(r.top, "tests/b.test.ts", `// ${COVERS}REQ-SEA-001\n`);
    expect((await next(p, r.top)).reason).toBeNull();
  });

  test("SCN-TASK-014-5 next reopens it and never says task done", async () => {
    const { r, p } = one([
      lane(1, null, line("1.1", "src/one.ts", "x")),
      lane(2, null, line("2.1", "src/two.ts", "x", "test -f tests/b.test.ts"), line("2.2", "src/two.ts")),
    ].join("\n"));
    put(r.top, "tests/b.test.ts", `// ${COVERS}REQ-ZZZ-001\n`);
    const d = await next(p, r.top);
    expect(d).toMatchObject({ action: "repair", state: "oracle_missing", task: "001/2.1", human: false });
    expect(d.command).toBe('specctx task reopen 001/2.1 "verify-misses-req: REQ-SEA-001"');
    expect((await p.runIn(r.top, "task", "reopen", "001/2.1", "verify-misses-req: REQ-SEA-001")).code).toBe(0);
    await starts(p, r.top, "001/2.1");

    put(r.top, `${dirOf("001-a")}/tasks.md`, [
      lane(1, null, line("1.1", "src/one.ts", "x")),
      lane(2, null, line("2.1", "src/two.ts", "x", "test -f tests/b.test.ts"), line("2.2", "src/two.ts")),
    ].join("\n"));
    put(r.top, ".ctx/baseline.json", JSON.stringify(["verify-misses-req 001/2.1"]));
    expect(await next(p, r.top)).toMatchObject({ action: "repair", state: "done_without_evidence", command: "specctx task done 001/2.1" });
  });
});
