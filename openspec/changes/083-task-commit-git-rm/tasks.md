## 1. Fix

- [ ] 1.1 In `commitPaths` of `src/git/commit.ts`, count a path as tracked when the index lists it or `HEAD` holds it, from `git ls-tree -r -z --name-only HEAD`. A failed `ls-tree` gives an empty list. Add `tests/tasks/commit-git-rm.test.ts`. It runs in temp git repos with `SPECCTX_RERUN` cleared. Cases: a `git rm` deletion commits and `git status` is clean for it (SCN-TASK-013-7). A plain `rm` still commits. An unrelated staged file stays staged and out of the commit. A repo with no `HEAD` yet commits a new file. The untracked-left warning stays right after a `git rm` close. [REQ-TASK-013] [REQ-TASK-016] Verify: `bun run typecheck && bun test tests/tasks/commit-git-rm.test.ts tests/tasks/commit.test.ts tests/tasks/commit-left.test.ts`

## 2. Docs

- [ ] 2.1 Edit `docs/reference.md`: the commit row of `task done` says that a path removed with `git rm` counts. Add the entry for change 083 under `## Unreleased` in `CHANGELOG.md`. Write `docs/verification/083.md` with the measure ("084 needs 0 hand commits after a `git rm` task"), the cause, the proof run, and the files changed. [REQ-TASK-013] Verify: `node dist/cli.js lint tells --baseline 0 docs/reference.md docs/verification/083.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/reference.md docs/verification/083.md && bun test tests/gov tests/tasks/commit-git-rm.test.ts`

## 3. Close

- [ ] 3.1 Run the full CI steps on this machine. Fix any failure that the change caused. [REQ-TASK-013] Verify: `bun run ci:local`
