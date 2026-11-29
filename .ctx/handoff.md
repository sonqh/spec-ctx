# Handoff
change: 070-commit-per-task
current: none
base: 2026-11-29T09:38:01.934Z
as_of: 2026-11-29T09:40:19.505Z
done:
- 070/2.1
reopened:
- 070/1.2 stale evidence: src/cli/workflow.ts (at 2026-11-29T09:40:23.964Z)
open_questions:
resolved:
- Q113 plan ready for 066-stale-by-tag. Approve to start the tasks? (task 066-stale-by-tag, 2026-11-07) answer: PM and architect reviews applied. Replay of 061 and 060: verified lines 70 to 64 and 47 to 46, cited bodies unchanged, far above the stop line. Repair carries only the new diff field, so pre-066 tag-only files never return. check and gate strict pass.
- Q114 archive 066-stale-by-tag? (task 066-stale-by-tag, 2026-11-07) answer: Architect archive review applied: git env built on childEnv with GIT_REPO_VARS, D6 wording, governance test owned by 3.2, README named in 4.1, deviations recorded. Repairs done, gate, parity, ci:local pass.
- Q115 plan ready for 067-archive-hygiene. Approve to start the tasks? (task 067-archive-hygiene, 2026-11-07) answer: Bug fix plan. Architect review applied: placeholder-purpose is a warning, delta-without-purpose hard in strict, gate rows kept or replaced as one set, spec_chars from the day file, README edited only with all three anchors, check-strict golden recorded in 1.1. check and gate strict pass.
- Q116 archive 067-archive-hygiene? (task 067-archive-hygiene, 2026-11-07) answer: Architect archive review applied: stats --write --change keeps the other rows and leaves README, next applies the baseline to the purpose rule, README skip prints a note. End-to-end archive guidance kept every old metrics row. Gate, parity, ci:local pass.
- Q117 plan ready for 068-impact. Approve to start the tasks? (task 068-impact, 2026-11-07) answer: PM and architect reviews applied. Default plan includes archived Verify commands whose path tokens exist, capped at 10 with --all (lead decision for the ADR-010 goal). Reason reuses the structural task names prefix. Verify text from the index. Condition: npm package specs are not path tokens; fix in task 1.1 with a test. check and gate strict pass.
- Q118 archive 068-impact? (task 068-impact, 2026-11-07) answer: Architect archive review applied: namesMissingPath skips globs, redirects, regexes, jq paths and trailing dots; verifyFiles unchanged. Measure redone: 43 default-plan commands exit 0, p95 60 ms. Gate, parity, ci:local pass.
- Q119 plan ready for 069-issue-fixes. Approve to start the tasks? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q120 archive 069-issue-fixes? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q121 archive 069-issue-fixes? (task 069-issue-fixes, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- Q122 plan ready for 070-commit-per-task. Approve to start the tasks? (task 070-commit-per-task, 2026-11-29) answer: approved by the owner in session, 2026-11-29
- and 112 more in .ctx/questions.json
next: 070/2.2  Add the two commit steps to `skills/specctx-run/SKILL.md`. Run `bun run build && node dist/cli.js init --skills --force` to refresh the copies. Add SCN-SKL-007-1 to `tests/skills/overrides.test.ts`.
evidence: 3 task(s), 3 command, 0 manual
