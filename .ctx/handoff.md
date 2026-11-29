# Handoff
change: 071-one-evidence-file
current: none
base: 2026-11-29T09:43:24.197Z
as_of: none
done:
reopened:
- 070/1.2 architect diff review: comment placement and the recorded deletion window (at 2026-11-29T09:47:02.039Z)
- 070/2.1 architect diff review: comment placement and the recorded deletion window (at 2026-11-29T09:47:15.511Z)
- 070/3.1 architect diff review: comment placement and the recorded deletion window (at 2026-11-29T09:47:26.083Z)
open_questions:
resolved:
- Q115 plan ready for 067-archive-hygiene. Approve to start the tasks? (task 067-archive-hygiene, 2026-11-07) answer: Bug fix plan. Architect review applied: placeholder-purpose is a warning, delta-without-purpose hard in strict, gate rows kept or replaced as one set, spec_chars from the day file, README edited only with all three anchors, check-strict golden recorded in 1.1. check and gate strict pass.
- Q116 archive 067-archive-hygiene? (task 067-archive-hygiene, 2026-11-07) answer: Architect archive review applied: stats --write --change keeps the other rows and leaves README, next applies the baseline to the purpose rule, README skip prints a note. End-to-end archive guidance kept every old metrics row. Gate, parity, ci:local pass.
- Q117 plan ready for 068-impact. Approve to start the tasks? (task 068-impact, 2026-11-07) answer: PM and architect reviews applied. Default plan includes archived Verify commands whose path tokens exist, capped at 10 with --all (lead decision for the ADR-010 goal). Reason reuses the structural task names prefix. Verify text from the index. Condition: npm package specs are not path tokens; fix in task 1.1 with a test. check and gate strict pass.
- Q118 archive 068-impact? (task 068-impact, 2026-11-07) answer: Architect archive review applied: namesMissingPath skips globs, redirects, regexes, jq paths and trailing dots; verifyFiles unchanged. Measure redone: 43 default-plan commands exit 0, p95 60 ms. Gate, parity, ci:local pass.
- Q119 plan ready for 069-issue-fixes. Approve to start the tasks? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q120 archive 069-issue-fixes? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q121 archive 069-issue-fixes? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q122 plan ready for 070-commit-per-task. Approve to start the tasks? (task 070-commit-per-task, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q123 archive 070-commit-per-task? (task 070-commit-per-task, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q124 plan ready for 071-one-evidence-file. Approve to start the tasks? (task 071-one-evidence-file, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- and 114 more in .ctx/questions.json
next: 071/1.1  Write `tests/tasks/reopen-local.test.ts` first for SCN-TASK-005-1, SCN-TASK-005-2, SCN-TASK-010-1, and SCN-TASK-010-2. Replace `retireEvidence` in `src/tasks/evidence.ts` with a function that writes the local record and deletes the evidence file. Fold the record into `writeEvidence`. Read it first in `carried` of `src/tasks/files.ts`. Update `task reopen` in `src/cli/workflow.ts` and the old reopen tests in `tests/tasks/reopen.test.ts`.
evidence: 0 task(s), 0 command, 0 manual
