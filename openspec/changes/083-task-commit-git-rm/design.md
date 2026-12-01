## Context

`taskCommitPaths` in `src/git/commit.ts` already lists the paths deleted since `HEAD`, from `deletedSinceHead`. `commitPaths` then keeps the paths that `git ls-files` lists. A path removed with `git rm` is in `HEAD` and not in the index, so it drops. `git commit --only -- <path>` would record the deletion, since `HEAD` holds the path.

## Decisions

- D1 `commitPaths` builds `tracked` from two lists: `git ls-files -z -- <paths>` and `git ls-tree -r -z --name-only HEAD -- <paths>`. Either list makes a path tracked. This extends 070/D3 and creates no ADR.
- D2 With no `HEAD` yet, `git ls-tree` fails. The code treats that as an empty list, so a repo with no commit behaves as before.
- D3 The guard `git diff --quiet HEAD -- <take>` stays. A deleted path differs from `HEAD`, so the guard passes it. A `git rm` path that returns to the work tree, git lists it as untracked. `commitPaths` runs `git add` on it first, so it matches `HEAD` and the guard returns `nothing`.
- D4 The untracked-left warning (077/D3) reads untracked files only. A deleted path is not untracked, so the warning stays right.
- D5 `git commit --only` takes the paths named after `--`. Staged additions and changes of other paths stay staged (070/D3).
- D6 `deletedSinceHead` lists every deletion under the root. Since 070/D2 a plain `rm` of an unrelated tracked file joins the task commit. After this fix a `git rm` of an unrelated file joins it too. A deletion joins the commit the same way for both. SCN-TASK-013-2 stays true, since it covers staged additions. Deletions follow 070/D2. A test pins the case.

## Risks / Trade-offs

- A task that names a path that `HEAD` holds and that no longer exists, for any reason, now commits its deletion. This is the wanted result, since the path is in the task list.
- `git ls-tree` adds one git call for each commit. The cost is small.
