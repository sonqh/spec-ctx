# Handoff
change: 082-openspec-gate-opt-in
current: none
base: 2026-12-01T07:26:53.218Z
as_of: none
done:
reopened:
- 081/1.1 archive review fixes from PM and architect (at 2026-12-01T07:29:06.446Z)
- 081/3.1 archive review fixes from PM and architect (at 2026-12-01T07:29:12.596Z)
open_questions:
- Q157 plan ready for 082-openspec-gate-opt-in. Approve to start the tasks? (task 082-openspec-gate-opt-in, 2026-12-01)
resolved:
- Q147 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: architect FAIL: the printed fix (run task done again) hits 'task is done'; PM PASS
- Q148 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q149 plan ready for 080-readme-truth. Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: round 1: PM FAIL (try-it still demos the loop; REQ-GOV-018 goes false at release; no Limits section; Quickstart links lost), architect PASS with changes
- Q150 plan ready for 080-readme-truth. Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS round 2, architect PASS round 2; three small text fixes applied before build
- Q151 plan ready for 080-readme-truth (re-plan under the owner brief of 2026-12-01). Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: re-plan round 1: PM FAIL (order, stale evidence missing, line cap, homes for status/version/report), architect PASS with test changes
- Q152 plan ready for 080-readme-truth (round 4, PM and architect fixes). Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS (re-plan round 2); two wording fixes applied by the lead
- Q153 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: PM FAIL (proof wording), architect PASS with text fixes; apply before archive
- Q154 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM and architect findings applied, verified by the lead line by line; ci:local 16/16
- Q155 plan ready for 081-scenario-match-by-name. Approve to start the tasks? (task 081-scenario-match-by-name, 2026-12-01) answer: Owner approved the build on 2026-12-01. PM and architect approved with changes, applied at 273d6e6.
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- and 146 more in .ctx/questions.json
next: 082/1.1  Make the old variable inert in the tests before it gets an effect. Edit `tests/helpers.ts`: set `OPENSPEC_STUB` to the empty string and retag its comment from REQ-DIST-020 to REQ-DIST-021. An empty value is off, and `tests/preload.ts` gains `delete process.env.SPECCTX_OPENSPEC` next to its journal line. The `SPECCTX_OPENSPEC: OPENSPEC_STUB` entries in `tests/journal/signals.test.ts`, `tests/journal/cli-report.test.ts`, `tests/cli/color.test.ts`, and `tests/cli/startup.test.ts` need no edit. Delete each line `process.env.SPECCTX_OPENSPEC = ...;` from `tests/gate/rerun-cli.test.ts`, `tests/tasks/commit.test.ts`, `tests/baseline/baseline.test.ts`, `tests/cli/gate-length.test.ts`, `tests/cli/run-repo.test.ts`, `tests/cli/run-prefix.test.ts`, `tests/cli/nextstep.test.ts`, `tests/check/deferred.test.ts`, and these files under `tests/loop/`: `window`, `plan-stop`, `plan-flag`, `gate-strict`, `stale`, `fail-reason`, `gate-rerun-line`, `oracle-next`, `purpose-stop`, `archive-stop`, `repair-verify`, `archive-command`, and `cap-resolve`. In `tests/gov/gate-log.test.ts` drop the `SPECCTX_OPENSPEC: "true"` entry. Leave `tests/loop/next.test.ts`, which runs only `next`. Files that name a path of the stub keep their stub writes. Task 2.2 owns the other files that set the variable: `tests/cli/gate.test.ts`, `tests/loop/planning.test.ts`, and `tests/init/init.test.ts`.
evidence: 0 task(s), 0 command, 0 manual
