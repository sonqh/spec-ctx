# Handoff
change: 074-native-archive
current: none
base: 2026-11-29T16:19:01.031Z
as_of: none
done:
reopened:
open_questions:
- Q134 plan ready for 074-native-archive. Approve to start the tasks? (task 074-native-archive, 2026-11-29)
resolved:
- Q124 plan ready for 071-one-evidence-file. Approve to start the tasks? (task 071-one-evidence-file, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q125 archive 071-one-evidence-file? (task 071-one-evidence-file, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q126 plan ready for 072-verify-oracle. Approve to start the tasks? (task 072-verify-oracle, 2026-11-29) answer: Approve, start tasks
- Q127 archive 072-verify-oracle? (task 072-verify-oracle, 2026-11-29) answer: Approve archive
- Q128 plan ready for 073-native-validate. Approve to start the tasks? (task 073-native-validate, 2026-11-29) answer: plan revised after PM and architect FAIL
- Q129 plan ready for 073-native-validate. Approve to start the tasks? (task 073-native-validate, 2026-11-29) answer: round 2 review fixes
- Q130 plan ready for 073-native-validate. Approve to start the tasks? (task 073-native-validate, 2026-11-29) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS, architect PASS after the 3.1 Verify fix, gate --strict exit 0
- Q131 archive 073-native-validate? (task 073-native-validate, 2026-11-29) answer: architect FAIL at archive review: placeholder Purpose dropped when the heading is not exact '## Purpose'; baseline key collides for messages with no requirement name
- Q132 archive 073-native-validate? (task 073-native-validate, 2026-11-29) answer: approved by the lead under the owner's delegation (ADR-011 Delivery): PM PASS, architect PASS after round 3, ci:local 14/14
- Q133 plan ready for 074-native-archive. Approve to start the tasks? (task 074-native-archive, 2026-11-29) answer: round 1: architect FAIL (rebuilt specs not validated; replay oracle accepts old OpenSpec bytes), PM PASS with wording fixes
- and 123 more in .ctx/questions.json
next: 074/1.1  Write `scripts/record-replay-goldens.mjs` per D2, D3, and D4, and run its `--record` once. It saves `tests/fixtures/archive-replay/<change>/` with `before`, `delta`, `after`, and `meta.json`. It also saves `tests/fixtures/archive-replay/known-diffs.json`, with the reason of each entry written by hand from the git and 2.2.0 diff. This task is the only one that edits that file. The script has `--list`, `--record`, and `--oracle`. The commit search uses `--no-renames --diff-filter=A` per D2. `--record` keeps the smallest 30 eligible cases. `--list` exits 1 in three cases. The set has under 20 changes. No MODIFIED, REMOVED, RENAMED, or new capability case exists. The smallest 30 still pass 4 MB.
evidence: 0 task(s), 0 command, 0 manual
