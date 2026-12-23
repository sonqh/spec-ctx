// Covers: REQ-HND-001, SCN-HND-001-3
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, Project } from "../helpers.ts";

const open: Project[] = [];
const keep = (pr: Project): Project => (open.push(pr), pr);
afterEach(() => {
  for (const pr of open.splice(0)) pr.cleanup();
  delete process.env.SPECCTX_NOW;
});

const TASKS = "openspec/changes/002-t/tasks.md";

function setup(): Project {
  const pr = keep(new Project());
  pr.write(TASKS, "# Tasks\n\n## 3. Work\n\n- [ ] 3.1 One. [REQ-AAA-001] Verify: `true`\n- [ ] 3.2 Two. [REQ-AAA-002] Verify: `true`\n");
  pr.write(".gitignore", ".ctx/index.json\n.ctx/current.json\n.ctx/handoff.md\n");
  return pr;
}

function git(cwd: string, ...args: string[]): void {
  const r = spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "core.hooksPath=/dev/null", ...args], { cwd, env: cleanEnv(), encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
}

const at = (time: string): void => void (process.env.SPECCTX_NOW = `2026-12-23T${time}:00.000Z`);
const section = (pr: Project, name: string): string[] => {
  const lines = pr.read(".ctx/handoff.md").split("\n");
  const from = lines.indexOf(`${name}:`) + 1;
  const len = lines.slice(from).findIndex((l) => !l.startsWith("- "));
  return lines.slice(from, from + len);
};
const ok = async (pr: Project, ...args: string[]): Promise<void> => {
  const r = await pr.run(...args);
  expect(r.code, `${args.join(" ")}: ${r.err}`).toBe(0);
};

describe("the handoff comes from the files", () => {
  test("SCN-HND-001-3 a fresh clone rebuilds reopened, done, and both question lists", async () => {
    const p = setup();
    at("10:00");
    await ok(p, "task", "done", "002/3.1");
    at("10:01");
    await ok(p, "task", "reopen", "002/3.1", "the edge\ncase fails");
    at("10:02");
    await ok(p, "task", "done", "002/3.1");
    await ok(p, "handoff", "ask", "open?");
    await ok(p, "handoff", "ask", "closed?");
    await ok(p, "handoff", "resolve", "2", "yes");
    await ok(p, "handoff", "write");
    git(p.root, "init", "-q");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "one");
    const c = keep(new Project(null));
    git(c.root, "clone", "-q", p.root, ".");
    expect(existsSync(c.path(".ctx/handoff.md"))).toBe(false);
    await ok(c, "handoff", "write");
    expect(section(c, "reopened")).toEqual(["- 002/3.1 the edge case fails (at 2026-12-23T10:01:00.000Z)"]);
    expect(section(c, "done")).toContain("- 002/3.1");
    for (const list of ["open_questions", "resolved"]) {
      expect(section(c, list)).toHaveLength(1);
      expect(section(c, list)).toEqual(section(p, list));
    }
  });

  test("an open reopen comes from the local record, with the older ones, in time order", async () => {
    const p = setup();
    at("10:00");
    await ok(p, "task", "done", "002/3.1");
    await ok(p, "task", "done", "002/3.2");
    at("10:01");
    await ok(p, "task", "reopen", "002/3.2", "first");
    at("10:02");
    await ok(p, "task", "done", "002/3.2");
    at("10:03");
    await ok(p, "task", "reopen", "002/3.2", "second");
    at("10:04");
    await ok(p, "task", "reopen", "002/3.1", "third");
    const want = [
      "- 002/3.2 first (at 2026-12-23T10:01:00.000Z)",
      "- 002/3.2 second (at 2026-12-23T10:03:00.000Z)",
      "- 002/3.1 third (at 2026-12-23T10:04:00.000Z)",
    ];
    // a lost handoff loses nothing
    rmSync(p.path(".ctx/handoff.md"));
    await ok(p, "handoff", "write");
    expect(section(p, "reopened")).toEqual(want);
    // two runs with no change write the same bytes
    const bytes = readFileSync(p.path(".ctx/handoff.md"), "utf8");
    await ok(p, "handoff", "write");
    expect(p.read(".ctx/handoff.md")).toBe(bytes);
  });

  test("the reopened list of a handoff on disk is no source, as after a switch of branches", async () => {
    const p = setup();
    await ok(p, "handoff", "write");
    p.write(".ctx/handoff.md", p.read(".ctx/handoff.md").replace("reopened:\n", "reopened:\n- 009/1.1 theirs (at 2999-01-01T00:00:00.000Z)\n"));
    await ok(p, "handoff", "write");
    expect(section(p, "reopened")).toEqual([]);
  });

  test("an archived change and a damaged record add no line", async () => {
    const p = setup();
    p.write(".ctx/evidence/004/1.1.json", JSON.stringify({ task: "004/1.1", at: "2026-12-23T09:00:00.000Z", kind: "command", reopens: [{ at: "2026-12-23T08:00:00.000Z", reason: "old" }] }) + "\n");
    p.write(".ctx/local/reopen/002/3.1.json", "{\n");
    await ok(p, "handoff", "write");
    expect(section(p, "reopened")).toEqual([]);
  });

  test("task reopen with a damaged question file changes nothing", async () => {
    const p = setup();
    await ok(p, "task", "done", "002/3.1");
    p.write(".ctx/questions/1-aaaaaa.json", "{\n");
    const r = await p.run("task", "reopen", "002/3.1", "why");
    expect(r.code).toBe(2);
    expect(r.err).toContain(".ctx/questions/1-aaaaaa.json");
    expect(p.read(TASKS)).toContain("- [x] 3.1");
    expect(existsSync(p.path(".ctx/evidence/002/3.1.json"))).toBe(true);
  });
});
