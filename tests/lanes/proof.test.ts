// Covers: REQ-LOOP-027, REQ-LOOP-031, REQ-LOOP-040, SCN-LOOP-027-4, SCN-LOOP-027-5, SCN-LOOP-027-6, SCN-LOOP-031-8, SCN-LOOP-040-1, SCN-LOOP-040-2, SCN-LOOP-040-3, SCN-LOOP-040-4
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { COVERS, planFiles, Project } from "../helpers.ts";
import { git, proof, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const line = (num: string, path: string, box = " ", verify = " Verify: `test -f README.md`"): string => `- [${box}] ${num} Edit \`${path}\` [REQ-SEA-001]${verify}`;
const lane = (n: number, after: string | null, ...tasks: string[]): string => [`## ${n}. Lane ${n}`, "", ...(after ? [`After: ${after}`, ""] : []), ...tasks, ""].join("\n");
const EVIDENCE = ".ctx/evidence/002/1.1.json";
const REPAIR = (id: string): string => `specctx task reopen ${id} "evidence-invalid" && specctx task done ${id}`;
/** the two ways of SCN-LOOP-031-8 and SCN-LOOP-040-3 */
const BROKEN: [string, (id: string) => string][] = [
  ["not JSON", () => "{broken"],
  ["exit 1", (id) => proof(id, { verify: { command: "test -f README.md", exit: 1 } })],
];

function change(root: string, name: string, tasks: string): void {
  planFiles({ write: (rel, t) => put(root, rel, t) }, name);
  put(root, `openspec/changes/${name}/tasks.md`, tasks);
  put(root, `.ctx/questions/1-${name.slice(0, 3)}abc.json`, JSON.stringify({ n: 1, asked_at: "2026-01-01T00:00:00Z", task: name, text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
}

function make(plans: Record<string, string>, files: Record<string, string> = {}): { r: Repo; p: Project } {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n");
  for (const [name, tasks] of Object.entries(plans)) change(r.top, name, tasks);
  for (const [rel, text] of Object.entries(files)) put(r.top, rel, text);
  r.commit();
  return { r, p };
}

async function next(p: Project, root: string, ...args: string[]): Promise<Record<string, unknown>> {
  const res = await p.runIn(root, "next", "--json", ...args);
  expect(res.code, res.err).toBe(0);
  return JSON.parse(res.out) as Record<string, unknown>;
}

describe("an item of another change needs proof", () => {
  const waits = { "001-a": lane(1, "002", line("1.1", "src/a.ts")), "002-b": lane(1, null, line("1.1", "src/b.ts", "x")) };

  test("SCN-LOOP-040-1 SCN-LOOP-040-2 a tick with no evidence waits, and the repair frees it", async () => {
    const { r, p } = make(waits);
    const d = await next(p, r.top, "--change", "001");
    expect(d).toMatchObject({ action: "stop", state: "lanes_busy" });
    expect(d.reason).toBe("no free lane in 001-a. Lane 001/1 waits for 002/1.1, which has no valid evidence here. Run specctx next --change 002.");
    expect(await next(p, r.top)).toMatchObject({ action: "repair", state: "done_without_evidence", task: "002/1.1" });
    const lanes = await p.runIn(r.top, "lanes");
    expect(lanes.out).toContain("waits for 002/1.1, which has no valid evidence here");

    expect((await p.runIn(r.top, "task", "done", "002/1.1")).code).toBe(0);
    expect(await next(p, r.top)).toMatchObject({ action: "start", task: "001/1.1" });
  });

  test("an item that names one lane reads this lane only", async () => {
    const { r, p } = make({
      "001-a": lane(1, "002/1", line("1.1", "src/a.ts")),
      "002-b": [lane(1, null, line("1.1", "src/b.ts", "x")), lane(2, null, line("2.1", "src/c.ts", "x"))].join("\n"),
    }, { [EVIDENCE]: proof("002/1.1") });
    expect(await next(p, r.top, "--change", "001")).toMatchObject({ action: "start", task: "001/1.1" });
  });

  for (const [name, text] of BROKEN) {
    test(`SCN-LOOP-040-3 evidence with ${name} waits`, async () => {
      const { r, p } = make(waits, { [EVIDENCE]: text("002/1.1") });
      const d = await next(p, r.top, "--change", "001");
      expect(d).toMatchObject({ action: "stop", state: "lanes_busy" });
      expect(d.reason).toContain("waits for 002/1.1, which has no valid evidence here");
      expect(await next(p, r.top)).toMatchObject({ action: "repair", state: "evidence_invalid", command: REPAIR("002/1.1") });
    });
  }

  test("SCN-LOOP-040-4 a task with no Verify command needs the tick only", async () => {
    const { r, p } = make({ ...waits, "002-b": lane(1, null, line("1.1", "src/b.ts", "x", "")) });
    const start = await p.runIn(r.top, "lanes", "--json");
    const rows = JSON.parse(start.out) as { id: string; state: string }[];
    expect(rows.find((l) => l.id === "001/1")!.state).toBe("ready");
  });

  test("an agent that waits for the proof counts in merge_first", async () => {
    const { r, p } = make({
      "001-a": [lane(1, "002", line("1.1", "src/a.ts")), lane(2, "002", line("2.1", "src/c.ts"))].join("\n"),
      "002-b": lane(1, null, line("1.1", "src/b.ts", "x")),
    });
    const w = join(r.tmp, "w");
    git(r.top, "worktree", "add", "-q", "-b", "w", w);
    const run = (signals: string[]): string => JSON.stringify({ at: "2026-02-02T10:00:00.000Z", cmd: "next", exit: 0, ms: 1, signals, v: 1, version: "0" }) + "\n";
    put(w, ".ctx/local/runs.jsonl", run(["no-free-lane"]));
    put(r.top, ".ctx/local/runs.jsonl", run([]));
    put(r.top, EVIDENCE, proof("002/1.1"));
    r.commit();
    const journal = process.env.SPECCTX_JOURNAL;
    process.env.SPECCTX_JOURNAL = "1";
    try {
      expect(await next(p, r.top, "--change", "001")).toMatchObject({ action: "stop", state: "merge_first" });
    } finally {
      if (journal === undefined) delete process.env.SPECCTX_JOURNAL;
      else process.env.SPECCTX_JOURNAL = journal;
    }
  });
});

describe("proof on another branch", () => {
  for (const [name, text] of BROKEN) {
    test(`SCN-LOOP-031-8 evidence with ${name} holds no lane`, async () => {
      const plan = [lane(1, null, line("1.1", "src/a.ts")), lane(2, "none", line("2.1", "src/b.ts"))].join("\n");
      const { r, p } = make({ "001-a": plan });
      r.branch("w", { "openspec/changes/001-a/tasks.md": plan.replace("- [ ] 2.1", "- [x] 2.1").replace("- [ ] 1.1", "- [x] 1.1"), ".ctx/evidence/001/1.1.json": text("001/1.1"), ".ctx/evidence/001/2.1.json": text("001/2.1") });
      expect(await next(p, r.top)).toMatchObject({ action: "start", task: "001/1.1" });
      expect((await p.runIn(r.top, "lanes")).out).not.toContain("branch w");
    });
  }
});

describe("the repair of broken evidence", () => {
  test("SCN-LOOP-027-4 it comes before a lane, so two changes never wait for each other", async () => {
    const { r, p } = make({
      "001-a": lane(1, "002/1", line("1.1", "src/a.ts")),
      "002-b": [lane(1, null, line("1.1", "src/b.ts", "x")), lane(2, "1, 001", line("2.1", "src/c.ts"))].join("\n"),
    }, { [EVIDENCE]: "{broken" });
    const repair = { action: "repair", state: "evidence_invalid", task: "002/1.1", command: REPAIR("002/1.1") };
    expect(await next(p, r.top)).toMatchObject(repair);
    expect(await next(p, r.top, "--change", "002")).toMatchObject(repair);
  });

  const two = [lane(1, null, line("1.1", "src/a.ts", "x")), lane(2, null, line("2.1", "src/b.ts"), line("2.2", "src/b.ts"))].join("\n");

  test("SCN-LOOP-027-5 the current task comes first and keeps its diff base", async () => {
    const { r, p } = make({ "001-a": two }, { ".ctx/evidence/001/1.1.json": proof("001/1.1") });
    expect((await p.runIn(r.top, "task", "start", "001/2.1")).code).toBe(0);
    put(r.top, ".ctx/evidence/001/1.1.json", "{broken");
    expect(await next(p, r.top)).toMatchObject({ action: "work", task: "001/2.1" });
    const done = await p.runIn(r.top, "task", "done", "001/2.1");
    expect([done.code, done.err.includes("no diff base")]).toEqual([0, false]);
    expect(await next(p, r.top)).toMatchObject({ action: "repair", state: "evidence_invalid", task: "001/1.1" });
  });

  test("SCN-LOOP-027-6 with a Verify that misses the requirement, the repair is the reopen alone", async () => {
    const weak = two.replace("Verify: `test -f README.md`", "Verify: `bun test tests/a.test.ts`");
    const { r, p } = make({ "001-a": weak }, { ".ctx/evidence/001/1.1.json": "{broken", "tests/a.test.ts": `// ${COVERS}REQ-SEA-002\n` });
    const d = await next(p, r.top);
    expect(d).toMatchObject({ action: "repair", state: "oracle_missing", task: "001/1.1" });
    expect(d.command).not.toContain("task done");
    expect(existsSync(join(r.top, ".ctx/evidence/001/1.1.json"))).toBe(true);
    expect(readFileSync(join(r.top, "openspec/changes/001-a/tasks.md"), "utf8")).toBe(weak);
  });
});
