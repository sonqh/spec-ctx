## ADDED Requirements

### Requirement: REQ-TASK-018 A failed commit shows its cause
A failed task commit or `commit` command SHALL print `specctx: commit failed: <last line>` as the first stderr line. `<last line>` is the last non-empty line of git stderr, else of git stdout. A task commit SHALL end that line with `. Run <retry> to retry.` When the output has more than one non-empty line, `git output:` SHALL follow. Its last 10 non-empty lines SHALL follow that, each indented by two spaces.

Refs: REQ-TASK-013, REQ-LOOP-020

#### Scenario: SCN-TASK-018-1 Hook output
- **WHEN** a `pre-commit` hook prints `index rebuilt`, then `stale-evidence 002/1.1 package.json`, then exits 1, and `task done 002/2.1` passes
- **THEN** the first stderr line is `specctx: commit failed: stale-evidence 002/1.1 package.json. Run <run> commit task 002/2.1 to retry.`, then `git output:`, `  index rebuilt`, and `  stale-evidence 002/1.1 package.json` follow, and the exit code is 0

#### Scenario: SCN-TASK-018-2 Twelve lines
- **WHEN** the hook prints 12 lines `line 1` to `line 12` and exits 1, and `commit plan` runs
- **THEN** stderr holds `specctx: commit failed: line 12` and `  line 3` to `  line 12`, holds no `  line 2`, and the exit code is 1

### Requirement: REQ-TASK-019 Reopen keeps a diff base
`task reopen <id>` SHALL write a diff base, as `task start` takes it, into the local reopen record of the task. `task done` SHALL use that base when `.ctx/current.json` holds no base of the task. `task reopen` SHALL leave `.ctx/current.json` as it is.

Refs: REQ-TASK-009, REQ-TASK-005, REQ-LOOP-021

#### Scenario: SCN-TASK-019-1 The repair keeps its diff
- **WHEN** task `1.1` is done, `task reopen 1.1 "stale"` runs, then `src/new.ts` is created, then `task done 1.1` passes with no `task start`
- **THEN** the evidence holds `src/new.ts` in `files` and `diff`, and stderr holds no `no diff base` note

#### Scenario: SCN-TASK-019-2 The current task stays
- **WHEN** `task start 1.2` ran and `task reopen 1.1 "stale"` runs
- **THEN** `.ctx/current.json` holds the same bytes as before, and `next --json` still returns the action it returned before the reopen for `1.2`

## MODIFIED Requirements

### Requirement: REQ-TASK-010 Carry the diff on repair
`task done` SHALL carry the `diff` paths of the local reopen record of the task into `files` and `diff`, with or without a matching `base`. With no matching `base` and no record, it SHALL carry the `diff` of the newest `reopened-*` copy of the task. It keeps only paths that still exist and pass the filters of REQ-TASK-009. A source with no `diff` field carries nothing. The note still prints when no base matches and no path is carried.

Refs: REQ-TASK-009, REQ-TASK-005

#### Scenario: SCN-TASK-010-1 Reopen then done
- **WHEN** a task closed with `diff` of `src/b.ts`, then `task reopen` and `task done` run with no `task start`
- **THEN** the new evidence holds `src/b.ts` in `files` and `diff`, and a reopened copy with no `diff` field carries nothing

#### Scenario: SCN-TASK-010-2 An old copy still carries
- **WHEN** no local record exists and `1.1.reopened-2.json` holds `diff` of `src/c.ts`
- **THEN** `task done` with no `task start` holds `src/c.ts` in `files` and `diff`

#### Scenario: SCN-TASK-010-3 Carry joins the new diff
- **WHEN** a task closed with `diff` of `src/b.ts`, `task reopen` ran, the repair edits `src/d.ts`, and `task done` passes
- **THEN** the new evidence holds both `src/b.ts` and `src/d.ts` in `diff`
