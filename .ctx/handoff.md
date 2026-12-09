# Handoff
change: 087-context-first-touch
current: none
base: 2026-12-09T15:26:44.574Z
as_of: none
done:
reopened:
open_questions:
- Q168 plan ready for 087-context-first-touch. Approve to start the tasks? (task 087-context-first-touch, 2026-12-09)
resolved:
- Q158 archive 082-openspec-gate-opt-in? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q159 plan ready for 083-task-commit-git-rm. Approve to start the tasks? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this fix on 2026-12-01.
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- Q161 plan ready for 084-upstream-compat-contract. Approve to start the tasks? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved. PM and architect approved with changes, applied in d613b3a. The owner accepted the weekly cost (about 40 Actions minutes a month) and the issues: write grant to the report job on 2026-12-01.
- Q162 archive 084-upstream-compat-contract? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q163 plan ready for 085-external-recall-bench. Approve to start the tasks? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated plan-stop authority, after PM and architect PASS WITH CHANGES; changes applied in the revised plan.
- Q164 review the label rule and the labels in bench/recall/external-*.json before the baseline run (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead: rule and 5 samples per repo follow D3, no hand edits, check ok on all three. Owner reviews in the PR.
- Q165 archive 085-external-recall-bench? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated archive-stop authority: architect PASS, PM PASS WITH CHANGES, all fixes applied; check --strict 0, ci:local ok.
- Q166 plan ready for 086-issue-fixes. Approve to start the tasks? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after PM and architect PASS WITH CHANGES. All changes applied.
- Q167 archive 086-issue-fixes? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after architect PASS and PM PASS WITH CHANGES. PM edits applied, 6.1 repaired.
- and 157 more in .ctx/questions.json
next: 087/1.1  Write `tests/stat/recall-087.test.ts` first, with `Covers: REQ-STAT-016, REQ-STAT-017`. Build the project like `tests/stat/recall.test.ts` does, with an uncited task whose change holds a delta with IDs. Cases: SCN-STAT-016-1 (recall counts a label that only a `delta in change of` card shows. `recall_without_delta` does not. A `ref from` match counts in both). One pure case for `isDeltaReason` on `delta of x`, `delta in y`, `ref from z`, and `named by t`. SCN-STAT-016-2 (the JSON fields for each kind, the two counts for `delta of` and `delta in`, and the share line of the text report). SCN-STAT-017-1 (`query_p95_ms` is a number in the JSON and in the table. The four words come from the task line). SCN-STAT-017-2 (`query_recall_at_10` from the same words, and null with no requirement label). Then edit `scripts/recall.mjs` as 087/D6 and D7 say. Add `isDeltaReason` to `scripts/recall-labels.mjs`. Tag the new code with `// REQ-STAT-016` and `// REQ-STAT-017`. This task owns `scripts/recall.mjs`, `scripts/recall-labels.mjs`, and the new test. It edits no other test.
evidence: 0 task(s), 0 command, 0 manual
