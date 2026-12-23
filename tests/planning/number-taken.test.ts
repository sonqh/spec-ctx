// Covers: REQ-CLI-019, SCN-CLI-019-1, SCN-CLI-019-2, SCN-CLI-019-3
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { breakBlob, git, put, repo, type Repo } from "../git/repo.ts";
import { Project } from "../helpers.ts";

const made: { cleanup: () => void }[] = [];
afterEach(() => {
  for (const m of made.splice(0)) m.cleanup();
});

function make(): Repo & { run: (...args: string[]) => ReturnType<Project["run"]> } {
  const r = repo();
  const p = new Project(null);
  made.push(r, p);
  put(r.top, "spec-ctx.toml", "[ids]\ncaps = []\n");
  put(r.top, "openspec/config.yaml", "schema: spec-driven\n");
  put(r.top, ".gitignore", ".ctx/\n");
  r.commit();
  return { ...r, run: (...args) => p.runIn(r.top, ...args) };
}

const taken = (num: string, where: string, next: string): string => `new change: change number ${num} is taken by ${where}. The next free number is ${next}.\nNo files were changed.\n`;

describe("new change refuses a taken number", () => {
  test("SCN-CLI-019-1 taken in this worktree, active or archived", async () => {
    const r = make();
    put(r.top, "openspec/changes/archive/2026-01-02-001-a/proposal.md", "x\n");
    put(r.top, "openspec/changes/002-b/proposal.md", "x\n");
    const a = await r.run("new", "change", "002-c");
    expect(a).toEqual({ code: 1, out: "", err: taken("002", "openspec/changes/002-b in this worktree", "003") });
    const b = await r.run("new", "change", "001-d");
    expect(b).toEqual({ code: 1, out: "", err: taken("001", "openspec/changes/archive/2026-01-02-001-a in this worktree", "003") });
    expect(existsSync(join(r.top, "openspec/changes/002-c"))).toBe(false);
    expect(existsSync(join(r.top, "openspec/changes/001-d"))).toBe(false);
    expect(existsSync(join(r.top, "openspec/specs"))).toBe(false);
    // a number with fewer zeros is the same number
    expect((await r.run("new", "change", "2-c")).code).toBe(1);
    // REQ-CLI-017 the same name in this worktree keeps its own message
    expect((await r.run("new", "change", "002-b")).err).toContain("Change '002-b' already exists");
  });

  test("SCN-CLI-019-2 taken on an unmerged branch, also with the same name", async () => {
    const r = make();
    r.branch("feat", { "openspec/changes/003-x/proposal.md": "x\n" });
    for (const name of ["003-y", "003-x"]) {
      expect(await r.run("new", "change", name)).toEqual({ code: 1, out: "", err: taken("003", "openspec/changes/003-x on branch feat", "004") });
      expect(existsSync(join(r.top, "openspec/changes", name))).toBe(false);
    }
    expect((await r.run("new", "change", "004-y")).code).toBe(0);
  });

  test("taken in another worktree, not committed", async () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, "openspec/changes/005-z/.openspec.yaml", "schema: spec-driven\n");
    expect((await r.run("new", "change", "005-y")).err).toBe(taken("005", `openspec/changes/005-z in worktree ${other}`, "006"));
  });

  test("SCN-CLI-019-3 a name with no number", async () => {
    const r = make();
    r.branch("feat", { "openspec/changes/003-x/proposal.md": "x\n" });
    const got = await r.run("new", "change", "add-auth");
    expect(got).toEqual({ code: 0, out: "Created change 'add-auth' at openspec/changes/add-auth/\nnext: specctx next\n", err: "" });
  });

  test("a branch that git cannot read gives one line and does not stop the run", async () => {
    const r = make();
    r.branch("bad", { "openspec/changes/003-x/proposal.md": "x\n" });
    breakBlob(r.top, "bad", "openspec/changes");
    const got = await r.run("new", "change", "003-y");
    expect({ code: got.code, err: got.err }).toEqual({ code: 0, err: "specctx: cannot read branch bad. The result does not include all of it.\n" });
  });
});
