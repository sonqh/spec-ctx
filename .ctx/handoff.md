# Handoff
change: 088-query-log
current: none
base: 2026-12-09T17:22:33.428Z
as_of: none
done:
reopened:
open_questions:
- Q170 plan ready for 088-query-log. Approve to start the tasks? (task 088-query-log, 2026-12-10)
resolved:
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- Q161 plan ready for 084-upstream-compat-contract. Approve to start the tasks? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved. PM and architect approved with changes, applied in d613b3a. The owner accepted the weekly cost (about 40 Actions minutes a month) and the issues: write grant to the report job on 2026-12-01.
- Q162 archive 084-upstream-compat-contract? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q163 plan ready for 085-external-recall-bench. Approve to start the tasks? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated plan-stop authority, after PM and architect PASS WITH CHANGES; changes applied in the revised plan.
- Q164 review the label rule and the labels in bench/recall/external-*.json before the baseline run (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead: rule and 5 samples per repo follow D3, no hand edits, check ok on all three. Owner reviews in the PR.
- Q165 archive 085-external-recall-bench? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated archive-stop authority: architect PASS, PM PASS WITH CHANGES, all fixes applied; check --strict 0, ci:local ok.
- Q166 plan ready for 086-issue-fixes. Approve to start the tasks? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after PM and architect PASS WITH CHANGES. All changes applied.
- Q167 archive 086-issue-fixes? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after architect PASS and PM PASS WITH CHANGES. PM edits applied, 6.1 repaired.
- Q168 plan ready for 087-context-first-touch. Approve to start the tasks? (task 087-context-first-touch, 2026-12-09) answer: Approved by the owner on 2026-12-09 (decisions 1-8 as in PR #68). Continue until the next release is ready.
- Q169 archive 087-context-first-touch? (task 087-context-first-touch, 2026-12-09) answer: Approved by the lead under the owner's 2026-12-09 instruction to continue until the next release is ready: architect and PM PASS WITH CHANGES, all fixes applied, check --strict 0, ci:local ok.
- and 159 more in .ctx/questions.json
next: 088/1.1  Run this task before any edit under `src/` or `scripts/`, so `dist/` and the scripts are those of `main`. Run `bash scripts/recall.sh --out docs/metrics/before-088 --date 2026-12-10` and `bash scripts/recall-external.sh --out docs/metrics/before-088 --date 2026-12-10`. Both clone from the network. Edit no file but the four outputs. Keep the figures `body_omitted_mean`, `cited_body_lost`, `body_recall`, and `chars` for 6.1.
evidence: 0 task(s), 0 command, 0 manual
