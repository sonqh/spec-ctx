## Context

`taskFiles` in `src/tasks/files.ts` builds the evidence `files` and `diff`. `skipPath` drops any basename `tasks.md`. `taskCommitPaths` in `src/git/commit.ts` turns the evidence into the commit paths. `commitPaths` adds untracked paths that are in that list. A path outside the list never reaches the commit. `taskCommit` in `src/cli/workflow.ts` runs the commit after the evidence. `changedSkillCopies` reads `.claude/skills` only. `.agents/skills` is not in the `EXCLUDE` list of `changedSince`, so a task with a base already sees those copies. Only a task with no base misses them.

## Decisions

- D1 `skipPath` skips only `openspec/changes/<name>/tasks.md` and `openspec/changes/archive/<name>/tasks.md`, in root-relative form. A subfolder root gives the same form. `taskCommitPaths` still adds `tasksFile` of the change, so the checkbox edit stays in the commit. This narrows 066/D5 and creates no ADR.
- D2 `changedSkillCopies` reads `.agents/skills` as well as `.claude/skills`. The `.claude` exclusion in `changedSince` stays, because the evidence must not hold skill copies. `.agents` needs no other handling.
- D3 A new function `untrackedLeft` in `src/git/commit.ts` lists `git ls-files -o --exclude-standard -- .`, drops the `.ctx/` paths in code, and sorts with `cmpStr`. The calls of `commit.ts` run with `--literal-pathspecs` (070/D3), so a `:!.ctx` pathspec would match a file of that name and exclude nothing. A closed task refuses a second `task done`, so the fix names `task reopen`. `taskCommit` calls it after the commit and prints one stderr line: `warning: untracked files left out of the commit: <list>. Name each in the task line, then run task reopen <id> "<why>" and task done <id>.` The list shows 5 paths and then `and N more`. It runs for the commit result `committed` and `nothing`, not for `no-git`. Under `--json` it prints no line, as the `warnings` of `task done` do. The `--manual` close calls `taskCommit` too, so it prints the same line. This is a warning only. `next` reports no new state, because a work tree with untracked files is normal between tasks and a state would block the loop. The commit adds no path beyond D1 and D2.
- D4 The commit of a task with no `task start` stays as it is: named and Verify files. The warning is the fix for it, since an automatic add would take unrelated files.

## Risks / Trade-offs

- A fixture `tasks.md` now enters the evidence `files`. A later edit of it makes the task stale. This is correct, since the file is work.
- The warning also fires for a file that a later task will own. The line says so only by the fix text. The cost is one stderr line.
