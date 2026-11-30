# Handoff
change: 078-id-families
current: none
base: 2026-11-30T10:35:03.986Z
as_of: none
done:
reopened:
open_questions:
- Q149 plan ready for 078-id-families. Approve to start the tasks? (task 078-id-families, 2026-11-30)
resolved:
- Q139 archive 075-native-planning? (task 075-native-planning, 2026-11-30) answer: PM and architect PASS; apply 4 small fixes before archive
- Q140 archive 075-native-planning? (task 075-native-planning, 2026-11-30) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS, architect PASS, review fixes applied and checked, ci:local 14/14
- Q141 plan ready for 076-no-openspec-cli. Approve to start the tasks? (task 076-no-openspec-cli, 2026-11-30) answer: round 1: architect FAIL (SCH-005/006 deltas, whole-ID match, shim isolation, recorder exemption, split 2.1), PM PASS with cuts
- Q142 plan ready for 076-no-openspec-cli. Approve to start the tasks? (task 076-no-openspec-cli, 2026-11-30) answer: round 2: PM PASS, architect FAIL on REQ-CHK-021 safety
- Q143 plan ready for 076-no-openspec-cli. Approve to start the tasks? (task 076-no-openspec-cli, 2026-11-30) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS round 2, architect PASS round 3 with two wording edits applied before build, gate --strict exit 0
- Q144 archive 076-no-openspec-cli? (task 076-no-openspec-cli, 2026-11-30) answer: PM and architect PASS with fixes: shim setup wipes markers, README new change step, ci:local on HEAD
- Q145 archive 076-no-openspec-cli? (task 076-no-openspec-cli, 2026-11-30) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS, architect PASS, review fixes applied and checked, ci:local 16/16 on HEAD with 0 OpenSpec calls
- Q146 plan ready for 077-task-commit-new-files. Approve to start the tasks? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes, changes applied before build
- Q147 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: architect FAIL: the printed fix (run task done again) hits 'task is done'; PM PASS
- Q148 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- and 138 more in .ctx/questions.json
next: 078/1.1  Parse and validate `[[ids.family]]` in `src/config.ts`, with the new test file `tests/index/families-config.test.ts`. Add `families` to `Config.ids`. Give one ConfigError line for each bad key.
evidence: 0 task(s), 0 command, 0 manual
