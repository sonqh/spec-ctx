# Handoff
change: 086-upstream-drift-fix-loop
current: none
base: 2026-12-05T07:42:58.915Z
as_of: none
done:
reopened:
open_questions:
- Q166 plan ready for 086-upstream-drift-fix-loop. Approve to start the tasks? (task 086-upstream-drift-fix-loop, 2026-12-07)
resolved:
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- Q157 plan ready for 082-openspec-gate-opt-in. Approve to start the tasks? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this change on 2026-12-01.
- Q158 archive 082-openspec-gate-opt-in? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q159 plan ready for 083-task-commit-git-rm. Approve to start the tasks? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this fix on 2026-12-01.
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- Q161 plan ready for 084-upstream-compat-contract. Approve to start the tasks? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved. PM and architect approved with changes, applied in d613b3a. The owner accepted the weekly cost (about 40 Actions minutes a month) and the issues: write grant to the report job on 2026-12-01.
- Q162 archive 084-upstream-compat-contract? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q163 plan ready for 085-external-recall-bench. Approve to start the tasks? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated plan-stop authority, after PM and architect PASS WITH CHANGES; changes applied in the revised plan.
- Q164 review the label rule and the labels in bench/recall/external-*.json before the baseline run (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead: rule and 5 samples per repo follow D3, no hand edits, check ok on all three. Owner reviews in the PR.
- Q165 archive 085-external-recall-bench? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated archive-stop authority: architect PASS, PM PASS WITH CHANGES, all fixes applied; check --strict 0, ci:local ok.
- and 155 more in .ctx/questions.json
next: 086/1.1  Add `scripts/drift-guard.mjs` and `tests/gov/drift-guard.test.ts`. The script reads a unified diff on stdin or from a path. It rejects the paths of design D4 and a deleted test file. It prints one line per rejected path.
evidence: 0 task(s), 0 command, 0 manual
