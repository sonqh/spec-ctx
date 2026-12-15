# Handoff
change: 089-reverify
current: none
base: 2026-12-11T15:35:47.327Z
as_of: none
done:
reopened:
open_questions:
resolved:
- Q163 plan ready for 085-external-recall-bench. Approve to start the tasks? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated plan-stop authority, after PM and architect PASS WITH CHANGES; changes applied in the revised plan.
- Q164 review the label rule and the labels in bench/recall/external-*.json before the baseline run (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead: rule and 5 samples per repo follow D3, no hand edits, check ok on all three. Owner reviews in the PR.
- Q165 archive 085-external-recall-bench? (task 085-external-recall-bench, 2026-12-05) answer: Approved by the lead under delegated archive-stop authority: architect PASS, PM PASS WITH CHANGES, all fixes applied; check --strict 0, ci:local ok.
- Q166 plan ready for 086-issue-fixes. Approve to start the tasks? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after PM and architect PASS WITH CHANGES. All changes applied.
- Q167 archive 086-issue-fixes? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after architect PASS and PM PASS WITH CHANGES. PM edits applied, 6.1 repaired.
- Q168 plan ready for 087-context-first-touch. Approve to start the tasks? (task 087-context-first-touch, 2026-12-09) answer: Approved by the owner on 2026-12-09 (decisions 1-8 as in PR #68). Continue until the next release is ready.
- Q169 archive 087-context-first-touch? (task 087-context-first-touch, 2026-12-09) answer: Approved by the lead under the owner's 2026-12-09 instruction to continue until the next release is ready: architect and PM PASS WITH CHANGES, all fixes applied, check --strict 0, ci:local ok.
- Q170 plan ready for 088-query-log. Approve to start the tasks? (task 088-query-log, 2026-12-10) answer: Owner approved the 088 plan on 2026-12-11.
- Q171 archive 088-query-log? (task 088-query-log, 2026-12-11) answer: Owner asked to continue until ready to release; both archive reviews passed and their edits are applied.
- Q172 plan ready for 089-reverify. Approve to start the tasks? (task 089-reverify, 2026-12-15) answer: Owner approved in chat on mobile, 2026-12-15. Applied by Claude on the owner's request.
- and 162 more in .ctx/questions.json
next: 089/1.1  Write `tests/check/integrity.test.ts` first, with `Covers: REQ-CHK-003, REQ-CHK-026`. Cases: SCN-CHK-003-3 (advisory, exit 0), SCN-CHK-003-5 (`null` digest), SCN-CHK-026-1 to SCN-CHK-026-7. Add `src/check/integrity.ts` with `evidenceInvalid` and `verifyDrift`. `verifyDrift` calls `compare()` of `src/gate/rerun.ts`. Run both rules over every `[x]` task of an active change in `src/check/evidence.ts`. A file that is not JSON gives `evidence-invalid`. Add `staleAgainst(files, read)` as 089/D2 says, with the `null` rule, and make `staleFiles` call it. Evidence with no `files` object is stale as a whole. In `tests/query/trust.test.ts`, add a case where evidence `{}` gives neither `fresh` nor `verified`. Move `stale-evidence` out of `evidenceFindings` into `staleWarnings`, and print it in the warnings of `runCheck` in `src/cli/commands.ts`, as 089/D1 says. In `src/check/hints.ts`, make its hint name `task reverify <c>`, and add hard hints for the two rules in the form `task reopen <task> <rule>, then task done <task>`. Update the tests that expect the old form, among them `tests/cli/run-prefix.test.ts` and `tests/query/trust.test.ts`. Record the new warning form and hint in `tests/fixtures/parity-golden/check-strict.out` with `bash tests/parity/run.sh --record`, and change no other golden.
evidence: 0 task(s), 0 command, 0 manual
