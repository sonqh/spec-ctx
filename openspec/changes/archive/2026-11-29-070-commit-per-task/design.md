# Design

## Context

- `writeEvidence` in `src/tasks/evidence.ts` writes `.ctx/evidence/<c>/<t>.json` with `files` (path to digest) and `diff` (paths).
- `task done` in `src/cli/workflow.ts` writes the evidence, sets the box, and clears `current.json` after a pass.
- `src/tasks/files.ts` already runs git with the repo variables of a hook removed.
- `[loop]` holds `max_attempts` and `archive` (REQ-LOOP-003).

## Decisions

- D1 Config. `[loop] commit` takes `"off"` or `"task"`. Another value exits 2 with `loop.commit must be "off" or "task".` `init` writes `commit = "off"` with a comment. Refs: REQ-LOOP-020, ADR-012
- D2 Task paths. The paths come from the evidence: the keys of `files` and the `diff` paths. Git adds the paths deleted since `base.head` inside the root. The task adds its evidence file, its `reopened-N` files, and the `tasks.md` of the change. `keep()` of `files.ts` drops a path that is no file, so a deleted file or the old side of a rename comes only from the deleted list. The fail files of the task match `*.fail-*.json` in `.ctx/evidence/.gitignore`, so they stay out. No other path under `.ctx/` joins. The evidence skips `.claude/`, so the tracked skill copies that changed under `.claude/skills/` join from git. An untracked file under `.claude/` never joins. Refs: REQ-TASK-013, ADR-012
- D3 Git steps. Every call runs as `git --literal-pathspecs`, so a file named `:x` is a plain path. The repo variables of a hook stay out, as in `files.ts`. `git add` runs only on the untracked paths that exist and that git does not ignore. Then `git commit --only -m <msg> -- <paths>` commits the tracked and the added paths alone, deleted ones included. A path that is neither tracked nor on disk drops. No changed path prints `commit: nothing to commit`. Refs: REQ-TASK-013
- D4 Message. The subject is `<task id>: <task text>`, at most 72 characters in all, cut with `...`. The text is the task line after the number, up to the first `[`, trimmed. The body has `Refs: <REQ IDs>` and `Verify: <command>`. `git log --grep REQ-X` then finds the commits of a requirement. Refs: REQ-TASK-013, ADR-012
- D5 Output. After the done line, text prints `commit: <short sha>`. With `"task"`, `--json` adds `commit`, the full SHA or null. With `"off"` the key is absent. A failed git step prints `specctx: commit failed: <first line of git stderr>. Run specctx commit task <id> to retry.` on stderr, keeps the evidence and the box, and exits 0. No git repository prints `commit: skipped (no git repository)`. Refs: REQ-TASK-013, ADR-012
- D6 Which runs commit. A passing `task done`, a `task done --manual`, and a repair run all commit with `"task"`. `specctx commit task <id>` builds the paths again from the evidence of a done task and commits them, for a retry after a failed commit. Refs: REQ-TASK-013, REQ-LOOP-020
- D7 Stop commits. `specctx commit plan <c>` commits the change folder, the new or changed files under `decisions/`, `.ctx/handoff.md`, and `.ctx/questions.json`, with the subject `plan: <c>`. `specctx commit archive <c>` commits the changed and untracked files, not ignored, under `openspec/`, `decisions/`, `docs/`, `.ctx/`, and the root files `CHANGELOG.md` and `README.md`, with the subject `archive: <c>`. Both use the steps of D3 inside the project root. The archive commit prints `left out: <path>` for each other changed path, so a stray file stays visible and uncommitted. `<c>` takes the key or the folder name, and the archive form finds the folder under `archive/`. With `"off"` all three forms print `commit: off` and exit 0. Refs: REQ-LOOP-020
- D8 Skill. The plan step of `specctx-run` runs `specctx commit plan <c>` after the human approves. The archive step runs `specctx commit archive <c>` after `handoff write`. Refs: REQ-SKL-007

## Risks / Trade-offs

- A hook that runs a long check adds its time to each `task done`. The user can drop the hook or keep `"off"`.
- An edit outside the task, inside the diff window, joins the task commit. The evidence holds it too, so the commit and the evidence agree.
- A pre-commit hook runs on each task commit. The hook of this repo runs `check --strict`, the linters, and `openspec validate` over the network, so each `task done` takes that time too. `SPECCTX_SKIP_PUSH_GATE` covers the push hook only.
- A revert of a task commit can leave `check --strict` findings when a later task holds the same files in its evidence. The test of SCN-TASK-013-6 uses a task whose files no other task holds.
