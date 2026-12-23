# Tasks

## 1. Records

- [x] 1.1 Write `tests/cli/skills-config.test.ts` first with the scenarios of REQ-LEARN-001. Then read and check `[skills]` in `src/config.ts`, and add the commented section to its init text. [REQ-LEARN-001] Verify: `bun run typecheck && bun test tests/cli/skills-config.test.ts tests/config.test.ts tests/init`
- [x] 1.2 Write `tests/learn/records.test.ts` first with the scenarios of REQ-LEARN-005 at the level of the functions. Then add `src/learn/records.ts`. It writes and reads a record of a skill and a lesson of each kind, and lists the experiences now and before. A damaged file gives one line. A record holds its change folder, also in `tests/cli/ran.test.ts`. [REQ-LEARN-005] Verify: `bun run typecheck && bun test tests/learn/records.test.ts`

## 2. Next

After: 1

- [x] 2.1 Write `tests/loop/skill-next.test.ts` first with the scenarios of REQ-LEARN-002. Then return `skill` in `src/loop/next.ts`, and extend the walk over the actions in `tests/loop/next.test.ts`. [REQ-LEARN-002] [REQ-LOOP-001] [REQ-LOOP-009] Verify: `bun run typecheck && bun test tests/loop`
- [x] 2.2 Write `tests/loop/learn-next.test.ts` first with the scenarios of REQ-LEARN-006, SCN-LOOP-026-4, and SCN-LOOP-015-1. Then return `learn` in `src/loop/next.ts`, compare the gate with the records, and extend `tests/loop/next.test.ts`. Adapt `tests/loop/archive-stop.test.ts` and `tests/cli/run-prefix.test.ts` to the new step. In `src/handoff/handoff.ts`, only a question at the archive stop gets the archive stage. `tests/handoff/learned.test.ts` runs the gate first. [REQ-LOOP-007] [REQ-LEARN-006] [REQ-LOOP-015] [REQ-LOOP-026] Verify: `bun run typecheck && bun test tests/loop tests/lanes`

## 3. Notes

After: 1

- [x] 3.1 Write `tests/cli/learn-note.test.ts` first with the scenarios of REQ-LEARN-004, the output of REQ-LEARN-005, and SCN-LEARN-010-3. Then add `learn`, `learn note`, and `learn drop` in `src/cli/learn.ts`, `src/cli/args.ts`, `src/cli/help.ts`, and `src/cli/commands.ts`. Record `tests/fixtures/help-golden/help.out` and `tests/fixtures/help-golden/pages.out` again. [REQ-LEARN-004] [REQ-LEARN-005] Verify: `bun run typecheck && bun test tests/cli/learn-note.test.ts tests/cli/help.test.ts`

## 4. Archive and proposals

After: 1

- [x] 4.1 Write `tests/handoff/learned.test.ts` first with the scenarios of REQ-LEARN-009. Then add the lessons to the question in `src/handoff/handoff.ts`. [REQ-LEARN-009] Verify: `bun run typecheck && bun test tests/handoff`
- [x] 4.2 Write `tests/git/learn-commit.test.ts` first with the scenarios of REQ-LEARN-012. Then take the records in the three commits, in `src/git/commit.ts` and `src/cli/workflow.ts`. [REQ-LEARN-012] Verify: `bun run typecheck && bun test tests/git tests/tasks`
- [x] 4.3 Write `tests/learn/proposals.test.ts` first with SCN-LEARN-010-1 and SCN-LEARN-010-2. Then add `openProposals` in `src/learn/proposals.ts`. [REQ-LEARN-010] Verify: `bun run typecheck && bun test tests/learn/proposals.test.ts`

## 5. Skill

After: none

- [x] 5.1 Write `tests/skills/learn.test.ts` first with the scenarios of REQ-SKL-011. Then edit the bullets and the rules of `skills/specctx-run/SKILL.md`, under 60 lines, and add both actions to `tests/skills/lint.test.ts`. Refresh `src/assets.generated.ts`, `.claude/skills/specctx-run/SKILL.md`, and `.agents/skills/specctx-run/SKILL.md` with `bun run build && node dist/cli.js init --skills --force`. [REQ-SKL-011] [REQ-SKL-001] Verify: `bun run build && bun test tests/skills`

## 6. Answers

After: 2, 3

- [x] 6.1 Write `tests/cli/ran.test.ts` first with the scenarios of REQ-LEARN-003. Then add `ran` in `src/cli/learn.ts`, `src/cli/args.ts`, `src/cli/help.ts`, and `src/cli/commands.ts`. Record `tests/fixtures/help-golden/help.out` and `tests/fixtures/help-golden/pages.out` again. [REQ-LEARN-003] Verify: `bun run typecheck && bun test tests/cli/ran.test.ts tests/cli/help.test.ts`
- [x] 6.2 Write `tests/cli/learn-answer.test.ts` first with the scenarios of REQ-LEARN-007. Then add `learn none` and `learn propose` in `src/cli/learn.ts`, `src/cli/args.ts`, and `src/cli/help.ts`, with the goldens of 6.1. [REQ-LEARN-007] Verify: `bun run typecheck && bun test tests/cli/learn-answer.test.ts tests/cli/help.test.ts`
- [x] 6.3 Write `tests/cli/learn-test.test.ts` first with the scenarios of REQ-LEARN-008. Then add `learn test` in `src/tasks/evidence.ts`, `src/cli/learn.ts`, `src/cli/args.ts`, and `src/cli/help.ts`, with the goldens of 6.1. [REQ-LEARN-008] Verify: `bun run typecheck && bun test tests/cli/learn-test.test.ts tests/cli/help.test.ts`

## 7. Start of a proposal

After: 2, 4

- [x] 7.1 Write `tests/loop/proposal-next.test.ts` first with the scenarios of REQ-LEARN-011. Then start an open proposal in `src/loop/next.ts`. [REQ-LEARN-011] Verify: `bun run typecheck && bun test tests/loop`

## 8. Close

- [x] 8.1 Write `tests/learn/loop.test.ts`. A worker runs only `next` and the command that it prints, from a finished plan to the archive. The project has two plan skills, one review, one reopen, and one proposal. The next change starts from the proposal and stops at the plan question. Measure `next` before and after. Fix what it finds. [REQ-LEARN-002] [REQ-LEARN-006] [REQ-LEARN-011] Verify: `bun run typecheck && bun test tests/learn tests/loop`
- [x] 8.2 Turn on `[skills]` in `spec-ctx.toml` with the two reviews of `CLAUDE.md`, and shorten that rule there. Document the section, the two actions, and the commands in `docs/reference.md`. Add the entry to `CHANGELOG.md`, and write `docs/verification/096.md` with the measures and the record of the trial. Fold the amendment into `decisions/ADR-017-agents-learn-alone.md`. [REQ-LEARN-001] Verify: `node dist/cli.js lint tells --baseline 0 CHANGELOG.md CLAUDE.md docs/reference.md docs/verification/096.md && bun test tests/gov tests/cli/skills-config.test.ts`
- [x] 8.3 Run the full CI steps and fix any failure that the change caused. [REQ-LEARN-011] Verify: `bun run ci:local`
