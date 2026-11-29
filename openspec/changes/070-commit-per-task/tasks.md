## 1. Config and the task commit

- [x] 1.1 Write `tests/config.test.ts` cases for SCN-LOOP-020-1 and the default. Add `commit` to `loop` in `src/config.ts` and to the `init` template with a comment. Set `commit = "task"` in `spec-ctx.toml` of this repo after task 2.2 closes, not before. [REQ-LOOP-020] Verify: `bun run build && bun test tests/config.test.ts tests/init && bun run typecheck`
- [x] 1.2 Write `tests/tasks/commit.test.ts` first for SCN-TASK-013-1 to SCN-TASK-013-6 in temp git repos with `core.hooksPath` set to a temp dir. Add `src/git/commit.ts` with `commitPaths` and `taskCommitPaths`. Call it from `task done` in `src/cli/workflow.ts` after a pass, a manual close, and a repair run. [REQ-TASK-013] Verify: `bun run build && bun test tests/tasks tests/loop && bun run typecheck`

## 2. Stop commits and the skill

- [x] 2.1 Write `tests/loop/commit-stop.test.ts` first for SCN-LOOP-020-2 to SCN-LOOP-020-6. Add the `commit` command with `task`, `plan`, and `archive` to `src/cli/args.ts` and `src/cli/commands.ts`. Add its help record in Strict mode to `src/cli/help.ts`. Add the command to `tests/cli/root.test.ts`. Record the help golden with `SPECCTX_HELP_RECORD=1 bun test tests/cli/help.test.ts`. [REQ-LOOP-020, REQ-CLI-006] Verify: `bun run build && bun test tests/loop tests/cli && bun run typecheck && bash tests/parity/run.sh`
- [x] 2.2 Add the two commit steps to `skills/specctx-run/SKILL.md`. Run `bun run build && node dist/cli.js init --skills --force` to refresh the copies. Add SCN-SKL-007-1 to `tests/skills/overrides.test.ts`. [REQ-SKL-007] Verify: `bun run build && bun test tests/skills tests/init && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation skills/specctx-run/SKILL.md`

## 3. Docs and record

- [ ] 3.1 Add `[loop] commit` and the `commit` command to `docs/reference.md`. Add the CHANGELOG entry under `## Unreleased`. Write `docs/verification/070.md` with the measure of the proposal. It holds the commit count and the files in each task commit. It also shows a revert of one task commit in a temp clone. [REQ-TASK-013, REQ-LOOP-020] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/070.md decisions/ADR-012-commit-per-task.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation CHANGELOG.md docs/reference.md docs/verification/070.md decisions/ADR-012-commit-per-task.md && bun test tests/gov`
