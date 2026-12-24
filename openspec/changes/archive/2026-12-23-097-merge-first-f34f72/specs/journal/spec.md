## MODIFIED Requirements

### Requirement: REQ-JRN-002 Signals
`signals` SHALL hold only values of this set: `init-ok`, `context-has-code-or-test`, `empty-context`, `truncated-context`, `usage-error`, `internal-error`, `no-free-lane`, `merge-first`. A kept block of kind code or test in `context` output gives the first. `bundle` gives no signal about blocks. Exit 2 gives `usage-error`. Exit 3 gives `internal-error` and an `err` object with `name`, `code`, and `frames`. A frame is a spec-ctx path and a line. It holds no message.

Refs: REQ-JRN-001, ADR-009

#### Scenario: SCN-JRN-002-1 Context signals
- **WHEN** `context` runs on a task whose bundle keeps a code or test line, then on a path with no links
- **THEN** the first line has `context-has-code-or-test` and the second has `empty-context`

#### Scenario: SCN-JRN-002-2 Usage and truncation
- **WHEN** an unknown command runs, then `context` runs with a budget that omits blocks
- **THEN** the first line has `usage-error`, exit 2, and `cmd` of `?`. The second has `truncated-context`

#### Scenario: SCN-JRN-002-3 Internal error
- **WHEN** a command exits 3 on a damaged index
- **THEN** the line has `internal-error` and `err` with `name`, `code`, and `frames`. No frame is outside the package. No text of the error message appears

#### Scenario: SCN-JRN-002-4 The lane signals
- **WHEN** plain `next` returns `lanes_busy`, then `next --change 002` returns `lanes_busy`, then `next` returns `merge_first` with and without `--change`, then `next` returns `start`
- **THEN** the first line has `no-free-lane`, and each `merge_first` line has `merge-first`. The second line and the last line have no signal

### Requirement: REQ-JRN-005 Report limits
`report` SHALL exit 0 with a clear message when no journal exists. It SHALL skip a line that is not valid JSON. It SHALL never run `gh` and never use the network. Only `report` and the decision of `next` (REQ-LOOP-036) SHALL read `runs.jsonl`. The journal SHALL NOT feed anything else.

Refs: REQ-JRN-004, ADR-003, ADR-016

#### Scenario: SCN-JRN-005-1 No journal
- **WHEN** `report` runs and no journal file exists
- **THEN** it exits 0 and prints a message that says no journal exists

#### Scenario: SCN-JRN-005-2 Read rule
- **WHEN** a source test lists the files under `src/` that name `runs.jsonl`
- **THEN** only the journal module, the report module, and the one reader for `next` appear, and no source file runs `gh` or opens a network socket for `report`

#### Scenario: SCN-JRN-005-3 What next reads
- **WHEN** `next` reads the journal of another worktree
- **THEN** it takes only `cmd`, `exit`, `at`, and `signals`, skips a damaged line, and writes nothing there

### Requirement: REQ-JRN-003 Journal safety
The journal SHALL create `.ctx/local` only when `<root>/openspec/` is a directory. It SHALL write `.ctx/local/.gitignore` with `*` when absent. Before an append it SHALL rename a file over 256 KB to `runs.1.jsonl`. Any failure SHALL stay silent. The write SHALL NOT change the exit code, stdout, or stderr. `SPECCTX_JOURNAL=0` SHALL switch it off.

Refs: REQ-JRN-001, ADR-009

#### Scenario: SCN-JRN-003-1 Ignore file and rotation
- **WHEN** a run appends to a journal over 256 KB
- **THEN** that file becomes `runs.1.jsonl`, a new `runs.jsonl` holds one line, and `.ctx/local/.gitignore` is `*`

#### Scenario: SCN-JRN-003-2 Off switch and failure
- **WHEN** a run has `SPECCTX_JOURNAL=0`, then a run has a plain file at `.ctx/local`
- **THEN** the first run writes nothing, and the second run keeps its exit code and its output
