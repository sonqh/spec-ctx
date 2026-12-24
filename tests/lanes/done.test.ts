// Covers: REQ-LOOP-039, SCN-LOOP-039-1, SCN-LOOP-039-2, SCN-LOOP-039-3, SCN-LOOP-039-4
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { planFiles, Project } from "../helpers.ts";
import { git, proof, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const TASKS = "openspec/changes/001-a/tasks.md";
const line = (num: string, verify = " Verify: `test -f README.md`", path = "src/x.ts"): string => `- [ ] ${num} Edit \`${path}\` [REQ-SEA-001]${verify}`;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");

interface Made {
  r: Repo;
  p: Project;
  w: string;
}

function make(tasks: string, files: Record<string, string> = {}): Made {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n");
  planFiles({ write: (rel, t) => put(r.top, rel, t) }, "001-a");
  put(r.top, TASKS, tasks);
  put(r.top, ".ctx/questions/1-001abc.json", JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: "001-a", text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
  for (const [rel, text] of Object.entries(files)) put(r.top, rel, text);
  r.commit();
  const w = join(r.tmp, "w");
  git(r.top, "worktree", "add", "-q", "-b", "w", w);
  return { r, p, w };
}

const evidence = (num: string): string => `.ctx/evidence/001/${num}.json`;
/** the task is open here and nothing proves it */
function open(root: string, num: string): void {
  expect(readFileSync(join(root, TASKS), "utf8")).toContain(`- [ ] ${num} `);
  expect(existsSync(join(root, evidence(num)))).toBe(false);
}

for (const [name, verify, args] of [["with a Verify command", " Verify: `touch ran`", []], ["with --manual", "", ["--manual", "seen"]]] as const) {
  test(`SCN-LOOP-039-1 a task that another worktree runs, ${name}`, async () => {
    const { r, p, w } = make(lane(1, null, line("1.1", verify)));
    expect((await p.runIn(r.top, "task", "start", "001/1.1")).code).toBe(0);
    const res = await p.runIn(w, "task", "done", "001/1.1", ...args);
    expect(res.code).toBe(1);
    expect(res.err).toContain(`specctx: task 001/1.1 does not close here. This place has it: worktree ${r.top}.`);
    expect(res.err).toContain("specctx task start 001/1.1 --here");
    open(w, "1.1");
    expect(existsSync(join(w, "ran"))).toBe(false);
    expect((await p.runIn(r.top, "task", "done", "001/1.1", ...args)).code).toBe(0);
    // closed there now, so it still does not close here
    expect((await p.runIn(w, "task", "done", "001/1.1", ...args)).code).toBe(1);
    // the one way to take it over
    expect((await p.runIn(w, "task", "start", "001/1.1", "--here")).code).toBe(0);
    expect((await p.runIn(w, "task", "done", "001/1.1", ...args)).code).toBe(0);
  });
}

test("SCN-LOOP-039-2 no other holder and no start", async () => {
  const { r, p, w } = make(lane(1, null, line("1.1"), line("1.2")));
  expect((await p.runIn(w, "task", "start", "001/1.2")).code).toBe(0);
  // the other worktree runs another task of the lane, and this one is free
  expect((await p.runIn(r.top, "task", "done", "001/1.1")).code).toBe(0);
});

test("SCN-LOOP-039-3 a start there during the Verify run here", async () => {
  const { r, p, w } = make("");
  put(r.top, TASKS, lane(1, null, line("1.1", ` Verify: \`cp current.txt ${join(w, ".ctx/current.json")}\``)));
  put(w, TASKS, readFileSync(join(r.top, TASKS), "utf8"));
  writeFileSync(join(r.top, "current.txt"), JSON.stringify({ task: "001/1.1", started_at: "2026-02-01T00:00:00.000Z" }));
  const res = await p.runIn(r.top, "task", "done", "001/1.1");
  expect(res.code).toBe(1);
  expect(res.err).toContain(`This place has it: worktree ${w}.`);
  open(r.top, "1.1");
});

test("SCN-LOOP-039-4 the printed repair passes while another worktree shares the file", async () => {
  const text = [lane(1, null, line("1.1").replace("[ ]", "[x]")), lane(2, null, line("2.1"))].join("\n");
  const { r, p, w } = make(text, { [evidence("1.1")]: proof("001/1.1") });
  expect((await p.runIn(w, "task", "start", "001/2.1")).code).toBe(0);
  put(r.top, evidence("1.1"), "{broken");
  const d = JSON.parse((await p.runIn(r.top, "next", "--json")).out) as { command: string };
  expect(d.command).toBe('specctx task reopen 001/1.1 "evidence-invalid" && specctx task done 001/1.1');
  expect((await p.runIn(r.top, "task", "reopen", "001/1.1", "evidence-invalid")).code).toBe(0);
  const done = await p.runIn(r.top, "task", "done", "001/1.1");
  expect(done.code, done.err).toBe(0);
  expect(JSON.parse(readFileSync(join(r.top, evidence("1.1")), "utf8"))).toMatchObject({ verify: { exit: 0 } });
});

test("a task ticked by hand gets its repair while another worktree has it", async () => {
  const { r, p, w } = make(lane(1, null, line("1.1")));
  expect((await p.runIn(w, "task", "start", "001/1.1")).code).toBe(0);
  put(r.top, TASKS, readFileSync(join(r.top, TASKS), "utf8").replace("[ ]", "[x]"));
  expect((await p.runIn(r.top, "task", "done", "001/1.1")).code).toBe(0);
});
