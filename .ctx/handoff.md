# Handoff
change: 079-amendment-edges
current: none
base: 2026-11-30T17:20:58.714Z
as_of: none
done:
reopened:
open_questions:
- Q153 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01)
resolved:
- Q143 plan ready for 076-no-openspec-cli. Approve to start the tasks? (task 076-no-openspec-cli, 2026-11-30) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS round 2, architect PASS round 3 with two wording edits applied before build, gate --strict exit 0
- Q144 archive 076-no-openspec-cli? (task 076-no-openspec-cli, 2026-11-30) answer: PM and architect PASS with fixes: shim setup wipes markers, README new change step, ci:local on HEAD
- Q145 archive 076-no-openspec-cli? (task 076-no-openspec-cli, 2026-11-30) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS, architect PASS, review fixes applied and checked, ci:local 16/16 on HEAD with 0 OpenSpec calls
- Q146 plan ready for 077-task-commit-new-files. Approve to start the tasks? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes, changes applied before build
- Q147 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: architect FAIL: the printed fix (run task done again) hits 'task is done'; PM PASS
- Q148 archive 077-task-commit-new-files? (task 077-task-commit-new-files, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q149 plan ready for 078-id-families. Approve to start the tasks? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes; changes applied before task 1.1
- Q150 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: PM and architect PASS; fix 3 correctness findings and add kind-without-entry before archive
- Q151 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q152 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: round 1: PM FAIL (latest-amendment rule picks stale text in a mixed chain), architect FAIL (target set, sort key, edge reasons, bundle --block)
- and 142 more in .ctx/questions.json
next: 079/1.1  Read the edge lines. Edit `src/index/types.ts` to add `amends` and `supersedes` to `Entry`. Edit `src/index/scan.ts` to read the two lines in the block loop of `Refs:` and to join each target to `refs`. Add the test file `tests/index/amend-scan.test.ts`. Build the tags in it with `TAG` and `COVERS`.
evidence: 0 task(s), 0 command, 0 manual
