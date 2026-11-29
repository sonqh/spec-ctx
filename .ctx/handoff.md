# Handoff
change: 072-verify-oracle
current: none
base: 2026-11-29T10:07:02.604Z
as_of: none
done:
reopened:
- 071/1.1 architect diff review: a damaged record must not write empty reopens (at 2026-11-29T10:12:02.715Z)
- 071/2.1 stale evidence: docs/verification/071.md (at 2026-11-29T10:12:48.858Z)
- 071/1.1 stale evidence: docs/verification/071.md (at 2026-11-29T10:12:59.696Z)
open_questions:
resolved:
- Q117 plan ready for 068-impact. Approve to start the tasks? (task 068-impact, 2026-11-07) answer: PM and architect reviews applied. Default plan includes archived Verify commands whose path tokens exist, capped at 10 with --all (lead decision for the ADR-010 goal). Reason reuses the structural task names prefix. Verify text from the index. Condition: npm package specs are not path tokens; fix in task 1.1 with a test. check and gate strict pass.
- Q118 archive 068-impact? (task 068-impact, 2026-11-07) answer: Architect archive review applied: namesMissingPath skips globs, redirects, regexes, jq paths and trailing dots; verifyFiles unchanged. Measure redone: 43 default-plan commands exit 0, p95 60 ms. Gate, parity, ci:local pass.
- Q119 plan ready for 069-issue-fixes. Approve to start the tasks? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q120 archive 069-issue-fixes? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q121 archive 069-issue-fixes? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q122 plan ready for 070-commit-per-task. Approve to start the tasks? (task 070-commit-per-task, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q123 archive 070-commit-per-task? (task 070-commit-per-task, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q124 plan ready for 071-one-evidence-file. Approve to start the tasks? (task 071-one-evidence-file, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q125 archive 071-one-evidence-file? (task 071-one-evidence-file, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q126 plan ready for 072-verify-oracle. Approve to start the tasks? (task 072-verify-oracle, 2026-11-29) answer: Approve, start tasks
- and 116 more in .ctx/questions.json
next: 072/1.1  Write `tests/check/verify-oracle.test.ts` for SCN-CHK-013-1 to SCN-CHK-013-5. Add `src/check/oracle.ts` per 072/D1, 072/D2, and 072/D4. Wire the rule into `check` in `src/check/check.ts`, the plain warnings and `checkText` in `src/cli/commands.ts`, `RULES` in `src/check/hints.ts`, `BASELINE_RULES`, and the two debt lists in `src/stats/stats.ts`, per 072/D3. Fix any older test that the rule breaks.
evidence: 0 task(s), 0 command, 0 manual
