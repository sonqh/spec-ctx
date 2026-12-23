// Covers: REQ-LEARN-011, SCN-LEARN-011-1, SCN-LEARN-011-2, SCN-LEARN-011-3, SCN-LEARN-010-1, REQ-LOOP-034
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { writeLesson } from "../../src/learn/records.ts";
import { lintSte } from "../../src/lint/ste.ts";
import { git, put, repo, type Repo } from "../git/repo.ts";
import { planFiles, Project } from "../helpers.ts";

// An open proposal starts the next change (096/D11). `learn propose` is lane 6, so the proposals come from the function that it calls.

let r: Repo;
let p: Project;
let clock = 0;
const oldNow = process.env.SPECCTX_NOW;
const TASKS = "# Tasks\n\n## 1. Alpha\n\n- [ ] 1.1 Edit `src/a.ts`. [REQ-SEA-001] Verify: `test -f README.md`\n";
const NONE = { action: "plan", attempt: 0, change: null, command: "specctx new change <name>", human: true, max_attempts: 3, reason: "no active change", state: "no_change", task: null, tasks: [] };

const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());
const reasonOf = (key: string, fix: string): string =>
  `A request of the user comes first. With no request, plan proposal ${key} of 001-a: ${fix}. Put a short name for <name> in the command, and keep the key at its end.`;

beforeEach(() => {
  clock = 0;
  r = repo();
  p = new Project(null);
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/index.json\n");
  put(r.top, "openspec/changes/archive/2026-05-01-001-a/proposal.md", "## Why\n\nx\n");
  r.commit();
});
afterEach(() => {
  r.cleanup();
  p.cleanup();
  if (oldNow === undefined) delete process.env.SPECCTX_NOW;
  else process.env.SPECCTX_NOW = oldNow;
});

const propose = (text: string, change = "001-a"): string => {
  tick();
  return writeLesson(r.top, { kind: "propose", change, text, notes: [] }).key;
};
async function next(...args: string[]): Promise<Record<string, unknown>> {
  const res = await p.runIn(r.top, "next", "--json", ...args);
  expect(res.code, res.err).toBe(0);
  return JSON.parse(res.out) as Record<string, unknown>;
}
function worktree(): string {
  const w = join(r.tmp, "w");
  git(r.top, "worktree", "add", "-q", "-b", "w", w);
  return w;
}

describe("an open proposal starts the next change", () => {
  test("SCN-LEARN-011-1 the older proposal comes first, its change stops at the plan question, and then the other comes", async () => {
    expect(await next()).toEqual(NONE);
    const a = propose("check the paths.");
    const b = propose("shorten the help");
    const d = await next();
    expect(d).toEqual({ ...NONE, command: `specctx new change <name>-${a}`, human: false, reason: reasonOf(a, "check the paths"), state: "proposal_open" });
    expect(lintSte(String(d.reason)).findings.filter((f) => f.level === "advisory-free")).toEqual([]);

    const name = `002-check-paths-${a}`;
    const made = await p.runIn(r.top, ...String(d.command).replace("<name>", "002-check-paths").split(" ").slice(1));
    expect(made.code, made.err).toBe(0);
    expect(await next()).toMatchObject({ action: "plan", state: "planning", change: name });
    planFiles({ write: (rel, t) => put(r.top, rel, t) }, name);
    put(r.top, `openspec/changes/${name}/tasks.md`, TASKS);
    expect(await next()).toMatchObject({ action: "ask", state: "plan_stop", change: name, human: true });

    renameSync(join(r.top, "openspec/changes", name), join(r.top, "openspec/changes/archive", `2026-06-02-${name}`));
    expect(await next()).toMatchObject({ state: "proposal_open", command: `specctx new change <name>-${b}` });
  });

  test("SCN-LEARN-011-2 with an automatic archive the owner decides", async () => {
    put(r.top, "spec-ctx.toml", '[loop]\narchive = "auto"\n');
    const key = propose("check the paths");
    const d = await next();
    expect(d).toMatchObject({ action: "plan", state: "proposal_open", human: true, command: `specctx new change <name>-${key}` });
    expect(d.reason).toBe(`${reasonOf(key, "check the paths")} The owner must agree first, because [loop] archive is auto.`);
  });

  test("SCN-LEARN-011-3 a named change, and an active change in another worktree, come first", async () => {
    const key = propose("check the paths");
    expect(await next("--change", "new-name")).toEqual({ ...NONE, change: "new-name", command: "specctx new change new-name", reason: "no change new-name" });
    const w = worktree();
    put(w, "openspec/changes/003-x/tasks.md", TASKS);
    const busy = { ...NONE, reason: `no active change here. worktree ${w} has 003-x. To build it here, commit it there and merge that branch here.` };
    expect(await next()).toEqual(busy);
    // a change that is still in planning has no tasks.md
    rmSync(join(w, "openspec/changes/003-x/tasks.md"));
    expect(await next()).toEqual(busy);
    // archived here, the copy in the old worktree is done
    mkdirSync(join(r.top, "openspec/changes/archive/2026-06-01-003-x"));
    expect(await next()).toMatchObject({ state: "proposal_open", command: `specctx new change <name>-${key}` });
  });

  test("a proposal of a change that is not archived here waits", async () => {
    propose("check the paths", "004-other");
    expect(await next()).toEqual(NONE);
    const key = propose("shorten the help");
    expect(await next()).toMatchObject({ command: `specctx new change <name>-${key}` });
  });

  test("a dropped proposal does not come back", async () => {
    const key = propose("check the paths");
    expect((await p.runIn(r.top, "learn", "drop", key, "not worth it")).code).toBe(0);
    expect(await next()).toEqual(NONE);
  });

  test("a damaged lesson gives its line in the reason, with a proposal and with none", async () => {
    put(r.top, ".ctx/lessons/aaaaaa.json", "{");
    const line = ".ctx/lessons/aaaaaa.json does not hold a lesson.";
    expect(await next()).toEqual({ ...NONE, reason: `no active change. ${line}` });
    const key = propose("check the paths");
    expect((await next()).reason).toBe(`${reasonOf(key, "check the paths")} ${line}`);
  });
});
