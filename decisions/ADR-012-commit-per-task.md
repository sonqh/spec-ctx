# ADR-012 Commit per task

Status: accepted. Date: 2026-11-29. The owner accepted it on 2026-11-29 in session. It keeps every decision of ADR-003 and ADR-006.

## Context

The loop closes a task with `task done`, but the engine writes no commit. Each change so far landed as one commit of 22 to 44 files, so a revert removes the whole change. The owner wants one commit for each scope of work, so a revert removes one task and nothing else.

Since change 066, the evidence of a task holds three sets of files. The task line names the first set and its Verify command names the second. The third is the files that the diff touched since `task start`. The engine knows the scope of a task without a guess.

## Decision

1. The engine may write git commits. It never pushes, never amends, never rebases, and never changes a commit it did not write.
2. `[loop] commit` in `spec-ctx.toml` opts in. The values are `"off"` and `"task"`. The default is `"off"`, because a tool that a stranger adopts must not commit without a word from them. This repository sets `"task"`.
3. A change has three kinds of commits.
   - The plan commit holds the change folder and the session files, after the human approves the plan.
   - A task commit holds the files of the evidence, the evidence file, and the `tasks.md` of the change. `task done` writes it after a pass. It commits those paths only, so other staged work stays staged.
   - The archive commit holds every change in the tree, after the archive steps.
4. A task commit never holds `.ctx/handoff.md` or `.ctx/questions.json`. Those files change after each task. In every task commit, a revert of a middle commit would conflict on them.
5. A failed commit never undoes a task. `task done` still writes the evidence and sets the box, and it prints the git error on stderr.
6. No LLM call writes a commit message. The engine builds the message from the task line.

## Consequences

- `git revert <sha>` of a task commit removes the code, the tests, the evidence, and the checkbox of that task together. The loop then sees the task as open, and `next` returns `start` for it.
- Two tasks that edit one file give two commits on that file. A revert of the first can conflict, as in any git history.
- A file that the user edited during a task, outside the task, joins the task commit when the diff since `task start` holds it. The rule of change 066 already records it in the evidence.
- The skills call `specctx commit plan <c>` and `specctx commit archive <c>` at the two stops. With `[loop] commit = "off"` both print `commit: off` and write nothing.
