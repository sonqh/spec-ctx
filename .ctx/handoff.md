# Handoff
change: 079-amendment-edges
current: none
base: 2026-12-01T01:45:58.293Z
as_of: 2026-12-01T09:19:48.457Z
done:
- 079/2.1
reopened:
- 081/1.1 archive review fixes from PM and architect (at 2026-12-01T07:29:06.446Z)
- 081/3.1 archive review fixes from PM and architect (at 2026-12-01T07:29:12.596Z)
- 079/2.1 main merged 081, which retagged src/check/check.ts (at 2026-12-01T09:19:44.319Z)
open_questions:
- Q162 079 paused on 2026-12-01 by the owner for a direction review (ADR-014). Resume or drop after the owner decides. (task 079-amendment-edges, 2026-12-01)
resolved:
- Q152 plan ready for 080-readme-truth (round 4, PM and architect fixes). Approve to start the tasks? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS (re-plan round 2); two wording fixes applied by the lead
- Q153 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: PM FAIL (proof wording), architect PASS with text fixes; apply before archive
- Q154 archive 080-readme-truth? (task 080-readme-truth, 2026-12-01) answer: approved by the lead under the owner's delegation: PM and architect findings applied, verified by the lead line by line; ci:local 16/16
- Q155 plan ready for 081-scenario-match-by-name. Approve to start the tasks? (task 081-scenario-match-by-name, 2026-12-01) answer: Owner approved the build on 2026-12-01. PM and architect approved with changes, applied at 273d6e6.
- Q156 archive 081-scenario-match-by-name? (task 081-scenario-match-by-name, 2026-12-01) answer: PM and architect approved at the archive stop. Review fixes applied in 8190513 and 7a8c590.
- Q157 plan ready for 078-id-families. Approve to start the tasks? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS with cuts, architect PASS with changes; changes applied before task 1.1
- Q158 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: PM and architect PASS; fix 3 correctness findings and add kind-without-entry before archive
- Q159 archive 078-id-families? (task 078-id-families, 2026-11-30) answer: approved by the lead under the owner's delegation: PM PASS, architect PASS round 2, ci:local 16/16
- Q160 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: round 1: PM FAIL (latest-amendment rule picks stale text in a mixed chain), architect FAIL (target set, sort key, edge reasons, bundle --block)
- Q161 plan ready for 079-amendment-edges. Approve to start the tasks? (task 079-amendment-edges, 2026-12-01) answer: approved by the lead under the owner's delegation: PM PASS round 2, architect PASS round 2; three text fixes applied before build
- and 151 more in .ctx/questions.json
next: 079/3.2  Prove the measure on the fixture. Edit `tests/fixtures/families-repo/docs/spec/fr.md`, `tests/fixtures/families-repo/docs/spec/amendments.md`, and `tests/fixtures/families-repo/labelled.json`, and add the fixture file `tests/fixtures/families-repo/stale.json` with the stale marker strings. Give one FR a chain amendment and a direct amendment. Edit `tests/query/kinds.test.ts` for the labelled test with an ID that must stay out and a stale marker that must not print. Edit `tests/index/kinds-scan.test.ts`, `tests/check/sites.test.ts`, and `tests/check/kind-warning.test.ts` only where the new entries change a count. No test leaves a `.ctx/` under the fixture.
evidence: 4 task(s), 4 command, 0 manual
