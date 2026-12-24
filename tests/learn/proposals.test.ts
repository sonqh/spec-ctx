// Covers: REQ-LEARN-010, SCN-LEARN-010-1, SCN-LEARN-010-2, SCN-LEARN-010-3, SCN-LEARN-007-3
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { openProposals } from "../../src/learn/proposals.ts";
import { writeLesson } from "../../src/learn/records.ts";
import { breakBlob, git, put, repo, type Repo } from "../git/repo.ts";

let r: Repo;
let clock = 0;
let lines: string[] = [];
const oldNow = process.env.SPECCTX_NOW;
const tick = (): string => (process.env.SPECCTX_NOW = new Date(Date.UTC(2026, 5, 1) + clock++ * 60_000).toISOString());

beforeEach(() => {
  r = repo();
  put(r.top, "openspec/changes/archive/.keep", "");
  r.commit();
  clock = 0;
  lines = [];
});
afterEach(() => {
  r.cleanup();
  if (oldNow === undefined) delete process.env.SPECCTX_NOW;
  else process.env.SPECCTX_NOW = oldNow;
});

const propose = (text: string, at = r.top, change = "001-a"): string => {
  tick();
  return writeLesson(at, { kind: "propose", change, text, notes: [] }).key;
};
const drop = (key: string): void => {
  tick();
  writeLesson(r.top, { kind: "drop", change: null, text: "not worth it", proposal: key });
};
const open = (at = r.top): string[] => openProposals(at, (l) => lines.push(l)).map((p) => p.key);

describe("open proposals", () => {
  test("each proposal is open, oldest first, and other lessons are none", () => {
    expect(open()).toEqual([]);
    const a = propose("fix the paths");
    writeLesson(r.top, { kind: "note", change: null, text: "x" });
    const b = propose("fix the help", r.top, "002-b");
    expect(open()).toEqual([a, b]);
    expect(lines).toEqual([]);
  });

  test("a change here ends it, active or archived, and only a name that ends with the key", () => {
    const [a, b, c] = [propose("a"), propose("b"), propose("c")];
    mkdirSync(join(r.top, `openspec/changes/097-fix-${a}`));
    mkdirSync(join(r.top, `openspec/changes/archive/2026-06-02-098-fix-${b}`), { recursive: true });
    mkdirSync(join(r.top, `openspec/changes/099-${c}-more`));
    expect(open()).toEqual([c]);
  });

  test("SCN-LEARN-010-1 an empty folder in another worktree ends it, with no commit", () => {
    const key = propose("fix the paths");
    const other = join(r.tmp, "other");
    git(r.top, "worktree", "add", "-q", "-b", "other", other);
    expect(open()).toEqual([key]);
    mkdirSync(join(other, `openspec/changes/097-fix-paths-${key}`), { recursive: true });
    expect(open()).toEqual([]);
  });

  test("a change on an unmerged branch ends it, active or archived", () => {
    const [a, b, c] = [propose("a"), propose("b"), propose("c")];
    r.commit();
    r.branch("feat/a", { [`openspec/changes/097-fix-${a}/proposal.md`]: "x\n" });
    r.branch("feat/b", { [`openspec/changes/archive/2026-06-02-098-fix-${b}/proposal.md`]: "x\n" });
    expect(open()).toEqual([c]);
  });

  test("SCN-LEARN-010-2 SCN-LEARN-010-3 after a drop the removed folder does not bring it back", () => {
    const [a, b] = [propose("a"), propose("b")];
    const dir = join(r.top, `openspec/changes/097-fix-${a}`);
    mkdirSync(dir);
    expect(open()).toEqual([b]);
    drop(a);
    rmSync(dir, { recursive: true });
    expect(open()).toEqual([b]);
    drop(b);
    expect(open()).toEqual([]);
  });

  test("SCN-LEARN-007-3 two branches propose, one merges the other, and both are open", () => {
    git(r.top, "checkout", "-q", "-b", "one");
    const a = propose("a");
    r.commit();
    git(r.top, "checkout", "-q", "-b", "two", "main");
    const b = propose("b", r.top, "002-b");
    r.commit();
    git(r.top, "merge", "-q", "--no-edit", "one");
    expect(open()).toEqual([a, b]);
  });

  test("a place that git cannot read gives one line, and the proposal stays open", () => {
    const key = propose("a");
    r.commit();
    r.branch("feat/broken", { [`openspec/changes/097-fix-${key}/proposal.md`]: "x\n" });
    breakBlob(r.top, "feat/broken", "openspec/changes");
    expect(open()).toEqual([key]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("feat/broken");
  });

  test("with no git the files of the folder decide", () => {
    rmSync(join(r.top, ".git"), { recursive: true });
    const [a, b] = [propose("a"), propose("b")];
    mkdirSync(join(r.top, `openspec/changes/097-fix-${a}`));
    expect(open()).toEqual([b]);
  });
});
