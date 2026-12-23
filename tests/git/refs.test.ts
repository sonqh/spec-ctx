// Covers: REQ-IDS-008
import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { defaults } from "../../src/config.ts";
import { cloneChanges, cloneIds } from "../../src/git/refs.ts";
import { breakBlob, git, put, repo, reqHeader, type Repo } from "./repo.ts";

const repos: Repo[] = [];
afterEach(() => {
  for (const r of repos.splice(0)) r.cleanup();
});
const make = (o?: { commit?: boolean }): Repo => {
  const r = repo(o);
  repos.push(r);
  return r;
};

const SPEC = "openspec/specs/search/spec.md";

function read(root: string): { ids: string[]; warnings: string[] } {
  const warnings: string[] = [];
  const ids = [...cloneIds(root, defaults(), (l) => warnings.push(l))].sort();
  return { ids, warnings };
}

function changes(root: string): { list: string[]; warnings: string[] } {
  const warnings: string[] = [];
  const list = cloneChanges(root, (l) => warnings.push(l)).map((c) => `${c.dir} | ${c.name} | ${c.source}`).sort();
  return { list, warnings };
}

describe("cloneIds", () => {
  test("reads the files of another worktree, committed or not", () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "-b", "feat", other);
    put(other, SPEC, `${reqHeader("REQ-SEA-002")}\n#### Scenario: SCN-SEA-002-1 S\n- a\n`);
    put(other, "openspec/changes/001-a/specs/search/spec.md", reqHeader("[REQ-SEA-003]"));
    put(other, "decisions/ADR-004-x.md", "# ADR-004 A choice\n");
    put(other, "decisions/retired-ids.md", "| ID | Date | Reason |\n| --- | --- | --- |\n| REQ-SEA-007 | 2026-01-01 | REQ-SEA-090 |\n| `REQ-SEA-008` | 2026-01-01 | x |\n");
    expect(read(r.top)).toEqual({ ids: ["ADR-004", "REQ-SEA-002", "REQ-SEA-003", "REQ-SEA-007", "REQ-SEA-008", "SCN-SEA-002-1"], warnings: [] });
  });

  test("reads an unmerged branch and a remote-tracking branch, and no merged one", () => {
    const r = make();
    r.branch("feat", { [SPEC]: reqHeader("REQ-SEA-004") });
    r.branch("gone", { "decisions/ADR-007-x.md": "# ADR-007 A choice\n" });
    git(r.top, "update-ref", "refs/remotes/origin/gone", "gone");
    git(r.top, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/gone");
    git(r.top, "branch", "-q", "-D", "gone");
    git(r.top, "branch", "same", "feat");
    put(r.top, SPEC, reqHeader("REQ-SEA-001"));
    r.commit();
    git(r.top, "branch", "merged", "main");
    expect(read(r.top)).toEqual({ ids: ["ADR-007", "REQ-SEA-004"], warnings: [] });
  });

  test("counts definitions only, not a mention and not a fenced sample", () => {
    const r = make();
    const text = "Names REQ-SEA-999 and ADR-999.\n\n```md\n### Requirement: REQ-SEA-998 Sample\n```\n\n~~~\n# ADR-997 Sample\n~~~\n";
    r.branch("feat", { "openspec/changes/001-a/proposal.md": text, "docs/x.md": reqHeader("REQ-SEA-996"), "tests/x.md": reqHeader("REQ-SEA-995") });
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, "openspec/changes/001-a/proposal.md", text);
    expect(read(r.top)).toEqual({ ids: [], warnings: [] });
  });

  test("reads a detached worktree and a commit of it that no branch holds", () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, SPEC, reqHeader("REQ-SEA-002"));
    r.commit(other);
    expect(read(r.top)).toEqual({ ids: ["REQ-SEA-002"], warnings: [] });
  });

  test("reads the commit of a worktree whose folder is gone, with no warning", () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, SPEC, reqHeader("REQ-SEA-002"));
    r.commit(other);
    rmSync(other, { recursive: true, force: true });
    expect(read(r.top)).toEqual({ ids: ["REQ-SEA-002"], warnings: [] });
  });

  test("joins the path of a project in a subfolder", () => {
    const r = make();
    r.branch("feat", { [`app/${SPEC}`]: reqHeader("REQ-SEA-005"), [SPEC]: reqHeader("REQ-SEA-090") });
    put(r.top, "app/README.md", "x\n");
    r.commit();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, `app/${SPEC}`, reqHeader("REQ-SEA-002"));
    put(other, SPEC, reqHeader("REQ-SEA-091"));
    expect(read(join(r.top, "app"))).toEqual({ ids: ["REQ-SEA-002", "REQ-SEA-005"], warnings: [] });
  });

  test("names a branch that git cannot read and keeps the others", () => {
    const r = make();
    r.branch("bad", { [SPEC]: reqHeader("REQ-SEA-009") });
    r.branch("good", { [SPEC]: reqHeader("REQ-SEA-002") });
    breakBlob(r.top, "bad", SPEC);
    const got = read(r.top);
    expect(got.ids).toEqual(["REQ-SEA-002"]);
    expect(got.warnings).toEqual(["specctx: cannot read branch bad. The result does not include all of it."]);
  });

  test("a git that prints another language still names the branch it cannot read", () => {
    const r = make();
    r.branch("bad", { [SPEC]: reqHeader("REQ-SEA-009") });
    breakBlob(r.top, "bad", SPEC);
    // git translates "error:" when its locale is not C. This shim does the same.
    const real = (process.env.PATH ?? "").split(":").map((d) => join(d, "git")).find((f) => existsSync(f))!;
    const bin = join(r.tmp, "bin");
    mkdirSync(bin);
    writeFileSync(
      join(bin, "git"),
      `#!/bin/bash\n[ "$LC_ALL" = C ] && exec "${real}" "$@"\n"${real}" "$@" 2> >(sed "s/^error:/loi:/;s/^fatal:/loi:/" >&2)\n`,
      { mode: 0o755 },
    );
    const old = process.env.PATH;
    process.env.PATH = `${bin}:${old}`;
    try {
      expect(read(r.top).warnings).toEqual(["specctx: cannot read branch bad. The result does not include all of it."]);
    } finally {
      process.env.PATH = old;
    }
  });

  test("a partial clone fetches nothing and names the branch", () => {
    const r = make();
    r.branch("feat", { [SPEC]: reqHeader("REQ-SEA-009") });
    git(r.top, "config", "uploadpack.allowFilter", "true");
    const clone = join(r.tmp, "clone");
    git(r.tmp, "clone", "-q", "--filter=blob:none", `file://${r.top}`, clone);
    const missing = () => git(clone, "rev-list", "--objects", "--all", "--missing=print").split("\n").filter((l) => l.startsWith("?"));
    const before = missing();
    expect(before.length).toBe(1);
    const got = read(clone);
    expect(missing()).toEqual(before);
    expect(got).toEqual({ ids: [], warnings: ["specctx: cannot read branch origin/feat. The result does not include all of it."] });
  });

  test.skipIf(process.getuid?.() === 0)("names a worktree with a folder that it cannot read", () => {
    const r = make();
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, SPEC, reqHeader("REQ-SEA-002"));
    chmodSync(join(other, "openspec/specs"), 0);
    try {
      expect(read(r.top).warnings).toEqual([`specctx: cannot read worktree ${other}. The result does not include all of it.`]);
    } finally {
      chmodSync(join(other, "openspec/specs"), 0o755);
    }
  });

  test("a repository with no commit and a folder with no git give nothing", () => {
    const r = make({ commit: false });
    put(r.top, SPEC, reqHeader("REQ-SEA-001"));
    expect(read(r.top)).toEqual({ ids: [], warnings: [] });
    expect(changes(r.top)).toEqual({ list: [], warnings: [] });
    rmSync(join(r.top, ".git"), { recursive: true, force: true });
    expect(read(r.top)).toEqual({ ids: [], warnings: [] });
  });

  test("a repository that git cannot open gives one warning", () => {
    const r = make();
    put(r.top, ".git/HEAD", "broken\n");
    expect(read(r.top)).toEqual({ ids: [], warnings: ["specctx: cannot read the git repository. The result does not include other branches or worktrees."] });
  });

  test("writes no file and ignores the repo variables of a hook", () => {
    const r = make();
    r.branch("feat", { [SPEC]: reqHeader("REQ-SEA-004") });
    const objects = () => readdirSync(join(r.top, ".git"), { recursive: true }).map(String).sort();
    const before = objects();
    process.env.GIT_DIR = join(r.tmp, "none");
    try {
      expect(read(r.top).ids).toEqual(["REQ-SEA-004"]);
    } finally {
      delete process.env.GIT_DIR;
    }
    expect(objects()).toEqual(before);
    expect(git(r.top, "status", "--porcelain")).toBe("");
  });
});

describe("cloneChanges", () => {
  test("returns the change folders of branches and worktrees, active and archived", () => {
    const r = make();
    r.branch("feat", { "openspec/changes/003-x/proposal.md": "x\n", "openspec/changes/archive/2026-01-02-002-b/proposal.md": "x\n" });
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "--detach", other);
    put(other, "openspec/changes/004-y/.openspec.yaml", "schema: spec-driven\n");
    expect(changes(r.top)).toEqual({
      list: [
        "openspec/changes/003-x | 003-x | branch feat",
        "openspec/changes/004-y | 004-y | worktree " + other,
        "openspec/changes/archive/2026-01-02-002-b | 002-b | branch feat",
      ],
      warnings: [],
    });
  });

  test("joins the path of a project in a subfolder", () => {
    const r = make();
    r.branch("feat", { "app/openspec/changes/003-x/proposal.md": "x\n", "openspec/changes/009-z/proposal.md": "x\n" });
    put(r.top, "app/README.md", "x\n");
    r.commit();
    expect(changes(join(r.top, "app"))).toEqual({ list: ["openspec/changes/003-x | 003-x | branch feat"], warnings: [] });
  });
});
