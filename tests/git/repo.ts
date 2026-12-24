// Temp git repositories for the tests of the clone reader. Nothing writes outside the temp dir.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { cleanEnv } from "../helpers.ts";

const ENV = () =>
  cleanEnv({
    GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid",
  });

export const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, env: ENV(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

export function put(root: string, rel: string, text: string): void {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
}

/** the text of the evidence that `task done` writes for a task with a Verify command, as far as REQ-CHK-026 reads it */
export const proof = (task: string, over: Record<string, unknown> = {}): string =>
  JSON.stringify({ task, kind: "command", verify: { command: "true", exit: 0 }, files: {}, at: "2026-02-01T00:00:00Z", ...over });

export const reqHeader = (id: string): string => `### Requirement: ${id} Title\nText.\n`;

export interface Repo {
  /** the temp dir that holds everything */
  tmp: string;
  /** the top of the main worktree */
  top: string;
  commit: (at?: string) => void;
  /** a new branch from main with these files, then back to main */
  branch: (name: string, files: Record<string, string>) => void;
  cleanup: () => void;
}

/** A repository on `main` with one commit. `commit: false` gives a repository with no commit. */
export function repo(o: { commit?: boolean } = {}): Repo {
  const tmp = realpathSync(mkdtempSync(join(tmpdir(), "specctx-clone-")));
  const top = join(tmp, "repo");
  mkdirSync(top);
  git(top, "init", "-q", "-b", "main");
  const commit = (at = top): void => {
    git(at, "add", "-A");
    git(at, "commit", "-q", "--allow-empty", "-m", "c");
  };
  if (o.commit !== false) {
    put(top, "README.md", "x\n");
    commit();
  }
  return {
    tmp,
    top,
    commit,
    branch: (name, files) => {
      git(top, "checkout", "-q", "-b", name, "main");
      for (const [rel, text] of Object.entries(files)) put(top, rel, text);
      commit();
      git(top, "checkout", "-q", "main");
    },
    cleanup: () => rmSync(tmp, { recursive: true, force: true }),
  };
}

/** Delete the loose object of one file of a branch, so git fails when it reads the branch. */
export function breakBlob(top: string, ref: string, rel: string): void {
  const sha = git(top, "rev-parse", `${ref}:${rel}`);
  rmSync(join(top, ".git/objects", sha.slice(0, 2), sha.slice(2)));
}
