# Handoff
change: 079-amendment-edges
current: 079/3.2
base: 2026-12-01T01:44:12.558Z
as_of: 2026-12-01T01:45:58.293Z
done:
- 079/1.1
reopened:
- 079/1.1 Verify no longer names kinds-scan.test.ts, which task 3.2 edits (at 2026-12-01T01:45:54.736Z)
open_questions:
- Q154 079 paused on 2026-12-01 by the owner for a direction review (ADR-014). Resume or drop after the owner decides. (task 079-amendment-edges, 2026-12-01)
resolved:
- Q144 archive 076-no-openspec-cli? (task 076-no-openspec-cli, 2026-11-30) answer: PM and architect PASS with fixes: shim setup wipes markers, README new change step, ci:local on HEAD
- Q145 archive 076-no-openspec-cli? (task 076-no-openspec-cli, 2026-11-30) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS, architect PASS, review fixes applied and checked, ci:local 16/16 on HEAD with 0 OpenSpec calls
- Q146 plan ready for 077-task-commit-new-files. Approve to start the tasks? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes, changes applied before build
- Q147 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: architect FAIL: the printed fix (run task done again) hits 'task is done'; PM PASS
- Q148 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q149 plan ready for 078-id-families. Approve to start the tasks? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes; changes applied before task 1.1
- Q150 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: PM and architect PASS; fix 3 correctness findings and add kind-without-entry before archive
- Q151 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q152 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: round 1: PM FAIL (latest-amendment rule picks stale text in a mixed chain), architect FAIL (target set, sort key, edge reasons, bundle --block)
- Q153 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS round 2, architect PASS round 2; three text fixes applied before build
- and 143 more in .ctx/questions.json
next: 079/3.2  Prove the measure on the fixture. Edit `tests/fixtures/families-repo/docs/spec/fr.md`, `tests/fixtures/families-repo/docs/spec/amendments.md`, and `tests/fixtures/families-repo/labelled.json`, and add the fixture file `tests/fixtures/families-repo/stale.json` with the stale marker strings. Give one FR a chain amendment and a direct amendment. Edit `tests/query/kinds.test.ts` for the labelled test with an ID that must stay out and a stale marker that must not print. Edit `tests/index/kinds-scan.test.ts`, `tests/check/sites.test.ts`, and `tests/check/kind-warning.test.ts` only where the new entries change a count. No test leaves a `.ctx/` under the fixture.
evidence: 4 task(s), 4 command, 0 manual
