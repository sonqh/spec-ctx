# Handoff
change: 079-amendment-edges
current: none
base: none
as_of: 2026-12-01T09:19:48.457Z
done:
- 079/1.1
- 079/1.2
- 079/2.1
- 079/3.1
reopened:
open_questions:
- Q166 079 paused on 2026-12-01 by the owner for a direction review (ADR-014). Resume or drop after the owner decides. (task 079-amendment-edges, 2026-12-01)
resolved:
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- Q157 plan ready for 082-openspec-gate-opt-in. Approve to start the tasks? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this change on 2026-12-01.
- Q158 archive 082-openspec-gate-opt-in? (task 082-openspec-gate-opt-in, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve with changes, changes applied.
- Q159 plan ready for 083-task-commit-git-rm. Approve to start the tasks? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM and architect approved with changes, applied. Owner asked for this fix on 2026-12-01.
- Q160 archive 083-task-commit-git-rm? (task 083-task-commit-git-rm, 2026-12-01) answer: Approved by the lead under the owner's delegation: PM approve, architect approve, no blocker.
- Q161 plan ready for 078-id-families. Approve to start the tasks? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes; changes applied before task 1.1
- Q162 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: PM and architect PASS; fix 3 correctness findings and add kind-without-entry before archive
- Q163 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q164 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: round 1: PM FAIL (latest-amendment rule picks stale text in a mixed chain), architect FAIL (target set, sort key, edge reasons, bundle --block)
- Q165 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS round 2, architect PASS round 2; three text fixes applied before build
- and 155 more in .ctx/questions.json
next: 079/3.2  Prove the measure on the fixture. Edit `tests/fixtures/families-repo/docs/spec/fr.md`, `tests/fixtures/families-repo/docs/spec/amendments.md`, and `tests/fixtures/families-repo/labelled.json`, and add the fixture file `tests/fixtures/families-repo/stale.json` with the stale marker strings. Give one FR a chain amendment and a direct amendment. Edit `tests/query/kinds.test.ts` for the labelled test with an ID that must stay out and a stale marker that must not print. Edit `tests/index/kinds-scan.test.ts`, `tests/check/sites.test.ts`, and `tests/check/kind-warning.test.ts` only where the new entries change a count. No test leaves a `.ctx/` under the fixture.
evidence: 4 task(s), 4 command, 0 manual
