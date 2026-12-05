# Handoff
change: 085-external-recall-bench
current: 085/3.1
base: 2026-12-05T07:27:53.110Z
as_of: 2026-12-05T07:29:23.745Z
done:
- 085/2.1
reopened:
open_questions:
- Q164 review the label rule and the labels in bench/recall/external-*.json before the baseline run (task 085-external-recall-bench, 2026-12-05)
resolved:
- Q154 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM and architect findings applied, verified by the lead line by line; ci:local 16/16
- Q155 plan ready for 081-scenario-match-by-name. Approve to start the tasks? (task 081-scenario-match-by-name, 2026-12-01) answer: Owner approved the build on 2026-12-01. PM and architect approved with changes, applied at 273d6e6.
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- Q157 plan ready for 082-openspec-gate-opt-in. Approve to start the tasks? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this change on 2026-12-01.
- Q158 archive 082-openspec-gate-opt-in? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q159 plan ready for 083-task-commit-git-rm. Approve to start the tasks? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this fix on 2026-12-01.
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- Q161 plan ready for 084-upstream-compat-contract. Approve to start the tasks? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved. PM and architect approved with changes, applied in d613b3a. The owner accepted the weekly cost (about 40 Actions minutes a month) and the issues: write grant to the report job on 2026-12-01.
- Q162 archive 084-upstream-compat-contract? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q163 plan ready for 085-external-recall-bench. Approve to start the tasks? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated plan-stop authority, after PM and architect PASS WITH CHANGES; changes applied in the revised plan.
- and 153 more in .ctx/questions.json
next: 085/3.1  Clone each repo of 085/D1 into its own temp dir and fetch only the pinned commit. Check that HEAD equals the pin. Check that the repo has a LICENSE file. Run `node scripts/recall-external.mjs --prepare` on each clone. Then run `--generate` with seed 85 and write `bench/recall/external-interlock.json`, `bench/recall/external-spek.json`, and `bench/recall/external-fyllocode.json`. Run `bash scripts/recall-external.sh --check`. Label no task by hand. Write the pin and the license in the `note` of the first task of each file. Write `docs/verification/085-labels.md` for the reviewer. It holds the rule of 085/D3 and 5 sample tasks of each repo with their labels. Then run `node dist/cli.js handoff ask --change 085-external-recall-bench "review the label rule and the labels in bench/recall/external-*.json before the baseline run"` and stop. The lead resolves that question, and the owner reviews the labels in the pull request. Task 4.1 starts only after the lead approves.
evidence: 2 task(s), 2 command, 0 manual
