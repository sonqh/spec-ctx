# Handoff
change: 093-restart-keeps-base
current: none
base: 2026-12-17T02:46:43.401Z
as_of: none
done:
reopened:
open_questions:
- Q179 plan ready for 093-restart-keeps-base. Approve to start the tasks? (task 093-restart-keeps-base, 2026-12-23)
resolved:
- Q169 archive 087-context-first-touch? (task 087-context-first-touch, 2026-12-09) answer: Approved by the lead under the owner's 2026-12-09 instruction to continue until the next release is ready: architect and PM PASS WITH CHANGES, all fixes applied, check --strict 0, ci:local ok.
- Q170 plan ready for 088-query-log. Approve to start the tasks? (task 088-query-log, 2026-12-10) answer: Owner approved the 088 plan on 2026-12-11.
- Q171 archive 088-query-log? (task 088-query-log, 2026-12-11) answer: Owner asked to continue until ready to release; both archive reviews passed and their edits are applied.
- Q172 plan ready for 089-reverify. Approve to start the tasks? (task 089-reverify, 2026-12-15) answer: Owner approved in chat on mobile, 2026-12-15. Applied by Claude on the owner's request.
- Q173 archive 089-reverify? (task 089-reverify, 2026-12-15) answer: Owner approved the archive in chat on 2026-12-16, after the review fixes of aabe077 and the drift_key rename.
- Q174 plan ready for 090-id-kinds. Approve to start the tasks? (task 090-id-kinds, 2026-12-16) answer: withdrawn: the owner split issue 73 into change 090 first, so this plan moves to 091-id-kinds
- Q175 plan ready for 090-validate-known-diffs. Approve to start the tasks? (task 090-validate-known-diffs, 2026-12-16) answer: owner approved the 090 plan by message on 2026-12-16
- Q176 archive 090-validate-known-diffs? (task 090-validate-known-diffs, 2026-12-16) answer: owner approved the archive by message on 2026-12-17, after the fixes of review 3
- Q177 plan ready for 091-id-kinds. Approve to start the tasks? (task 091-id-kinds, 2026-12-17) answer: owner approved the 091 plan by message on 2026-12-17, with the three proposals: keep duplicate-task-id, the guard over all of openspec, retire the 079 IDs
- Q178 archive 091-id-kinds? (task 091-id-kinds, 2026-12-17) answer: archive 091-id-kinds: approved by the owner
- and 168 more in .ctx/questions.json
next: 093/1.1  Write `tests/tasks/restart-base.test.ts` first, with `// Covers: REQ-TASK-022` and its four scenarios, in temp git repos like `tests/tasks/reopen-base.test.ts`. Run it and see SCN-TASK-022-1 and SCN-TASK-022-3 fail. Then add `carryBase` to `src/tasks/files.ts` and call it from `task start` in `src/cli/workflow.ts` (design D1 to D3).
evidence: 0 task(s), 0 command, 0 manual
