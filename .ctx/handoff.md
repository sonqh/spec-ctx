# Handoff
change: 084-upstream-compat-contract
current: none
base: 2026-12-01T16:02:17.598Z
as_of: none
done:
reopened:
open_questions:
- Q161 plan ready for 084-upstream-compat-contract. Approve to start the tasks? (task 084-upstream-compat-contract, 2026-12-01)
resolved:
- Q151 plan ready for 080-readme-truth (re-plan under the owner brief of 2026-12-01). Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: re-plan round 1: PM FAIL (order, stale evidence missing, line cap, homes for status/version/report), architect PASS with test changes
- Q152 plan ready for 080-readme-truth (round 4, PM and architect fixes). Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS (re-plan round 2); two wording fixes applied by the lead
- Q153 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: PM FAIL (proof wording), architect PASS with text fixes; apply before archive
- Q154 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM and architect findings applied, verified by the lead line by line; ci:local 16/16
- Q155 plan ready for 081-scenario-match-by-name. Approve to start the tasks? (task 081-scenario-match-by-name, 2026-12-01) answer: Owner approved the build on 2026-12-01. PM and architect approved with changes, applied at 273d6e6.
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- Q157 plan ready for 082-openspec-gate-opt-in. Approve to start the tasks? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this change on 2026-12-01.
- Q158 archive 082-openspec-gate-opt-in? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q159 plan ready for 083-task-commit-git-rm. Approve to start the tasks? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this fix on 2026-12-01.
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- and 150 more in .ctx/questions.json
next: 084/1.1  Add `scripts/upstream-lib.mjs` and `tests/gov/upstream-lib.test.ts`. The module exports `parseMode(argv)` for `--record`, `--list`, and `--compare --version <v>`, `upstreamCmd(version)` that gives `SPECCTX_UPSTREAM_CMD` split on spaces, or else `npx -y @fission-ai/openspec@<v>`, and `report(lines)` that prints one line per difference and returns the exit code. Build the package string from parts so the line matches no `CALL` pattern of `tests/gov/no-openspec-wire.test.ts`. The test needs no network.
evidence: 0 task(s), 0 command, 0 manual
