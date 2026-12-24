// Covers: REQ-HND-007, REQ-HND-008, SCN-HND-007-1, SCN-HND-007-2, SCN-HND-008-3
// Two real worktrees of one clone, driven through the CLI, then one git merge.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { cleanEnv, Project } from "../helpers.ts";

let p: Project;
beforeEach(() => {
  delete process.env.SPECCTX_RERUN;
});
afterEach(() => p?.cleanup());

const OLD = [1, 2, 3].map((n) => ({ n, asked_at: "2026-10-28", task: "none", text: `old ${n}?`, status: "resolved", answer: "yes", resolved_at: "2026-10-28" }));

function git(cwd: string, ...args: string[]): { status: number | null; out: string } {
  const r = spawnSync("git", args, { cwd, env: cleanEnv(), encoding: "utf8" });
  return { status: r.status, out: r.stdout + r.stderr };
}

function must(cwd: string, ...args: string[]): string {
  const r = git(cwd, ...args);
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.out}`);
  return r.out;
}

async function ok(cwd: string, ...args: string[]): Promise<string> {
  const r = await p.runIn(cwd, ...args);
  expect(r.code, `${args.join(" ")}: ${r.err}${r.out}`).toBe(0);
  return r.out;
}

/** A project from `init` with one commit, and two worktrees of it on their own branches. */
async function clone(old: boolean): Promise<{ a: string; b: string }> {
  p = new Project(null);
  await ok(p.root, "init");
  p.write("spec-ctx.toml", p.read("spec-ctx.toml").replace(/^commit = .*$/m, 'commit = "task"'));
  if (old) p.write(".ctx/questions.json", JSON.stringify(OLD, null, 2) + "\n");
  must(p.root, "init", "-q", "-b", "main");
  for (const [k, v] of [["user.email", "t@example.com"], ["user.name", "T"], ["core.hooksPath", "/dev/null"], ["commit.gpgsign", "false"]]) must(p.root, "config", k!, v!);
  must(p.root, "add", "-A");
  must(p.root, "commit", "-q", "-m", "base");
  const at = (n: string): string => join(p.root, "..", n);
  for (const n of ["a", "b"]) must(p.root, "worktree", "add", "-q", "-b", n, at(n));
  return { a: at("a"), b: at("b") };
}

/** The open question number that `handoff ask` printed. */
const asked = (out: string): string => /open question (\S+) added/.exec(out)![1]!;

/** Create the change and write its plan with the next free IDs. Nothing is committed. */
async function plan(cwd: string, change: string): Promise<string> {
  const w = (rel: string, text: string): void => p.write(join("..", cwd.endsWith("a") ? "a" : "b", rel), text);
  await ok(cwd, "new", "change", change);
  const dir = `openspec/changes/${change}`;
  const cap = `cap-${change}`;
  w(`${dir}/proposal.md`, `## Why\n\nThe project needs ${change}.\n\n## What Changes\n\n- Add it.\n`);
  w(`${dir}/design.md`, "## Decisions\n\n- D1 Keep it small.\n");
  const req = (await ok(cwd, "id", "new", "REQ", "SEA")).trim();
  const head = `## Purpose\n\nThis capability shows how ${change} works in a merged project.\n\n## ADDED Requirements\n\n### Requirement: ${req} Row of ${change}\nThe system SHALL show a row.\n\n`;
  w(`${dir}/specs/${cap}/spec.md`, head);
  const scn = (await ok(cwd, "id", "new", "SCN", "SEA", "--for", req)).trim();
  w(`${dir}/specs/${cap}/spec.md`, `${head}#### Scenario: ${scn} Row\n- **WHEN** the page opens\n- **THEN** the row shows\n`);
  w(`${dir}/tasks.md`, `- [ ] 1.1 Write \`src/${change}.ts\`. [${req}] Verify: \`node -e 0\`\n`);
  return req;
}

/** From the plan stop to the handoff of one session. */
async function build(cwd: string, change: string): Promise<void> {
  const key = change.slice(0, 3);
  const n = asked(await ok(cwd, "handoff", "ask", "--change", change, "--plan", `plan ready for ${change}?`));
  await ok(cwd, "handoff", "resolve", n, "--approve", "yes");
  await ok(cwd, "handoff", "write");
  const out = await ok(cwd, "commit", "plan", change);
  // SCN-HND-008-3 the ignored handoff is in no commit and in no left out line. The questions are in the commit.
  expect(out).not.toContain("handoff.md");
  const files = must(cwd, "show", "--name-only", "--format=", "HEAD").split("\n");
  expect(files).not.toContain(".ctx/handoff.md");
  expect(files.some((f) => f.startsWith(".ctx/questions/"))).toBe(true);
  await ok(cwd, "task", "start", `${key}/1.1`);
  p.write(join("..", cwd.endsWith("a") ? "a" : "b", `src/${change}.ts`), "export const x = 1;\n");
  await ok(cwd, "task", "done", `${key}/1.1`);
  await ok(cwd, "handoff", "ask", `What about ${change}?`);
  await ok(cwd, "handoff", "write");
  must(cwd, "add", "-A");
  must(cwd, "commit", "-q", "-m", `session ${change}`);
}

async function both(old: boolean): Promise<string> {
  const { a, b } = await clone(old);
  const reqA = await plan(a, "001-search");
  // the number and the ID of the other worktree are taken, although nothing there is committed
  const taken = await p.runIn(b, "new", "change", "001-export");
  expect(taken.code).toBe(1);
  expect(taken.err).toContain("002");
  const reqB = await plan(b, "002-export");
  expect([reqA, reqB]).toEqual(["REQ-SEA-001", "REQ-SEA-002"]);
  await build(a, "001-search");
  await build(b, "002-export");
  const m = git(a, "merge", "-q", "--no-edit", "b");
  expect(must(a, "diff", "--name-only", "--diff-filter=U")).toBe("");
  expect(m.status, m.out).toBe(0);
  const check = await p.runIn(a, "check", "--json");
  for (const rule of ["duplicate-id", "duplicate-change-key", "duplicate-task-id"]) expect(check.out).not.toContain(rule);
  expect(check.out).toContain("{");
  const open = (JSON.parse(await ok(a, "status", "--json")) as { open_questions: string[] }).open_questions;
  expect(open).toHaveLength(2);
  expect(open.join("\n")).toContain("What about 001-search?");
  expect(open.join("\n")).toContain("What about 002-export?");
  return a;
}

describe("two branches of one project merge", () => {
  test("SCN-HND-007-1 two worktrees plan, build, ask, and hand off with no conflict", async () => {
    const a = await both(false);
    expect(existsSync(join(a, ".ctx/questions.json"))).toBe(false);
    expect(readdirSync(join(a, ".ctx/questions"))).toHaveLength(4);
  });

  test("SCN-HND-007-2 a project with old questions keeps the bytes of its file", async () => {
    const a = await both(true);
    expect(readFileSync(join(a, ".ctx/questions.json"), "utf8")).toBe(JSON.stringify(OLD, null, 2) + "\n");
  });
});
