# Handoff
change: 091-id-kinds
current: none
base: none
as_of: 2026-12-16T14:51:14.298Z
done:
- 090/1.1
- 090/1.2
- 090/1.3
reopened:
- 089/3.1 review: name the drift key drift_key and spell out REQ-LOOP-028 (at 2026-12-16T01:27:52.634Z)
open_questions:
- Q176 archive 090-validate-known-diffs? (task 090-validate-known-diffs, 2026-12-16)
resolved:
- Q166 plan ready for 086-issue-fixes. Approve to start the tasks? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after PM and architect PASS WITH CHANGES. All changes applied.
- Q167 archive 086-issue-fixes? (task 086-issue-fixes, 2026-12-09) answer: Approved by the owner on 2026-12-09, after architect PASS and PM PASS WITH CHANGES. PM edits applied, 6.1 repaired.
- Q168 plan ready for 087-context-first-touch. Approve to start the tasks? (task 087-context-first-touch, 2026-12-09) answer: Approved by the owner on 2026-12-09 (decisions 1-8 as in PR #68). Continue until the next release is ready.
- Q169 archive 087-context-first-touch? (task 087-context-first-touch, 2026-12-09) answer: Approved by the lead under the owner's 2026-12-09 instruction to continue until the next release is ready: architect and PM PASS WITH CHANGES, all fixes applied, check --strict 0, ci:local ok.
- Q170 plan ready for 088-query-log. Approve to start the tasks? (task 088-query-log, 2026-12-10) answer: Owner approved the 088 plan on 2026-12-11.
- Q171 archive 088-query-log? (task 088-query-log, 2026-12-11) answer: Owner asked to continue until ready to release; both archive reviews passed and their edits are applied.
- Q172 plan ready for 089-reverify. Approve to start the tasks? (task 089-reverify, 2026-12-15) answer: Owner approved in chat on mobile, 2026-12-15. Applied by Claude on the owner's request.
- Q173 archive 089-reverify? (task 089-reverify, 2026-12-15) answer: Owner approved the archive in chat on 2026-12-16, after the review fixes of aabe077 and the drift_key rename.
- Q174 plan ready for 090-id-kinds. Approve to start the tasks? (task 090-id-kinds, 2026-12-16) answer: withdrawn: the owner split issue 73 into change 090 first, so this plan moves to 091-id-kinds
- Q175 plan ready for 090-validate-known-diffs. Approve to start the tasks? (task 090-validate-known-diffs, 2026-12-16) answer: owner approved the 090 plan by message on 2026-12-16
- and 165 more in .ctx/questions.json
next: 091/1.1  Port the config and the scan of 078 with `git apply -3` of the 078 diff for `src/config.ts`, `src/index/types.ts`, `src/index/scan.ts`, `src/index/canonical.ts`, `src/index/build.ts`, and the tests `tests/index/kinds-config.test.ts` and `tests/index/kinds-scan.test.ts` with the fixture repo `tests/fixtures/families-repo/`. Adapt them to `main`.
evidence: 3 task(s), 3 command, 0 manual
