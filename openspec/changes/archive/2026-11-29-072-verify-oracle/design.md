# Design

## Context

- `parseVerify` in `src/verify/parse.ts` joins the code spans of a task line and reads a `cwd=<path>` prefix.
- `weakVerifyFindings` in `src/check/check.ts` walks the task entries of active changes (REQ-CHK-005).
- The index holds one `test` entry for each REQ of a `Covers:` line, with the file of the test.
- A task entry has `status` `done` when its checkbox is ticked.
- `next` returns `gate` with no task when `gate --strict` fails (`src/loop/next.ts`, step 8).

## Decisions

- D1 Test files of a Verify. A new module `src/check/oracle.ts` splits the command on white space and on `;`, `&`, `|`, `(`, `)`, `<`, and `>`. A quoted string stays one token. A token counts only when it holds `/` or `.`, so the word `test` of `npm test` never names a `test/` folder. The module removes the quotes, a `:<line>` suffix, and a trailing `/`. With a `cwd`, each token becomes `posix.normalize(join(cwd, token))`. A token `.` names the cwd, or the root with no cwd. A token names an indexed test file F in three cases. F equals the token. F starts with the token and `/`. The token holds `*` or `?`, and `globRe` of the token matches F. An indexed test file is a file with at least one `Covers:` line. The match is a pure function of the command and the index. Refs: REQ-CHK-013
- D2 `verify-misses-req`. The rule takes a ticked task of an active change with at least one cited REQ and a Verify that is not weak. It fires when the Verify names indexed test files and no named file has a `Covers:` line for a cited REQ. A Verify that names no indexed test file gives no finding. So a repo with no `Covers:` tags, or a Verify `npm test`, stays silent. The finding sits at the task line. Its detail lists the cited REQs. Refs: REQ-CHK-013
- D3 Levels and wiring. Hard in `--strict`. Plain `check` prints `warning: verify-misses-req <task> <file>:<line>`. `checkText` in `src/cli/commands.ts` reads the file from the third field for this rule, as for `weak-verify`. `BASELINE_RULES`, `DEBT_RULES`, and `TASK_DEBT_RULES` gain it. The hint in `RULES` is `Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers.` Refs: REQ-CHK-013, REQ-ADOPT-005, REQ-STAT-004
- D4 Ticked tasks only. At the plan stop, the new test file of an open task does not exist yet. A rule on open tasks would fail `check --strict` at every plan stop. After `task done` the file exists, and the next index build holds its `Covers:` line. Refs: REQ-CHK-013
- D5 `task done`. After a pass only, `task done` runs D2 for the closed task on the index it loaded. It prints the finding on stderr as `warning: verify-misses-req <task>: <hint>`. `--json` gains `warnings`, a list of `{rule, hint}`, only when a finding exists. The exit code and stdout stay the same. A manual close has no command, so it gets no finding. Refs: REQ-TASK-014
- D6 `next`. A new step after step 7, the open tasks, runs D2 on the change with the baseline applied. The first finding returns `repair`, state `oracle_missing`, the task, and the command `task reopen <task> "verify-misses-req: <REQs>"`. The reason names the rule, the task, the REQs, and the hint. After the reopen, `next` returns `start` for the task, and the agent fixes the Verify or the test. Refs: REQ-LOOP-021, REQ-LOOP-008
- D7 Goldens. The parity repo has an active change, `007-parity-plant`. Its one ticked task has Verify `true`, which is weak, so the rule skips it and the goldens stay. `help` lists no check rule, so the help goldens stay. A golden change needs `--record` and a note in `docs/verification/072.md`. Refs: REQ-CHK-013

## Risks / Trade-offs

- The token match is a guess. `bun test commit` filters by a substring, and D1 does not see a file there. The task then gets no finding.
- A test file with a `Covers:` tag for the cited REQ can still test old behaviour. The rule proves the link, not the test.
