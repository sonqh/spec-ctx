## Context

`newIds` takes the highest number from the index and the retired IDs of one worktree (`src/ids/ids.ts`). `addQuestion` appends to one JSON list (`src/handoff/questions.ts`). `writeHandoff` renders `.ctx/handoff.md`, and git tracks that file. Only `reopened` and the start of the `done` window have no other source.

On this repository, one `git grep` over the 8 unmerged branches takes less than 0.1 seconds.

## Decisions

- D1 One module reads the rest of the clone: `src/git/refs.ts`. It lists the other worktrees with `git worktree list --porcelain`. It lists the branches under `refs/heads` and `refs/remotes` that HEAD does not contain. It searches files of a worktree on disk, so uncommitted specs count, and files of a branch with `git grep` and `git ls-tree`. It drops branches with an equal tip and uses one `git grep` call. It goes branch by branch only when that call fails. It joins the path of the project inside the repository. It sets `GIT_NO_LAZY_FETCH=1`, because `git grep` starts a fetch in a partial clone. It writes nothing. This follows ADR-003 and ADR-016 decision 7.
- D2 Only definitions count: requirement and scenario headers, ADR titles, and rows of `retired-ids.md`. A mention in prose does not count, because a sample like `REQ-IDX-999` would use up the numbers. This follows ADR-002.
- D3 `id new` keeps its stdout. When a branch or a worktree cannot be read, one stderr line names it. This follows ADR-008 item 5.
- D4 `new change` compares numbers, not names. OpenSpec accepts a second folder with one number, but `check` calls it a hard finding. The refusal comes earlier and prints the next free number. A name with no number behaves as upstream does. This follows ADR-014.
- D5 A question file is `.ctx/questions/<n>-<key>.json`. `<key>` is the first 6 hex digits of the sha256 of the time, the task, and the text. Two branches that take one `n` still write two files, so git merges them. This follows ADR-016 decision 9.
- D6 The number `n` stays, because a human types it. It is not unique after a merge, and it does not need to be. `resolve` takes `<n>-<key>` when two open questions have one `n`. Engine code names a question by `<n>-<key>` in both forms of the file. This follows ADR-016 decision 9.
- D7 `questions.json` gets no new question and no migration. A migration would conflict with each open branch that holds the old file. An open question in it resolves in place. The move from an old `handoff.md` skips items that start with `Q<n>`, because only a newer spec-ctx writes them. This follows ADR-016 decision 9.
- D8 Git ignores `.ctx/handoff.md`. `reopened` comes from the `reopens` of the evidence and from the reopen records in `.ctx/local/`. A fresh clone gets the same handoff facts from `handoff write`, except the start of the `done` window. This follows ADR-004, evidence is the record.
- D9 spec-ctx does not untrack the file by itself. `status` names the command, and the human runs it. A trial shows that `commit archive` puts an untracked handoff back into git, because HEAD still holds the path. `commitPaths` leaves out a path that git ignores and the index does not hold, and the caller prints it as left out. This follows ADR-012.
- D10 `n` is no order across branches. A trial with two plan questions of one `n` gave `start` or `plan_stop`, and only the file order decided. The newest question is the one with the latest `asked_at`. A tie goes to the higher `n`, then to the rejection. This follows ADR-006, a human stop holds.

## Lanes

A lane is one task group. No two lanes that can run at the same time share a file.

| Lane | Tasks | Starts after | Files |
| --- | --- | --- | --- |
| A Call sites | 1.1 | none | The `warn` argument in `src/cli/workflow.ts`, `src/cli/commands.ts`, `src/ids/ids.ts`, `src/planning/newchange.ts` |
| B Numbers | 2.1 to 2.3 | A | `src/git/refs.ts`, `src/ids/ids.ts`, `src/planning/newchange.ts` |
| C Questions | 3.1 to 3.4 | A | `src/handoff/`, `src/loop/`, `src/tasks/reverify.ts`, `src/git/commit.ts`, `src/cli/workflow.ts`, `src/cli/help.ts` |
| D Local view | 4.1, 4.2 | none for 4.1, A for 4.2 | `src/init/init.ts`, `src/cli/status.ts`, `src/cli/commands.ts` |
| E Close | 5.1 to 5.4 | B, C, D | Merge test, skills, docs, changelog, full CI |

- What must finish first? Lane A. It is one small task, so the other lanes wait only a short time.
- Which lanes are independent? A and 4.1 at the start. B, C, and D after A.
- Which shared files force a wait? `src/cli/workflow.ts` and `src/cli/commands.ts`. Lane A edits both first. Then lane C owns the first and lane D owns the second.
- Is one lane enough? No. The widest point has 3 lanes. The longest chain is A, C, E with 9 of the 14 tasks.

The engine does not read this table yet. Until step 3 ships, the lead starts each lane by hand in its own worktree, or one agent runs the tasks in file order.

## Risks / Trade-offs

- An old stale branch keeps its numbers taken. This leaves gaps, and gaps are harmless.
- A user on an older spec-ctx does not see the new question files. Then `next` can pass an open question or a rejection. A trial with 0.8.0 gave `start` where `ask` was due. So a project must upgrade every clone, its CI, and a pinned `npx` version at the same time. The changelog and the docs say this first.
- The reason of a reopen that nobody closed yet lives only on that machine. Today the handoff carries it to other clones. The task itself shows as open everywhere.
- The questions and answers no longer show on one page in GitHub. The files under `.ctx/questions/` hold the data.
- An open branch that tracks the handoff, such as PR #79, conflicts once when it merges this change.
- A `git pull` of the commit that untracks the handoff stops when the local handoff has edits. `git checkout -- .ctx/handoff.md` before the pull solves it. The pull then deletes the file, and `handoff write` makes it again.
