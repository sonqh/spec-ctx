## 1. Upstream drift, #59

- [x] 1.1 In `scrub` of `scripts/record-archive-goldens.mjs`, map `✖` to `×`. Record and compare both pass through it (design D1). Add `tests/gov/compare-mark.test.ts`. It starts with `// Covers: REQ-GOV-028`. It runs the archive recorder in compare mode with a fake `SPECCTX_UPSTREAM_CMD` in a temp copy, as `tests/gov/compare-archive.test.ts` does. Cases: SCN-GOV-028-1 and SCN-GOV-028-2. [REQ-GOV-028] Verify: `bun test tests/gov/compare-mark.test.ts tests/gov/compare-archive.test.ts`

## 2. Commit, #64 and #57

- [x] 2.1 In `src/git/commit.ts`, a failed result keeps git stderr and stdout, for `git add` and `git commit`. Add `failText(result, retry)` that gives the stderr text of REQ-TASK-018 (design D2). Print it from `taskCommit` and `commitCommand` in `src/cli/workflow.ts`. Add `tests/tasks/commit-fail.test.ts`. It starts with `// Covers: REQ-TASK-018, REQ-TASK-013`. It runs in temp git repos with a `pre-commit` hook. Cases: SCN-TASK-018-1, SCN-TASK-018-2, and SCN-TASK-013-4 still holds. [REQ-TASK-018] [REQ-TASK-013] Verify: `bun run typecheck && bun test tests/tasks/commit-fail.test.ts tests/tasks/commit.test.ts tests/loop/commit-stop.test.ts`
- [x] 2.2 In `commitCommand` of `src/cli/workflow.ts`, the plan form collects `left out:` paths like the archive form (design D6). Add `--no-renames` to the `git diff` of `changedPaths` and `deletedSinceHead` in `src/git/commit.ts` (design D8). Add the case SCN-LOOP-020-7 to `tests/loop/commit-stop.test.ts`, with a `// Covers: REQ-LOOP-020` line. [REQ-LOOP-020] [REQ-TASK-013] Verify: `bun run typecheck && bun test tests/loop/commit-stop.test.ts tests/tasks/commit.test.ts tests/tasks/commit-git-rm.test.ts tests/tasks/commit-left.test.ts`

## 3. Repair diff, #54

- [x] 3.1 In `reopenEvidence` of `src/tasks/evidence.ts`, write `base` from `snapshotBase` into the local reopen record (design D3). In `taskFiles` of `src/tasks/files.ts`, use the record base when `.ctx/current.json` holds no base of the task. Join the carried diff of the record with the diff since any base (design D4). Add `tests/tasks/reopen-base.test.ts`. It starts with `// Covers: REQ-TASK-019, REQ-TASK-010`. Cases: SCN-TASK-019-1, SCN-TASK-019-2, and SCN-TASK-010-3. [REQ-TASK-019] [REQ-TASK-010] Verify: `bun run typecheck && bun test tests/tasks/reopen-base.test.ts tests/tasks/reopen-local.test.ts tests/tasks/files.test.ts tests/tasks/stale-by-tag.test.ts tests/loop/oracle-next.test.ts tests/loop/next.test.ts`

## 4. Lint input, #56

- [x] 4.1 In `src/lint/cli.ts`, `runTells` and `runSte` return the usage error of REQ-LINT-004 when no file is named and stdin holds only whitespace (design D5). Add `tests/lint/empty-input.test.ts`. It starts with `// Covers: REQ-LINT-004`. Cases: SCN-LINT-004-1, SCN-LINT-004-2, and SCN-LINT-004-3. [REQ-LINT-004] Verify: `bun run typecheck && bun test tests/lint/empty-input.test.ts tests/lint`

## 5. Docs, #63 and #62

- [x] 5.1 Edit `docs/reference.md`: drop `--tools` and `--no-animation` from `### Fresh project`. Add `tests/gov/reference-flags.test.ts`. It starts with `// Covers: REQ-GOV-029`. It reads the section and checks each `--<flag>` against `COMMAND_FLAGS.init` and `GLOBAL_FLAGS` of `src/cli/args.ts`. [REQ-GOV-029] Verify: `bun test tests/gov/reference-flags.test.ts && node dist/cli.js lint tells --baseline 0 docs/reference.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/reference.md`
- [x] 5.2 Edit `README.md`: add a short note at the end of `## Try it on your OpenSpec project`. It tells an agent that calls spec-ctx often to run `npm install -D spec-ctx` and call `npx spec-ctx` with no `-y`, with the measure of issue #62. The first example keeps `npx -y`. [REQ-GOV-014] Verify: `bun test tests/gov/own-repo.test.ts && node dist/cli.js lint tells --baseline 0 README.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation README.md`

## 6. Close

- [x] 6.1 Add the entry for change 086 under `## Unreleased` in `CHANGELOG.md`. It names issues #54, #56, #57, #59, #62, #63, and #64 part a. Write `docs/verification/086.md` with the cause, the proof run, and the files changed of each issue. [REQ-GOV-009] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/verification/086.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/verification/086.md`
- [x] 6.2 Run the full CI steps on this machine. Fix any failure that the change caused. [REQ-GOV-004] Verify: `bun run ci:local`
- [x] 6.3 Make three tests pass on macOS, where they fail on `main` too. The two SCN-DIST-024-1 tests in `tests/gate/upstream.test.ts` and `tests/gate/upstream-gate.test.ts` accept the shell line `not found` or `No such file or directory`. In `produce` of `scripts/record-planning-goldens.mjs`, `clean` maps the real path of the temp dir to `<root>` too, because macOS links `/var` to `/private/var`. The owner asked for this fix in 086 on 2026-12-09. [REQ-DIST-024] [REQ-GOV-022] Verify: `bun test tests/gate/upstream.test.ts tests/gate/upstream-gate.test.ts tests/gov/compare-planning.test.ts`
