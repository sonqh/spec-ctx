// Covers: REQ-IDS-008, REQ-IDS-001, SCN-IDS-008-1, SCN-IDS-008-2, SCN-IDS-008-3, SCN-IDS-008-4, SCN-IDS-008-5, SCN-IDS-008-6, SCN-IDS-008-7, SCN-IDS-008-8
import { rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { breakBlob, git, put, repo, reqHeader, type Repo } from "../git/repo.ts";
import { Project } from "../helpers.ts";

const SPEC = "openspec/specs/search/spec.md";
const unread = (what: string): string => `specctx: cannot read ${what}. The result does not include all of it.\n`;

const made: { cleanup: () => void }[] = [];
afterEach(() => {
  for (const m of made.splice(0)) m.cleanup();
});

/** The first call builds the index and says so on stderr. */
const quiet = <T extends { err: string }>(x: T): T => ({ ...x, err: x.err.replace("index rebuilt\n", "") });

/** A repository whose main holds REQ-SEA-001, under `sub` when given. */
function make(o: { commit?: boolean; sub?: string } = {}): Repo & { root: string; run: (...args: string[]) => ReturnType<Project["run"]> } {
  const r = repo(o);
  const p = new Project(null);
  made.push(r, p);
  const root = o.sub ? join(r.top, o.sub) : r.top;
  put(root, "spec-ctx.toml", "[ids]\ncaps = []\n");
  put(root, SPEC, `# search\n\n## Requirements\n\n${reqHeader("REQ-SEA-001")}`);
  put(r.top, ".gitignore", ".ctx/\n");
  if (o.commit !== false) r.commit();
  return { ...r, root, run: async (...args) => quiet(await p.runIn(root, ...args)) };
}

describe("id new counts the IDs of the clone", () => {
  test("SCN-IDS-008-1 an uncommitted spec of another worktree", async () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "-b", "feat", other);
    put(other, "openspec/changes/001-a/specs/search/spec.md", `## ADDED Requirements\n\n${reqHeader("REQ-SEA-002")}`);
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-003\n", err: "" });
    expect(await r.run("id", "new", "SCN", "SEA", "--for", "REQ-SEA-002")).toEqual({ code: 0, out: "SCN-SEA-002-1\n", err: "" });
  });

  test("SCN-IDS-008-2 a local and a remote-tracking branch", async () => {
    const r = make();
    r.branch("feat", { [SPEC]: reqHeader("REQ-SEA-004") });
    r.branch("gone", { "decisions/ADR-007-x.md": "# ADR-007 A choice\n\nStatus: accepted\n" });
    git(r.top, "update-ref", "refs/remotes/origin/gone", "gone");
    git(r.top, "branch", "-q", "-D", "gone");
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-005\n", err: "" });
    expect((await r.run("id", "new", "ADR")).out).toBe("ADR-008\n");
  });

  test("SCN-IDS-008-3 a mention in a proposal does not count", async () => {
    const r = make();
    r.branch("feat", { "openspec/changes/001-a/proposal.md": "It could be REQ-SEA-999.\n" });
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-002\n", err: "" });
  });

  test("SCN-IDS-008-4 no git repository, and a repository with no commit", async () => {
    const r = make({ commit: false });
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-002\n", err: "" });
    rmSync(join(r.top, ".git"), { recursive: true, force: true });
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-002\n", err: "" });
  });

  test("SCN-IDS-008-5 git fails on one of two branches", async () => {
    const r = make();
    r.branch("bad", { "openspec/specs/bad/spec.md": reqHeader("REQ-SEA-009") });
    r.branch("good", { "openspec/specs/good/spec.md": reqHeader("REQ-SEA-005") });
    breakBlob(r.top, "bad", "openspec/specs/bad/spec.md");
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-006\n", err: unread("branch bad") });
  });

  test("SCN-IDS-008-6 a project in a subfolder", async () => {
    const r = make({ sub: "app" });
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "-b", "feat", other);
    put(other, `app/${SPEC}`, reqHeader("REQ-SEA-002"));
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-003\n", err: "" });
  });

  test("SCN-IDS-008-7 a partial clone fetches nothing", async () => {
    const r = make();
    r.branch("feat", { [SPEC]: reqHeader("REQ-SEA-009") });
    git(r.top, "config", "uploadpack.allowFilter", "true");
    const clone = join(r.tmp, "clone");
    git(r.tmp, "clone", "-q", "--filter=blob:none", `file://${r.top}`, clone);
    const missing = (): string[] => git(clone, "rev-list", "--objects", "--all", "--missing=print").split("\n").filter((l) => l.startsWith("?"));
    const before = missing();
    expect(before.length).toBe(1);
    const p = new Project(null);
    made.push(p);
    expect(quiet(await p.runIn(clone, "id", "new", "REQ", "SEA"))).toEqual({ code: 0, out: "REQ-SEA-002\n", err: unread("branch origin/feat") });
    expect(missing()).toEqual(before);
  });

  test("SCN-IDS-008-8 a worktree whose folder is gone", async () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, SPEC, reqHeader("REQ-SEA-002"));
    r.commit(other);
    rmSync(other, { recursive: true, force: true });
    expect(await r.run("id", "new", "REQ", "SEA")).toEqual({ code: 0, out: "REQ-SEA-003\n", err: "" });
  });
});
