# Design

## Context

- `runVerify` in `src/verify/run.ts` collects stdout and stderr in arrival order as `output`. `task done` prints `tail(output)`, 20 lines.
- `status` in `src/cli/status.ts` reads `current` from `.ctx/handoff.md`. `task start` writes `.ctx/current.json`.
- `migrateQuestions` in `src/handoff/handoff.ts` runs only inside `writeHandoff`.
- `findTask` in `src/tasks/tasks.ts` matches the ID as typed after `resolveTaskId`.
- `longRequirements` in `src/cli/gate.ts` runs only as gate step 5.

## Decisions

- D1 Verify log. `task done` writes `output` to `.ctx/local/verify.log` after each run, on a pass, a failure, or a timeout. A new run replaces the file. `.ctx/local/` is the folder of the run journal. It holds a `.gitignore` with `*` (REQ-JRN-003), so the log never reaches git, also in a repo set up before this change. `task done` makes the folder and the ignore file with the helper of the journal, without the check of `SPECCTX_JOURNAL`. Paths stay as the command printed them, because the log is local. On a failure or a timeout the text output adds `full output: .ctx/local/verify.log` after the tail and before the refusal line. The refusal and the blocked line keep their places. `--json` adds `log`. A log that cannot be written leaves `log` null and prints no `full output:` line, as the journal fails silently. The tail stays at 20 lines. `task verify` writes no log, so its help line `Write nothing.` stays true. Refs: REQ-TASK-011, REQ-TASK-003, ADR-006
- D2 Executable alias. `bin` maps both `specctx` and `spec-ctx` to `dist/cli.js`. `npx spec-ctx` still picks the bin with the package name. The README uses `npx -y spec-ctx` and `specctx`, which both work today, so the README keeps its examples. Refs: REQ-DIST-019, ADR-001
- D3 Status. `status` reads `task` from `.ctx/current.json` when the file parses and names a task. Else it reads the handoff as before. The `current:` line moves out of the `handoff` block of `statusLines`, so it shows with no `handoff.md` too. Refs: REQ-HND-003
- D4 Migration. `handoff.ts` exports `ensureMigrated(root)`, which wraps `migrateQuestions` and returns the count. It stays in `handoff.ts`, because it needs `parseHandoff` and `handoff.ts` already imports `questions.ts`. `askQuestion` and `resolve` in `handoff.ts` call it first. `handoff ask` prints the `migrated` line when the count is above 0. `task done` calls it before it adds a cap question, with no output. The pass path needs no call. Only `addQuestion` writes a cap question, into `questions.json` with `stage: cap`, and a migrated question has no stage, so `isCapQuestion` never matches one. Refs: REQ-HND-002
- D5 Short task number. When the ID has no `/` and no task matches, `findTask` collects active tasks whose ID ends with `/<id>`. One match wins. Two or more exit 2 with `no task <id>. Did you mean <a> or <b>?`. Three or more read `<a>, <b> or <c>`. The IDs go in code point order. An archived task never matches a short number. The callers are `task start`, `task done`, `task verify`, `task reopen`, and the task input of `bundle`. An exact match is tried first, so a full ID keeps its meaning. Refs: REQ-TASK-012, REQ-IDX-005
- D6 Spec length in check. `longRequirements` moves to `src/check/length.ts` and returns the line of the header. `check --strict` adds a `spec-length` finding per long requirement with its ID and the detail `<n> chars (limit 500)`. `markdownFiles` moves to `src/util/markdown.ts`, so `length.ts` imports nothing from the gate. `gate.ts` exports both again for old callers. The gate step stays for a gate run without `--strict`, with its output unchanged. `gate --strict` now stops at the `check` step on a long requirement, so SCN-CLI-005-1 runs plain `gate`. Refs: REQ-CHK-012, REQ-CLI-005
- D7 Named skip. The summary of `help gate` gains one sentence: the lint step skips `ste:synonym-rotation`. The reference says the same and names `ORACLE_SHA` of `tests/lint/parity.sh` as the commit that the port matches. The help golden changes only in those lines. Refs: REQ-CLI-011, REQ-LINT-001

## Risks / Trade-offs

- A second bin name adds one more name to the PATH of a global install. Both names run the same file.
- `check --strict` can now fail where it passed. The gate already failed on the same text, so no green gate turns red.
