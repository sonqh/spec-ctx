// Covers: REQ-LOOP-033, SCN-LOOP-033-1, SCN-LOOP-033-2, SCN-LOOP-033-3, SCN-LOOP-033-4, SCN-LOOP-033-5, SCN-LOOP-033-6, SCN-LOOP-033-7, SCN-LOOP-033-8, SCN-LOOP-033-9, SCN-LOOP-033-10, SCN-LOOP-033-11
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, planFiles, Project, REPO } from "../helpers.ts";
import { git, put, repo, type Repo } from "../git/repo.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

const A = "openspec/changes/001-a";
const CURRENT = ".ctx/current.json";
const line = (num: string, path: string, box = " "): string => `- [${box}] ${num} Edit \`${path}\` [REQ-SEA-001] Verify: \`test -f README.md\``;
const plan = (third = "src/three.ts"): string => [
  "## 1. One", "", line("1.1", "src/one.ts", "x"), "",
  "## 2. Two", "", "After: 1", "", line("2.1", "src/two.ts"), line("2.2", "src/two.ts"), "",
  "## 3. Three", "", "After: 1", "", line("3.1", third), "",
].join("\n");

function make(text = plan()): { r: Repo; p: Project; w: string } {
  const r = repo();
  const p = new Project(null);
  cleanups.push(r.cleanup, () => p.cleanup());
  put(r.top, "spec-ctx.toml", "");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, "openspec/specs/search/spec.md", "# search\n\n## Purpose\nSearch.\n\n## Requirements\n\n### Requirement: REQ-SEA-001 Find\nThe system SHALL find.\n\n#### Scenario: SCN-SEA-001-1 Found\n- **WHEN** a user searches\n- **THEN** the system finds\n");
  put(r.top, ".gitignore", ".ctx/current.json\n.ctx/index.json\n.ctx/local/\n");
  planFiles({ write: (rel, t) => put(r.top, rel, t) }, "001-a");
  put(r.top, `${A}/tasks.md`, text);
  put(r.top, ".ctx/evidence/001/1.1.json", JSON.stringify({ at: "2026-01-01T00:00:00Z", kind: "command" }));
  r.commit();
  const w = join(r.tmp, "w");
  git(r.top, "worktree", "add", "-q", "-b", "w", w);
  return { r, p, w };
}

const current = (root: string, task: string): void => put(root, CURRENT, JSON.stringify({ task }));
const currentOf = (root: string): string | null =>
  existsSync(join(root, CURRENT)) ? (JSON.parse(readFileSync(join(root, CURRENT), "utf8")) as { task: string }).task : null;

/** one CLI process of the built engine */
function cli(cwd: string, ...args: string[]): Promise<number> {
  return new Promise((resolve, reject) => {
    const c = spawn("node", [join(REPO, "dist/cli.js"), ...args], { cwd, env: cleanEnv(), stdio: "ignore" });
    c.on("error", reject);
    c.on("close", (code) => resolve(code ?? -1));
  });
}

describe("task start and the other places", () => {
  test("SCN-LOOP-033-1 a lane held elsewhere", async () => {
    const { r, p, w } = make();
    current(w, "001/2.1");
    current(r.top, "001/3.1");
    const before = readFileSync(join(r.top, CURRENT), "utf8");
    const res = await p.runIn(r.top, "task", "start", "001/2.2");
    expect(res.code).toBe(1);
    expect(res.out).toBe("");
    expect(res.err).toContain(`worktree ${w}`);
    expect(res.err.indexOf("specctx next")).toBeGreaterThan(res.err.indexOf(`worktree ${w}`));
    expect(res.err.indexOf("--here")).toBeGreaterThan(res.err.indexOf("specctx next"));
    expect(readFileSync(join(r.top, CURRENT), "utf8")).toBe(before);
    rmSync(join(r.top, CURRENT));
    expect((await p.runIn(r.top, "task", "start", "001/2.2")).code).toBe(1);
    expect(currentOf(r.top)).toBeNull();
  });

  test("SCN-LOOP-033-2 two starts at the same moment never both pass", async () => {
    for (const [text, other] of [[plan(), "001/2.1"], [plan("src/two.ts"), "001/3.1"]] as const) {
      const { r, w } = make(text);
      // the first run builds each index, so the rounds start close together
      await Promise.all([cli(r.top, "build"), cli(w, "build")]);
      for (let i = 0; i < 20; i++) {
        rmSync(join(r.top, CURRENT), { force: true });
        rmSync(join(w, CURRENT), { force: true });
        const codes = await Promise.all([cli(r.top, "task", "start", "001/2.1"), cli(w, "task", "start", other)]);
        const held = [currentOf(r.top), currentOf(w)].filter((x) => x !== null);
        expect(held.length, `round ${i}: ${codes.join(" ")}`).toBeLessThan(2);
        expect(codes.filter((c) => c === 0).length).toBe(held.length);
      }
    }
  }, 240_000);

  test("SCN-LOOP-033-3 take over from a crashed worktree", async () => {
    const { r, p, w } = make();
    current(w, "001/2.1");
    const res = await p.runIn(r.top, "task", "start", "001/2.1", "--here");
    expect(res.code, res.err).toBe(0);
    const done = await p.runIn(r.top, "task", "done", "001/2.1");
    expect(done.code, done.err).toBe(0);
    const next = await p.runIn(r.top, "next", "--json");
    expect(JSON.parse(next.out), next.out).toMatchObject({ action: "start", task: "001/2.2" });
    const second = await p.runIn(r.top, "task", "start", "001/2.2");
    expect(second.code, second.err).toBe(0);
  });

  test("SCN-LOOP-033-4 a second start of the current task here", async () => {
    const { r, p, w } = make();
    expect((await p.runIn(r.top, "task", "start", "001/2.1")).code).toBe(0);
    expect((await p.runIn(r.top, "task", "start", "001/2.1")).code).toBe(0);
    // another place takes it later, and the start here still passes
    current(w, "001/2.1");
    const res = await p.runIn(r.top, "task", "start", "001/2.1");
    expect(res.code, res.err).toBe(0);
    expect(currentOf(r.top)).toBe("001/2.1");
  });

  test("SCN-LOOP-033-5 one line for each other running lane", async () => {
    const { r, p, w } = make();
    current(w, "001/3.1");
    const res = await p.runIn(r.top, "task", "start", "001/2.1");
    expect(res.code, res.err).toBe(0);
    expect(res.err).toContain(`specctx: lane 001/3 runs in worktree ${w}. Files: src/three.ts.\n`);
    expect(res.err).not.toContain("lane 001/2 runs");
    expect(res.out).not.toContain(w);
  });

  test("SCN-LOOP-033-6 half a lane closed elsewhere stops an overlap", async () => {
    const { r, p, w } = make(plan("src/two.ts"));
    put(w, `${A}/tasks.md`, readFileSync(join(w, `${A}/tasks.md`), "utf8").replace("- [ ] 2.1", "- [x] 2.1"));
    put(w, ".ctx/evidence/001/2.1.json", JSON.stringify({ at: "2026-02-01T00:00:00Z" }));
    const res = await p.runIn(r.top, "task", "start", "001/3.1");
    expect(res.code).toBe(1);
    expect(res.err).toContain("001/2");
    expect(res.err).toContain(`worktree ${w}`);
    expect(currentOf(r.top)).toBeNull();
    const here = await p.runIn(r.top, "task", "start", "001/3.1", "--here");
    expect(here.code, here.err).toBe(0);
  });

  test("SCN-LOOP-033-8 a half done change on an old branch prints no line", async () => {
    const { r, p, w } = make();
    const old = "openspec/changes/002-old";
    r.branch("old", {
      [`${old}/tasks.md`]: ["## 1. Old", "", line("1.1", "src/old.ts", "x"), line("1.2", "src/old.ts"), ""].join("\n"),
      ".ctx/evidence/002/1.1.json": JSON.stringify({ at: "2026-01-01T00:00:00Z", kind: "command" }),
    });
    const quiet = await p.runIn(r.top, "task", "start", "001/2.1");
    expect(quiet.code, quiet.err).toBe(0);
    expect(quiet.err).not.toContain("002");
    // a worktree that runs the change makes it live again
    git(w, "checkout", "-q", "old");
    current(w, "002/1.2");
    const live = await p.runIn(r.top, "task", "start", "001/2.1");
    expect(live.err).toContain(`lane 002/1 runs in worktree ${w}`);
  });

  test("SCN-LOOP-033-9 a task number with three levels", async () => {
    const { r, p, w } = make(["## 2. Two", "", line("2.1.1", "src/two.ts"), line("2.1.2", "src/two.ts"), ""].join("\n"));
    put(r.top, "spec-ctx.toml", "[ids]\ntask_pattern = '\\d+\\.\\d+\\.\\d+'\n");
    current(w, "001/2.1.1");
    const res = await p.runIn(r.top, "task", "start", "001/2.1.1");
    expect(res.code, res.err).toBe(1);
    expect(res.err).toContain("Lane 001/2 has another holder");
  });

  test("SCN-LOOP-033-10 a refused start does not touch current.json", async () => {
    const { r, p, w } = make();
    current(r.top, "001/2.1");
    current(w, "001/3.1");
    const { ino, mtimeMs } = statSync(join(r.top, CURRENT));
    expect((await p.runIn(r.top, "task", "start", "001/3.1")).code).toBe(1);
    const after = statSync(join(r.top, CURRENT));
    expect([after.ino, after.mtimeMs]).toEqual([ino, mtimeMs]);
  });

  test("SCN-LOOP-033-11 a damaged question file stops the start", async () => {
    const { r, p, w } = make();
    current(w, "001/2.1");
    put(r.top, ".ctx/questions/2-aaaaaa.json", "{");
    const res = await p.runIn(r.top, "task", "start", "001/2.1");
    expect(res.code).toBe(2);
    expect(res.err).toContain("2-aaaaaa.json");
    expect(currentOf(r.top)).toBeNull();
  });

  test("SCN-LOOP-033-7 a damaged current.json is no current task", async () => {
    const { r, p, w } = make();
    put(w, CURRENT, "{");
    const res = await p.runIn(r.top, "task", "start", "001/2.1");
    expect(res.code, res.err).toBe(0);
  });
});
