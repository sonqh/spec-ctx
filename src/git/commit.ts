// REQ-TASK-013 REQ-TASK-015 REQ-TASK-016 REQ-TASK-017 REQ-LOOP-020 one git commit for one scope of work: a task, a plan, or an archive (ADR-012).
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readLessons } from "../learn/records.ts";
import { childEnv, GIT_REPO_VARS } from "../util/env.ts";
import { cmpStr } from "../util/pystr.ts";

interface GitRun {
  status: number | null;
  out: string;
  err: string;
}

/** 070/D3 every call takes paths literally, so `:x` is a file name, and the repo variables of a hook stay out. */
function git(root: string, args: string[], input?: string): GitRun {
  const env = childEnv();
  for (const k of GIT_REPO_VARS) delete env[k];
  const r = spawnSync("git", ["--literal-pathspecs", ...args], { cwd: root, env, input, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return { status: null, out: "", err: r.error.message };
  return { status: r.status, out: r.stdout.toString("utf8"), err: r.stderr.toString("utf8") };
}

const zlist = (s: string): string[] => s.split("\0").filter(Boolean);

/** `left` are the paths that the commit does not hold, because git ignores them and the index does not hold them. */
export type CommitResult = (
  | { kind: "committed"; sha: string }
  | { kind: "nothing" }
  | { kind: "no-git" }
  | { kind: "failed"; error: string; lines: string[] }
) & { left?: string[] };

/** true when the root sits in a git work tree */
export function inGitRepo(root: string): boolean {
  const r = git(root, ["rev-parse", "--is-inside-work-tree"]);
  return r.status === 0 && r.out.trim() === "true";
}

/** REQ-LEARN-008 true when HEAD has this path. With no commit yet it has none. */
export function headHolds(root: string, path: string): boolean {
  return git(root, ["cat-file", "-e", `HEAD:./${path}`]).status === 0;
}

/** 070/D2 the tracked paths under the root that the work tree lost since HEAD. A rename gives its old side here. */
export function deletedSinceHead(root: string): string[] {
  // 086/D8 no rename detection, so a move gives its old side here whatever diff.renames says
  const r = git(root, ["diff", "-z", "--name-only", "--no-renames", "--relative", "--diff-filter=D", "HEAD", "--", "."]);
  return r.status === 0 ? zlist(r.out) : [];
}

/**
 * 070/D3 commit these paths alone. Untracked paths that exist and that git does not ignore get `git add` first.
 * A path that is neither tracked, in HEAD, nor added drops. Other staged work stays staged, because of `--only`.
 * REQ-HND-008 a path on disk that git ignores and the index does not hold stays out too. HEAD can still hold it after
 * `git rm --cached`, and `--only` would add it back (094/D9).
 */
export function commitPaths(root: string, paths: string[], message: string): CommitResult {
  if (!inGitRepo(root)) return { kind: "no-git" };
  const all = [...new Set(paths.map((p) => p.replace(/^(\.\/)+/, "")).filter((p) => p && !p.startsWith("../")))].sort(cmpStr);
  if (all.length === 0) return { kind: "nothing" };
  // `-o -i` lists the untracked paths on disk that git ignores
  const left = zlist(git(root, ["ls-files", "-z", "-o", "-i", "--exclude-standard", "--", ...all]).out).sort(cmpStr);
  const uniq = all.filter((p) => !left.includes(p));
  const r: CommitResult = uniq.length ? commitKept(root, uniq, message) : { kind: "nothing" };
  return left.length ? { ...r, left } : r;
}

function commitKept(root: string, uniq: string[], message: string): CommitResult {
  const untracked = zlist(git(root, ["ls-files", "-z", "-o", "--exclude-standard", "--", ...uniq]).out).filter((p) => existsSync(join(root, p)));
  if (untracked.length) {
    const a = git(root, ["add", "--", ...untracked]);
    if (a.status !== 0) return failed(a, "git add");
  }
  // 083/D1 a path is tracked when the index lists it or HEAD holds it. `git rm` leaves the index and stays in HEAD.
  // 083/D2 with no HEAD yet, `ls-tree` fails and gives an empty list.
  const tracked = new Set(zlist(git(root, ["ls-files", "-z", "--", ...uniq]).out));
  const inHead = git(root, ["ls-tree", "-r", "-z", "--name-only", "HEAD", "--", ...uniq]);
  if (inHead.status === 0) for (const p of zlist(inHead.out)) tracked.add(p);
  const take = uniq.filter((p) => tracked.has(p));
  if (take.length === 0) return { kind: "nothing" };
  // nothing changed against HEAD on these paths: git would refuse the commit
  const head = git(root, ["rev-parse", "--verify", "-q", "HEAD"]);
  if (head.status === 0 && git(root, ["diff", "--quiet", "HEAD", "--", ...take]).status === 0) return { kind: "nothing" };
  const c = git(root, ["commit", "-q", "--only", "-F", "-", "--", ...take], message);
  if (c.status !== 0) return failed(c, "git commit");
  const sha = git(root, ["rev-parse", "HEAD"]).out.trim();
  return { kind: "committed", sha };
}

const nonEmpty = (s: string): string[] => s.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim());

/** REQ-TASK-018 a failed run keeps its output. Git sends the stdout of a hook to stderr, so stderr comes first (086/D2). */
function failed(r: GitRun, what: string): CommitResult {
  const lines = [...nonEmpty(r.err), ...nonEmpty(r.out)];
  const error = (nonEmpty(r.err).at(-1) ?? nonEmpty(r.out).at(-1) ?? `${what} exited ${r.status}`).trim();
  return { kind: "failed", error, lines };
}

/**
 * REQ-TASK-018 the stderr text of a failed commit. The first line names the last line of the output, because git
 * and its hooks write the cause last. A retry hint ends that line. The last 10 lines follow when there are more.
 */
export function failText(r: { error: string; lines: string[] }, retry: string | null): string {
  let out = `specctx: commit failed: ${r.error}${retry ? `. Run ${retry} to retry.` : ""}\n`;
  if (r.lines.length > 1) out += "git output:\n" + r.lines.slice(-10).map((l) => `  ${l.trim()}\n`).join("");
  return out;
}

/** 070/D4 the subject `<task id>: <first sentence of the task text>`, 72 characters in all. */
export function taskSubject(id: string, text: string): string {
  const first = text.split(/(?<=\.)\s/)[0]!.trim().replace(/\.$/, "");
  return cut(`${id}: ${first}`, 72);
}

export function cut(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 3).trimEnd() + "...";
}

/** 070/D4 the body lines. `git log --grep REQ-X` finds the commits of a requirement. */
export function taskMessage(id: string, text: string, reqs: readonly string[], verify: string | null): string {
  const body = [`Refs: ${reqs.length ? reqs.join(", ") : "none"}`];
  if (verify !== null) body.push(`Verify: ${verify}`);
  return `${taskSubject(id, text)}\n\n${body.join("\n")}\n`;
}

/** 070/D2 077/D2 the tracked skill copies that `init --skills` writes, in `.claude/skills` and `.agents/skills`. The evidence skips `.claude/` (066/D5), so they come from git. */
export function changedSkillCopies(root: string): string[] {
  const r = git(root, ["diff", "-z", "--name-only", "--relative", "HEAD", "--", ".claude/skills", ".agents/skills"]);
  return r.status === 0 ? zlist(r.out) : [];
}

/**
 * 077/D3 the untracked paths that git does not ignore, under the root and outside `.ctx/`, sorted.
 * The calls take paths literally (070/D3), so the `.ctx/` filter runs here and not as a pathspec.
 */
export function untrackedLeft(root: string): string[] {
  const r = git(root, ["ls-files", "-z", "-o", "--exclude-standard", "--", "."]);
  if (r.status !== 0) return [];
  return zlist(r.out).filter((p) => p !== ".ctx" && !p.startsWith(".ctx/")).sort(cmpStr);
}

/** REQ-TASK-023 the tracked paths that still differ from HEAD, under the root and outside `.ctx/` and `.claude/`, sorted (093/D5). */
export function changedLeft(root: string): string[] {
  const r = git(root, ["diff", "-z", "--name-only", "--no-renames", "--relative", "HEAD", "--", "."]);
  if (r.status !== 0) return [];
  return zlist(r.out).filter((p) => !p.startsWith(".ctx/") && !p.startsWith(".claude/")).sort(cmpStr);
}

/**
 * 070/D2 the paths of a task: the evidence files and diff, the deleted paths since HEAD, the evidence
 * file and the reopened copies of the task, and the tasks.md of the change. Fail files are gitignored.
 * REQ-LEARN-012 also each changed lesson, the test of a lesson, and each question, so what an agent wrote in a lane reaches the merge.
 */
export function taskCommitPaths(root: string, ev: { files?: Record<string, string>; diff?: string[] }, evidenceRel: string, tasksFile: string): string[] {
  const out = new Set<string>([...Object.keys(ev.files ?? {}), ...(ev.diff ?? []), ...deletedSinceHead(root), ...changedSkillCopies(root), evidenceRel, tasksFile]);
  const dir = evidenceRel.slice(0, evidenceRel.lastIndexOf("/"));
  const base = evidenceRel.slice(dir.length + 1).replace(/\.json$/, "");
  if (existsSync(join(root, dir))) {
    for (const n of readdirSync(join(root, dir))) if (n.startsWith(`${base}.reopened-`)) out.add(`${dir}/${n}`);
  }
  const own = [...out].filter((p) => p === evidenceRel || !(p === ".ctx" || p.startsWith(".ctx/")) || p.startsWith(`${dir}/${base}.`));
  // a rejected archive opens a task again while the test of a lesson waits for the archive commit
  const tests = new Set(readLessons(root, () => {}).flatMap((l) => (l.kind === "test" && tasksFile === `openspec/changes/${l.change}/tasks.md` ? [l.file] : [])));
  return [...own, ...changedPaths(root).filter((p) => p.startsWith(".ctx/lessons/") || p.startsWith(".ctx/questions/") || tests.has(p))];
}

/** 070/D7 the changed and untracked paths, not ignored, under the root. */
export function changedPaths(root: string): string[] {
  // 086/D8 a move lists both sides
  const d = git(root, ["diff", "-z", "--name-only", "--no-renames", "--relative", "HEAD", "--", "."]);
  const u = git(root, ["ls-files", "-z", "-o", "--exclude-standard", "--", "."]);
  return [...new Set([...zlist(d.out), ...zlist(u.out)])].sort(cmpStr);
}
