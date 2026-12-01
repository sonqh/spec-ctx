## Why

With `[loop] commit = "task"`, `task done` misses a file that the task removed with `git rm`. In change 082, task 2.2 deleted `tests/cli/legacy-key.test.ts` with `git rm`. Commit 71a6a9f left the staged deletion out. The lead committed it by hand.

The cause is in `commitPaths` of `src/git/commit.ts`. It keeps only the paths that `git ls-files` lists, which is the index. `deletedSinceHead` finds the deletion. But `git rm` takes the path out of the index, so the path drops from the commit list. A plain `rm` works, because the path stays in the index.

## What Changes

- A path counts as tracked when the index lists it or `HEAD` holds it. Then `git commit --only` records the deletion.
- A repo with no `HEAD` yet keeps its rule: only the index counts.
- The guard for "nothing changed" and the untracked-left warning of REQ-TASK-016 stay as they are.
- Staged additions and changes of other paths stay staged and out of the commit.
- A deletion joins the commit the same way for `rm` and `git rm`, even for an unrelated tracked file (design D6).

## Layer and benefit

Layer 2, a bug fix (ADR-007 item 3). The skills close a task and trust that its commit holds the work. The measure is a check on the next change with a `git rm` task: it needs 0 hand commits. A test pins it.

## Out of scope

- No automatic `git add` or `git rm` of any path.
- No change of which paths a task owns.
- No new `next` state.
