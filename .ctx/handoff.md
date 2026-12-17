# Handoff
change: 092-rows-and-tags
current: none
base: 2026-12-17T02:46:43.401Z
as_of: none
done:
reopened:
open_questions:
- Q179 plan ready for 092-rows-and-tags. Approve to start the tasks? (task 092-rows-and-tags, 2026-12-17)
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
next: 092/1.1  Extend `scripts/recall.mjs` as 092/D6 says. A label `task` can name an entry of a declared kind. `--candidates kind:<name>` samples entries of that kind with a heading or title site. It uses the seeded order of tasks. A declared label that the index lacks counts as a miss and goes under `unindexed` in the JSON and the markdown. A built-in label that the index lacks still exits 2. An indexed label of a defining kind passes the check. A root without `openspec/` passes when its config declares a kind. The query words of a declared input come from its title. The report splits recall into requirement labels and code and test labels, and gives the ceiling of 092/D6. Add `tests/stat/recall-declared.test.ts` for SCN-STAT-006-3 and SCN-STAT-006-6 on a temp project. The other recall tests must pass unchanged.
evidence: 0 task(s), 0 command, 0 manual
