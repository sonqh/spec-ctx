// REQ-IDS-008 REQ-CLI-019 what the rest of the clone defines: the other worktrees and the branches that HEAD does not contain (094/D1).
// It reads only. It runs no fetch and it writes no file.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Config } from "../config.ts";
import { ADR, ANY, GREP_ADR, GREP_KINDS, REQ, SCN } from "../ids/grammar.ts";
import { changeFolder } from "../index/changepath.ts";
import { anyMatch, globBase, globRe } from "../util/glob.ts";
import { childEnv, GIT_REPO_VARS } from "../util/env.ts";
import { cmpStr } from "../util/pystr.ts";

const RETIRED = "decisions/retired-ids.md";
const SKIP_DIRS = new Set(["node_modules", ".git", ".ctx"]);

/** One change folder of another worktree or branch. */
export interface CloneChange {
  /** the folder under the project root, such as `openspec/changes/003-x` */
  dir: string;
  /** the change name, without the date of an archived folder */
  name: string;
  /** `branch <name>` or `worktree <path>` */
  source: string;
}

/** Takes one line, with no line end. */
type Warn = (line: string) => void;

interface Source {
  sha: string;
  label: string;
  /** what `git merge` takes: a branch name, or a short commit of a detached head */
  merge: string;
}

interface Clone {
  /** the folder of this project in each other worktree that exists. `sha` is its head, or the empty string. */
  trees: ({ dir: string } & Source)[];
  /** the commits to read, one for each different tip */
  refs: Source[];
  /** the folder of the project in the repository, such as `app/`, or the empty string */
  prefix: string;
}

interface GitRun {
  status: number | null;
  out: string;
  /** true when git gave an error. It can exit 0 or 1 and still miss an object. */
  broken: boolean;
}

function git(root: string, args: string[]): GitRun {
  const r = gitRaw(root, args);
  return { status: r.status, out: r.out.toString("utf8"), broken: r.broken };
}

function gitRaw(root: string, args: string[], input?: string): { status: number | null; out: Buffer; broken: boolean } {
  const env = childEnv();
  for (const k of GIT_REPO_VARS) delete env[k];
  // a partial clone must not fetch. The second variable holds for a git that does not know the first.
  env.GIT_NO_LAZY_FETCH = "1";
  env.GIT_ALLOW_PROTOCOL = "none";
  // `broken` reads the words "error:" and "fatal:", and git translates them in another locale
  env.LC_ALL = "C";
  const config = ["grep.fullName=false", "grep.lineNumber=false", "grep.column=false", "submodule.recurse=false"].flatMap((c) => ["-c", c]);
  const r = spawnSync("git", [...config, "--literal-pathspecs", ...args], { cwd: root, env, input, maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return { status: null, out: Buffer.alloc(0), broken: true };
  return { status: r.status, out: r.stdout, broken: /^(error|fatal):/m.test(r.stderr.toString("utf8")) };
}

const ran = (r: GitRun, ok: number[] = [0]): boolean => r.status !== null && ok.includes(r.status) && !r.broken;

const unread = (label: string): string => `specctx: cannot read ${label}. The result does not include all of it.`;

/** true when the root or a folder above it holds `.git` */
function hasDotGit(root: string): boolean {
  for (let d = resolve(root); ; d = dirname(d)) {
    if (existsSync(join(d, ".git"))) return true;
    if (dirname(d) === d) return false;
  }
}

function real(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

/** The other worktrees and unmerged branches. A project with no git or no commit has none. With `branches: false` it reads no branch. */
function clone(root: string, warn: Warn, o = { branches: true }): Clone {
  const none: Clone = { trees: [], refs: [], prefix: "" };
  const fail = (): Clone => {
    warn("specctx: cannot read the git repository. The result does not include other branches or worktrees.");
    return none;
  };
  const top = git(root, ["rev-parse", "--show-toplevel", "--show-prefix"]);
  if (top.status !== 0) return hasDotGit(root) ? fail() : none;
  if (git(root, ["rev-parse", "--verify", "-q", "HEAD"]).status !== 0) return none;
  const [here = "", prefix = ""] = top.out.split("\n");
  const list = git(root, ["worktree", "list", "--porcelain"]);
  const heads = o.branches ? git(root, ["for-each-ref", "--no-merged", "HEAD", "--format=%(objectname)%09%(refname)%09%(symref)", "refs/heads", "refs/remotes"]) : null;
  if (!ran(list)) return fail();
  // one damaged branch can stop the list of branches. The worktrees still count.
  if (heads && !ran(heads)) warn("specctx: cannot read the list of branches. The result does not include all of them.");

  const trees: Clone["trees"] = [];
  const refs = new Map<string, Source>();
  const add = (sha: string, label: string, merge: string = sha.slice(0, 7)): void => {
    if (!refs.has(sha)) refs.set(sha, { sha, label, merge });
  };
  for (const block of list.out.split("\n\n")) {
    const lines = block.split("\n");
    const value = (key: string): string | undefined => lines.find((l) => l.startsWith(`${key} `))?.slice(key.length + 1);
    const path = value("worktree");
    if (path === undefined || lines.includes("bare") || real(path) === real(here)) continue;
    // a worktree whose folder is gone is read as a branch. An unborn one has a zero commit.
    const head = value("HEAD") ?? "";
    const sha = /^0+$/.test(head) ? "" : head;
    const merge = value("branch")?.replace(/^refs\/heads\//, "") ?? sha.slice(0, 7);
    if (!existsSync(path)) {
      if (sha && git(root, ["merge-base", "--is-ancestor", sha, "HEAD"]).status !== 0) add(sha, `worktree ${path}`, merge);
      continue;
    }
    trees.push({ dir: join(path, prefix), label: `worktree ${path}`, sha, merge });
  }
  for (const line of heads?.out.split("\n") ?? []) {
    const [sha, name, symref] = line.split("\t");
    if (!sha || !name || symref) continue;
    const short = name.replace(/^refs\/(heads|remotes)\//, "");
    add(sha, `branch ${short}`, short);
  }
  return { trees, refs: [...refs.values()], prefix };
}

// the same header forms as the index: a bare ID or an ID in square brackets
const DEFINITION = [
  new RegExp(`^### Requirement:[ \\t\\f\\v]*(?:\\[(${REQ})\\]|(${REQ})\\b)`),
  new RegExp(`^#### Scenario:[ \\t\\f\\v]*(?:\\[(${SCN})\\]|(${SCN})\\b)`),
  new RegExp(`^# (${ADR})\\s`),
];
const ROW = new RegExp(`^\\|[^A-Za-z|]*(${ANY})\\b`);
const FENCE = /^\s*(```|~~~)/;

/** 094/D2 add the IDs that these lines of one file define. A header in a code fence is a sample. */
function defined(path: string, lines: Iterable<string>, out: Set<string>): void {
  let fenced = false;
  for (const line of lines) {
    if (path === RETIRED) {
      const row = ROW.exec(line);
      if (row) out.add(row[1]!);
    }
    if (FENCE.test(line)) fenced = !fenced;
    else if (!fenced) {
      for (const re of DEFINITION) {
        const m = re.exec(line);
        if (m) out.add((m[1] ?? m[2])!);
      }
    }
  }
}

/** The lines of git grep that can hold a definition, and the fence lines around them. One pattern is much faster than five. */
const GREP = `^(### Requirement:|#### Scenario:|# ${GREP_ADR}|\\|[^A-Za-z|]*(${GREP_KINDS})-|[[:space:]]*(\`\`\`|~~~))`;

/** Which files can define an ID: the spec, change, and decision globs of the index, and the retired IDs. */
function idFiles(cfg: Config): { bases: string[]; takes: (path: string) => boolean } {
  const globs = [...cfg.scan.specs, ...cfg.scan.changes, ...cfg.scan.decisions];
  const all = [...new Set([...globs.map(globBase), dirname(RETIRED)])].sort(cmpStr);
  const res = globs.map(globRe);
  const ignore = cfg.scan.ignore.map(globRe);
  return {
    bases: all.includes("") ? ["."] : all,
    takes: (path) => path === RETIRED || (anyMatch(res, path) && !anyMatch(ignore, path)),
  };
}

/** The names in a folder. A folder that does not exist has none. Another error calls `bad`. */
function names(dir: string, bad: () => void): string[] {
  try {
    return readdirSync(dir).sort(cmpStr);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && code !== "ENOTDIR") bad();
    return [];
  }
}

/** The IDs that the files on disk of one worktree define, so uncommitted files count. */
function treeIds(dir: string, files: ReturnType<typeof idFiles>, out: Set<string>, bad: () => void): void {
  const seen = new Set<string>();
  const visit = (rel: string): void => {
    for (const n of names(join(dir, rel), bad)) {
      const path = rel === "" ? n : `${rel}/${n}`;
      const abs = join(dir, path);
      let st;
      try {
        st = statSync(abs);
      } catch {
        continue; // a broken link
      }
      if (st.isDirectory()) {
        // a link to a folder is not followed, as in the index
        if (!SKIP_DIRS.has(n) && real(abs) === join(real(dir), path)) visit(path);
      } else if (!seen.has(path) && files.takes(path)) {
        seen.add(path);
        try {
          defined(path, readFileSync(abs, "utf8").split("\n"), out);
        } catch {
          bad();
        }
      }
    }
  };
  for (const base of files.bases) visit(base === "." ? "" : base);
}

/** The IDs that these commits define, or null when git gave an error. One call reads them all. */
function refIds(root: string, refs: Source[], files: ReturnType<typeof idFiles>): Set<string> | null {
  const r = git(root, ["grep", "-z", "-a", "-E", "--no-color", "-e", GREP, ...refs.map((x) => x.sha), "--", ...files.bases]);
  // exit 1 means no match
  if (!ran(r, [0, 1])) return null;
  const byFile = new Map<string, string[]>();
  for (const hit of r.out.split("\n")) {
    const at = hit.indexOf("\0");
    if (at < 0) continue;
    const key = hit.slice(0, at);
    const lines = byFile.get(key);
    if (lines) lines.push(hit.slice(at + 1));
    else byFile.set(key, [hit.slice(at + 1)]);
  }
  const out = new Set<string>();
  for (const [key, lines] of byFile) {
    const path = key.slice(key.indexOf(":") + 1);
    if (files.takes(path)) defined(path, lines, out);
  }
  return out;
}

/** REQ-IDS-008 the IDs defined in the other worktrees and unmerged branches. `warn` names each one that git or the disk refused. */
export function cloneIds(root: string, cfg: Config, warn: Warn): Set<string> {
  const c = clone(root, warn);
  const files = idFiles(cfg);
  const out = new Set<string>();
  for (const t of c.trees) {
    let failed = false;
    treeIds(t.dir, files, out, () => (failed = true));
    if (failed) warn(unread(t.label));
  }
  if (c.refs.length === 0) return out;
  const all = refIds(root, c.refs, files);
  if (all) return new Set([...out, ...all]);
  // the failed call names no branch, so read them one by one
  for (const ref of c.refs) {
    const ids = refIds(root, [ref], files);
    if (ids) for (const id of ids) out.add(id);
    else warn(unread(ref.label));
  }
  return out;
}

/** REQ-LOOP-031 another worktree, or a branch that HEAD does not contain (095/D6). */
export interface Place {
  /** `worktree <path>` or `branch <name>` */
  label: string;
  /** the folder of this project in a worktree that exists, or null */
  dir: string | null;
  /** the head or the tip, or the empty string */
  sha: string;
  /** what `git merge` takes */
  merge: string;
  /** true when HEAD here contains the commit */
  contained: boolean;
}

/** REQ-LOOP-041 the folder of this project in each other worktree. It reads no branch, because each `next` asks. */
export function otherTrees(root: string, warn: Warn): { label: string; dir: string }[] {
  return clone(root, warn, { branches: false }).trees;
}

/** The other worktrees, then the unmerged branches that no worktree has as its head. */
export function clonePlaces(root: string, warn: Warn): { places: Place[]; prefix: string } {
  const c = clone(root, warn);
  const heads = new Set(c.trees.map((t) => t.sha));
  const shas = [...heads].filter(Boolean);
  let ahead: Set<string> = new Set(shas);
  if (shas.length) {
    const r = git(root, ["rev-list", ...shas, "--not", "HEAD"]);
    if (ran(r)) ahead = new Set(r.out.split("\n"));
  }
  const places: Place[] = c.trees.map((t) => ({ label: t.label, dir: t.dir, sha: t.sha, merge: t.merge, contained: !ahead.has(t.sha) }));
  for (const r of c.refs) if (!heads.has(r.sha)) places.push({ label: r.label, dir: null, sha: r.sha, merge: r.merge, contained: false });
  return { places, prefix: c.prefix };
}

/**
 * REQ-LOOP-036 what `git merge` takes in another worktree, and whether these files here differ from the commit.
 * Null with no commit. One call of git gives both.
 */
export function headHere(root: string, files: string[]): { merge: string; dirty: boolean } | null {
  const r = git(root, ["--no-optional-locks", "status", "--porcelain=v2", "--branch", "--no-ahead-behind", "--untracked-files=all", "--", ...files]);
  if (!ran(r)) return null;
  const lines = r.out.split("\n").filter(Boolean);
  const value = (key: string): string => lines.find((l) => l.startsWith(`# ${key} `))?.slice(key.length + 3) ?? "";
  const oid = value("branch.oid");
  if (!/^[0-9a-f]+$/.test(oid)) return null;
  const branch = value("branch.head");
  return { merge: branch === "(detached)" ? oid.slice(0, 7) : branch, dirty: lines.some((l) => !l.startsWith("# ")) };
}

/**
 * One `git cat-file --batch` call for all these objects (095/D6). A missing object is null.
 * The whole result is null when git failed.
 */
export function catObjects(root: string, specs: string[]): (Buffer | null)[] | null {
  if (specs.length === 0) return [];
  const r = gitRaw(root, ["cat-file", "--batch"], specs.join("\n") + "\n");
  if (r.status !== 0 || r.broken) return null;
  const out: (Buffer | null)[] = [];
  let at = 0;
  for (let i = 0; i < specs.length; i++) {
    const end = r.out.indexOf(10, at);
    if (end < 0) return null;
    const m = /^[0-9a-f]+ \w+ (\d+)$/.exec(r.out.toString("utf8", at, end));
    at = end + 1;
    if (!m) {
      out.push(null);
      continue;
    }
    out.push(r.out.subarray(at, at + Number(m[1])));
    at += Number(m[1]) + 1;
  }
  return out;
}

/** The entries of a raw git tree. `bytes` is the length of an object name: 20, or 32 with SHA-256. */
export function treeEntries(tree: Buffer, bytes: number): { name: string; dir: boolean; oid: string }[] {
  const out: { name: string; dir: boolean; oid: string }[] = [];
  let at = 0;
  while (at < tree.length) {
    const nul = tree.indexOf(0, at);
    const head = tree.toString("utf8", at, nul);
    const space = head.indexOf(" ");
    out.push({ name: head.slice(space + 1), dir: head.slice(0, space) === "40000", oid: tree.toString("hex", nul + 1, nul + 1 + bytes) });
    at = nul + 1 + bytes;
  }
  return out;
}

const CHANGES = "openspec/changes";

/** REQ-CLI-019 the change folders, active and archived, of the other worktrees and unmerged branches. */
export function cloneChanges(root: string, warn: Warn): CloneChange[] {
  const c = clone(root, warn);
  const out: CloneChange[] = [];
  const add = (dir: string, source: string): void => {
    // the same rule as the index, on a file inside the folder
    const f = changeFolder(`${dir}/x.md`);
    if (f && f.dir === dir) out.push({ dir, name: f.name, source });
  };
  for (const t of c.trees) {
    let failed = false;
    for (const parent of [CHANGES, `${CHANGES}/archive`]) {
      for (const n of names(join(t.dir, parent), () => (failed = true))) {
        try {
          if (statSync(join(t.dir, parent, n)).isDirectory()) add(`${parent}/${n}`, t.label);
        } catch {
          // a broken link
        }
      }
    }
    if (failed) warn(unread(t.label));
  }
  for (const ref of c.refs) {
    const r = git(root, ["ls-tree", "-z", "-d", "--name-only", ref.sha, "--", `${CHANGES}/`, `${CHANGES}/archive/`]);
    if (!ran(r)) warn(unread(ref.label));
    else for (const dir of r.out.split("\0").filter(Boolean)) add(dir, ref.label);
  }
  return out;
}
