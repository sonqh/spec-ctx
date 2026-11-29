## Why

Issue #42 finding 1 says that a weak Verify gives a green loop. `task done` closes a task when its Verify command exits 0. Nothing checks that the command runs a test of the requirement that the task cites. The `weak-verify` rule catches only `true`, `:`, `exit 0`, and a lone `echo`.

A count over the 338 archived tasks of this repo gives this picture:

- 235 tasks run a test file with a `Covers:` tag for a cited REQ.
- 21 tasks run test files, and none of them covers a cited REQ.
- 82 tasks run no test file. Most run `bun run ci:local` or a docs lint.

Why now: the owner asked for finding 1 after the triage of issue #42. ADR-009 put gate and loop features back in scope.

## What Changes

- `check` gains the rule `verify-misses-req` for a ticked task of an active change. It fires when the Verify names test files and none of them has a `Covers:` tag for a cited REQ. It is hard in `--strict`, a warning in plain `check`, and `baseline write` records it (REQ-CHK-013).
- A passing `task done` prints that finding for the closed task on stderr, and `--json` gains `warnings` (REQ-TASK-014).
- `next` returns `repair` with the task and a `task reopen` command for the finding, before the gate (REQ-LOOP-021).

## Layer and benefit

- Layer 2, the loop, and the checks that keep the links true. The agent learns at `task done` that its Verify misses the cited REQ. Today it learns this only from a reviewer.
- Target: 0 `verify-misses-req` findings at the archive of each change from 072 on. The archive stop fails on the rule.

## Out of scope

- A rule for a Verify with no test file. Docs tasks and full suite runs such as `npm test` are valid, and a warning on 82 of 338 tasks is noise.
- A check per scenario. The index keeps the `Covers:` REQs of each test file, not its scenario IDs. Task 069/2.2 ran old tests of the same REQ, so this change would not catch it. Scenario IDs per test file are index work for a follow-up under ADR-010.
- Findings 2, 3, and 5 of issue #42.
