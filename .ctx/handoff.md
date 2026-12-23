# Handoff
change: 094-state-across-branches
current: none
base: 2026-12-23T04:57:13.366Z
as_of: none
done:
reopened:
open_questions:
- Q181 plan ready for 094-state-across-branches. Approve to start the tasks? (task 094-state-across-branches, 2026-12-23)
resolved:
- Q171 archive 088-query-log? (task 088-query-log, 2026-12-11) answer: Owner asked to continue until ready to release; both archive reviews passed and their edits are applied.
- Q172 plan ready for 089-reverify. Approve to start the tasks? (task 089-reverify, 2026-12-15) answer: Owner approved in chat on mobile, 2026-12-15. Applied by Claude on the owner's request.
- Q173 archive 089-reverify? (task 089-reverify, 2026-12-15) answer: Owner approved the archive in chat on 2026-12-16, after the review fixes of aabe077 and the drift_key rename.
- Q174 plan ready for 090-id-kinds. Approve to start the tasks? (task 090-id-kinds, 2026-12-16) answer: withdrawn: the owner split issue 73 into change 090 first, so this plan moves to 091-id-kinds
- Q175 plan ready for 090-validate-known-diffs. Approve to start the tasks? (task 090-validate-known-diffs, 2026-12-16) answer: owner approved the 090 plan by message on 2026-12-16
- Q176 archive 090-validate-known-diffs? (task 090-validate-known-diffs, 2026-12-16) answer: owner approved the archive by message on 2026-12-17, after the fixes of review 3
- Q177 plan ready for 091-id-kinds. Approve to start the tasks? (task 091-id-kinds, 2026-12-17) answer: owner approved the 091 plan by message on 2026-12-17, with the three proposals: keep duplicate-task-id, the guard over all of openspec, retire the 079 IDs
- Q178 archive 091-id-kinds? (task 091-id-kinds, 2026-12-17) answer: archive 091-id-kinds: approved by the owner
- Q179 plan ready for 093-restart-keeps-base. Approve to start the tasks? (task 093-restart-keeps-base, 2026-12-23) answer: Owner approved the 093 plan in chat on 2026-12-23, together with ADR-016.
- Q180 archive 093-restart-keeps-base? (task 093-restart-keeps-base, 2026-12-23) answer: Owner approved the archive of 093 in chat on 2026-12-23.
- and 170 more in .ctx/questions.json
next: 094/1.1  Add an optional `warn` callback to `newIds` in `src/ids/ids.ts` and `newChange` in `src/planning/newchange.ts`. Pass one that writes to stderr from `src/cli/workflow.ts` and `src/cli/commands.ts`. No output changes.
evidence: 0 task(s), 0 command, 0 manual
