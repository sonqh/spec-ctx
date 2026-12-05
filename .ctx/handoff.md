# Handoff
change: 085-external-recall-bench
current: none
base: 2026-12-01T16:49:32.184Z
as_of: none
done:
reopened:
open_questions:
- Q163 plan ready for 085-external-recall-bench. Approve to start the tasks? (task 085-external-recall-bench, 2026-12-05)
resolved:
- Q153 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: PM FAIL (proof wording), architect PASS with text fixes; apply before archive
- Q154 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM and architect findings applied, verified by the lead line by line; ci:local 16/16
- Q155 plan ready for 081-scenario-match-by-name. Approve to start the tasks? (task 081-scenario-match-by-name, 2026-12-01) answer: Owner approved the build on 2026-12-01. PM and architect approved with changes, applied at 273d6e6.
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- Q157 plan ready for 082-openspec-gate-opt-in. Approve to start the tasks? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this change on 2026-12-01.
- Q158 archive 082-openspec-gate-opt-in? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q159 plan ready for 083-task-commit-git-rm. Approve to start the tasks? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this fix on 2026-12-01.
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- Q161 plan ready for 084-upstream-compat-contract. Approve to start the tasks? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved. PM and architect approved with changes, applied in d613b3a. The owner accepted the weekly cost (about 40 Actions minutes a month) and the issues: write grant to the report job on 2026-12-01.
- Q162 archive 084-upstream-compat-contract? (task 084-upstream-compat-contract, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- and 152 more in .ctx/questions.json
next: 085/1.1  Write `tests/stat/recall-labels.test.ts` first, with `Covers: REQ-STAT-011, REQ-STAT-013`. Build the fixture `tests/fixtures/recall-external/` for every case of this change. It is a small OpenSpec project whose main spec headers hold no ID. It has two archived changes with ADDED, MODIFIED, REMOVED, and RENAMED deltas. Their tasks name existing and missing files, and one task has no label. One requirement carries a code tag and an evidence file, and no text names it. Then write `scripts/recall-labels.mjs` as 085/D3 and D4 say. Add the `archived-text` value to `scripts/recall.mjs` as 085/D6 says. It lists the candidates with no git call. The schema check fails when `commit` is missing. Cases: SCN-STAT-011-1, SCN-STAT-011-2, SCN-STAT-013-1 on a shallow clone, SCN-STAT-013-2.
evidence: 0 task(s), 0 command, 0 manual
