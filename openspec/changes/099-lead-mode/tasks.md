# Tasks

## 1. Warning

- [ ] 1.1 Write `tests/tasks/unnamed-files.test.ts` first with the scenarios of REQ-TASK-024. Then compare the changed files with the lanes in `src/lanes/plan.ts` and print the line in `src/cli/workflow.ts`. [REQ-TASK-024] Verify: `bun run typecheck && bun test tests/tasks/unnamed-files.test.ts tests/tasks/commit-left.test.ts`

## 2. Lead

After: none

- [ ] 2.1 Write `tests/skills/lead.test.ts` first with the scenarios of REQ-SKL-013. Lint `lead.md` there too. Then write `skills/specctx-run/lead.md` and change the first lines, the `ask`, `work`, and `stop` bullets, and the commit rule of `skills/specctx-run/SKILL.md`. Extend `tests/skills/lanes.test.ts` for REQ-SKL-010. Refresh `src/assets.generated.ts`, `.claude/skills/specctx-run/`, and `.agents/skills/specctx-run/` with `bun run build && node dist/cli.js init --skills --force`. Run `git add -N .claude/skills/specctx-run/lead.md` before `task done`. [REQ-SKL-013] [REQ-SKL-010] Verify: `bun run build && bun test tests/skills tests/init`

## 3. Close

- [ ] 3.1 Describe the lead and the warning in `docs/reference.md`, add the amendment of change 099 to `decisions/ADR-016-many-agents-one-repo.md` and update its step 5. Add the entry to `CHANGELOG.md`, and write `docs/verification/099.md`. [REQ-SKL-013] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/099.md && bun test tests/skills/lead.test.ts`
- [ ] 3.2 Run the full CI steps and fix any failure that the change caused. [REQ-SKL-013] Verify: `bun run ci:local`
