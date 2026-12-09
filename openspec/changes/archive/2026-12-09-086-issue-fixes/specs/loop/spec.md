## MODIFIED Requirements

### Requirement: REQ-LOOP-020 Commit config and the stop commits
`[loop] commit` SHALL take `"off"` or `"task"`, default `"off"`. Another value SHALL exit 2. `init` SHALL write the key. `specctx commit task <id>`, `commit plan <c>`, and `commit archive <c>` SHALL commit the paths of a done task, of a planned change, and of an archived change. The plan and archive forms SHALL print `left out: <path>` for each other changed path. A move counts as two paths. With `"off"` each SHALL print `commit: off`.

Refs: ADR-012, REQ-LOOP-003

#### Scenario: SCN-LOOP-020-1 Bad value
- **WHEN** `[loop] commit` is `"yes"`
- **THEN** every command exits 2 with `loop.commit must be "off" or "task".`

#### Scenario: SCN-LOOP-020-2 Plan commit
- **WHEN** `[loop] commit = "task"` and `specctx commit plan 070` runs with the change folder new and `src/b.ts` changed
- **THEN** `HEAD` has the subject `plan: 070-commit-per-task`, holds the change folder, a new `decisions/ADR-099-x.md`, and the session files, and `src/b.ts` stays out

#### Scenario: SCN-LOOP-020-3 Archive commit
- **WHEN** `[loop] commit = "task"`, the change sits under `archive/`, and `specctx commit archive 070` runs
- **THEN** `HEAD` has the subject `archive: 070-commit-per-task`, and `openspec/` and `.ctx/` are clean

#### Scenario: SCN-LOOP-020-4 Off
- **WHEN** `[loop] commit = "off"` and `specctx commit plan 070` runs
- **THEN** it prints `commit: off`, exits 0, and writes no commit

#### Scenario: SCN-LOOP-020-5 Retry a task commit
- **WHEN** the commit of `002/2.1` failed, the hook is gone, and `specctx commit task 002/2.1` runs
- **THEN** `HEAD` has the subject `002/2.1: <task text>` and holds the files of the task

#### Scenario: SCN-LOOP-020-6 Archive leaves stray files out
- **WHEN** the untracked `.claude/worktrees/w/a.txt` and a changed `src/c.ts` exist and `specctx commit archive 070` runs
- **THEN** neither is in `HEAD`, and the output holds `left out: .claude/worktrees/w/a.txt` and `left out: src/c.ts`

#### Scenario: SCN-LOOP-020-7 Plan names what it leaves out
- **WHEN** a backlog folder `openspec/backlog/070/` was moved into the change folder with `git mv`, `docs/plan.md` changed, and `specctx commit plan 070` runs
- **THEN** `HEAD` holds the change folder, and the output holds `left out: docs/plan.md` and `left out: openspec/backlog/070/proposal.md`, and `--json` lists both in `left_out`
