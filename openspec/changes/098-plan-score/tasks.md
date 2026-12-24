# Tasks

## 1. Score

- [x] 1.1 Write `tests/lanes/score.test.ts` first with the scenarios of REQ-LOOP-037. Then write `src/lanes/score.ts`: the score of one plan, its longest chain, and the sentence for people. Add SCN-LOOP-037-6 to `tests/lanes/worktrees.test.ts`. [REQ-LOOP-037] Verify: `bun run build && bun run typecheck && bun test tests/lanes/score.test.ts tests/lanes/worktrees.test.ts`

## 2. Lanes output

After: 1

- [ ] 2.1 Extend `tests/cli/lanes.test.ts` with SCN-LOOP-032-7 and SCN-LOOP-032-8 first, and close one task in SCN-LOOP-032-6. Then print the score in `src/cli/commands.ts`. [REQ-LOOP-032] Verify: `bun run typecheck && bun test tests/cli/lanes.test.ts`

## 3. Plan question

After: 1

- [x] 3.1 Extend `tests/loop/plan-stop.test.ts` with SCN-LOOP-009-5 first. Then put the score into the question in `src/loop/next.ts`. [REQ-LOOP-009] Verify: `bun run typecheck && bun test tests/loop`

## 4. Skill

After: none

- [x] 4.1 Write `tests/skills/plan-lanes.test.ts` first with the scenarios of REQ-SKL-012. Then change the planning part and the `ask` bullet of `skills/specctx-run/SKILL.md`, and add `## Lanes` to `schemas/spec-driven-ids/templates/design.md`. Refresh `src/assets.generated.ts`, `.claude/skills/specctx-run/SKILL.md`, and `.agents/skills/specctx-run/SKILL.md` with `bun run build && node dist/cli.js init --skills --force`. [REQ-SKL-012] Verify: `bun run build && bun test tests/skills tests/schema tests/init && bash tests/paths/fresh.sh`

## 5. Close

- [ ] 5.1 Document the score in `docs/reference.md`, add the entry to `CHANGELOG.md`, and write `docs/verification/098.md` with the score of the plans 083 to 098. [REQ-LOOP-037] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md docs/reference.md docs/verification/098.md && bun test tests/lanes/score.test.ts`
- [ ] 5.2 Run the full CI steps and fix any failure that the change caused. [REQ-LOOP-037] Verify: `bun run ci:local`
