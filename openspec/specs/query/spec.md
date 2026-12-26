# query Specification

## Purpose
Three read commands give an agent the slice of the spec tree one task needs. Find IDs by words. See what links to an ID. Get a budgeted markdown bundle.

## Requirements

### Requirement: REQ-QRY-001 query
`specctx query <term...>` SHALL return canonical entries that match every term in `id`, `title`, or `text`, case-insensitive. REQ-QRY-033 sets the order. REQ-QRY-034 sets the fallback and `--exact`. Output: one untruncated line per hit, `id  kind  status  file:line  title`. Flags: `--kind` (any case), `--change`, `--all` (every copy), `--limit N` (default 20), `--exact`, `--json`. No term with `--change` SHALL list every entry of that change. No term without it is a usage error.

Refs: ADR-003

#### Scenario: SCN-QRY-001-1 Two terms
- **WHEN** `specctx query push main` runs on the parity fixture
- **THEN** every hit contains both terms and no hit lacks one

#### Scenario: SCN-QRY-001-2 No duplicates
- **WHEN** `specctx query revert` runs without `--all`
- **THEN** each ID appears once

#### Scenario: SCN-QRY-001-3 Ranking
- **WHEN** `specctx query APPLY-007` runs
- **THEN** `REQ-APPLY-007` is the first line

#### Scenario: SCN-QRY-001-4 Kind in upper case
- **WHEN** `specctx query revert --kind REQ` runs on the parity fixture
- **THEN** the output equals the output of `specctx query revert --kind req` and is not empty

#### Scenario: SCN-QRY-001-5 A change with no term
- **WHEN** `specctx query --change add-mfa --kind req` runs on the no-ID fixture after `adopt`
- **THEN** it lists every canonical requirement of `add-mfa`, one per line, sorted by ID, and `specctx query --kind req` with no term and no `--change` exits 2 with `query needs at least one term`

### Requirement: REQ-QRY-002 related
`specctx related <ID> [--depth N] [--all]` SHALL print one line per linked entry: `<kind>  <id>  <status>  <file>:<line>  <reason>`. Reasons: `scenario of`, `ref from`, `ref to`, `decision for`, `task cites`, `implements`, `covers`. Default depth 1. Canonical entries only unless `--all`.

#### Scenario: SCN-QRY-002-1 Reasons
- **WHEN** `specctx related REQ-APPLY-005` runs on the parity fixture
- **THEN** every line has a reason from the list and `SCN-APPLY-005-1` has `scenario of`

### Requirement: REQ-QRY-003 bundle
`specctx bundle <ID...> [--budget N] [--depth D] [--all]` SHALL print the canonical text of each named ID, its scenarios, the decisions that reference it, and related entries to depth D. Each block SHALL start with `-- <id> | <file>:<line> | <status> | <reason>`. Order: requested IDs, ADRs, decisions, REQs, tasks, code and test paths. It SHALL fit the blocks in N characters (default 8000), except REQ-QRY-018 blocks, and print `truncated: <count> entries omitted: <ids>` for entries with no card.

#### Scenario: SCN-QRY-003-1 Budget respected
- **WHEN** `specctx bundle REQ-APPLY-001 --budget 2000` runs
- **THEN** the output is at most 2000 characters plus the trailer lines, when every requested block fits

#### Scenario: SCN-QRY-003-2 Code paths only
- **WHEN** a bundle includes code entries
- **THEN** it prints their `file:line`, never file contents

#### Scenario: SCN-QRY-003-3 Canonical text
- **WHEN** a main spec and an archive copy differ for an ID
- **THEN** the bundle prints the main text

#### Scenario: SCN-QRY-003-4 Parity
- **WHEN** both engines run `bundle REQ-APPLY-001 --budget 3000` on the parity fixture
- **THEN** the outputs are byte-identical

### Requirement: REQ-QRY-004 Bundle block
`specctx bundle <REQ-ID...> --block` SHALL print the canonical block of each requirement exactly as it sits in its spec file. That is the header, the body, the Refs line, and every scenario. It SHALL print no provenance line, no related entry, and no trailer. It SHALL ignore `--budget` and `--depth`. One blank line separates blocks. An ID that is not a REQ SHALL exit 2.

Refs: REQ-QRY-003

#### Scenario: SCN-QRY-004-1 Verbatim block
- **WHEN** `bundle REQ-APPLY-001 --block` runs
- **THEN** the output equals the requirement in the main spec. It runs from the header to the line before the next requirement header. Trailing blank lines go and one newline stays

#### Scenario: SCN-QRY-004-2 Two IDs and no budget
- **WHEN** `bundle REQ-APPLY-001 REQ-APPLY-007 --block --budget 10` runs
- **THEN** the output holds both blocks, separated by one blank line, and holds no line that starts with `-- `

#### Scenario: SCN-QRY-004-3 Not a requirement
- **WHEN** `bundle SCN-APPLY-001-9 --block` runs
- **THEN** the exit code is 2 and stderr names the ID

### Requirement: REQ-QRY-005 Lookup by file
`specctx related <path>` and `specctx bundle <path>` SHALL accept a file where they accept an ID. The path is relative to the root, or any path that resolves inside it. The answer SHALL list the requirements, scenarios, tasks, and decisions linked to the file, in the format of REQ-QRY-002. `related` SHALL list no code and no test entry. `bundle` follows REQ-QRY-017. `--depth` counts from the entries that the file links to. An ID wins over a path of the same text.

Refs: REQ-QRY-002, REQ-QRY-003

#### Scenario: SCN-QRY-005-1 Related by path
- **WHEN** `src/a.ts` has a code tag for REQ-AB-001 and `related src/a.ts` runs
- **THEN** the output has the line of REQ-AB-001 and the lines of its scenarios, in the format of `related REQ-AB-001`, and no code or test line

#### Scenario: SCN-QRY-005-2 Bundle by path
- **WHEN** `bundle src/a.ts` runs for the same file
- **THEN** the output has the provenance line and block of REQ-AB-001 and a reason that starts with `implements`

#### Scenario: SCN-QRY-005-3 Absolute path and subfolder
- **WHEN** `related` gets the absolute path of the file, or runs from `src/` with `a.ts`
- **THEN** the output equals the output for `src/a.ts`

### Requirement: REQ-QRY-006 File edge reasons
A file SHALL link to an entry in three ways. Each has its own reason. `implements, tag at <file>:<line>`: a code tag names the REQ. `covers, tag at <file>:<line>`: a `Covers:` tag names the REQ. `mentions, in task line`: a task of an active change names the file in backticks.

Refs: REQ-QRY-005, REQ-IDX-008, REQ-IDX-009

#### Scenario: SCN-QRY-006-1 Implements and covers
- **WHEN** `src/a.ts` has two REQ IDs on one tag line and `tests/a.test.ts` has a `Covers:` line
- **THEN** `related src/a.ts` shows both REQs with `implements, tag at src/a.ts:1` and `related tests/a.test.ts` shows the REQ with `covers, tag at`

#### Scenario: SCN-QRY-006-3 Mentions
- **WHEN** a task line of an active change names `src/a.ts` in backticks
- **THEN** `related src/a.ts` shows the task with the reason `mentions, in task line`

### Requirement: REQ-QRY-008 Path errors and no links
A path that is not a file inside the repository SHALL exit 2 with one line on stderr that names the path. That covers a missing path, a directory, and a path outside the root. A file with no links SHALL print `no links: <path>` and exit 0. With `--json`, `related` prints `[]` for it. An unknown ID keeps the line `unknown id <ID>`.

Refs: REQ-QRY-005

#### Scenario: SCN-QRY-008-1 Missing file
- **WHEN** `related src/none.ts` runs and the file does not exist
- **THEN** the exit code is 2 and stderr is one line that names `src/none.ts`

#### Scenario: SCN-QRY-008-2 Outside and directory
- **WHEN** `related` gets a path outside the root, or the directory `src`
- **THEN** the exit code is 2 and stderr is one line that names the path

#### Scenario: SCN-QRY-008-3 No links
- **WHEN** `related README-none.md` runs for an existing file with no links
- **THEN** stdout is `no links: <path>` and the exit code is 0

#### Scenario: SCN-QRY-008-4 Unknown ID
- **WHEN** `related REQ-NOPE-001` runs
- **THEN** stderr is `unknown id REQ-NOPE-001` and the exit code is 2

### Requirement: REQ-QRY-009 Task edges
A task that is the start SHALL reach the requirements and scenarios of the delta specs in its own change folder, with the reason `delta in change of <task>`. A task SHALL reach the decisions in its `design:` links, with the reason `design named in <task>`. A decision SHALL reach the tasks that name it, with the reason `task names <decision>`. A requirement SHALL NOT reach the tasks of its change by these edges.

Refs: REQ-QRY-002, REQ-IDX-010, REQ-IDX-012

#### Scenario: SCN-QRY-009-1 Task to deltas and decisions
- **WHEN** `related 009/1.1` runs and the task names `D3` in a change with delta REQ-TH-001 that the task does not cite
- **THEN** the output has REQ-TH-001 with `delta in change of 009/1.1` and `009/D3` with `design named in 009/1.1`

#### Scenario: SCN-QRY-009-2 One way only
- **WHEN** `related REQ-TH-001` runs for a requirement that a delta spec of change 009 holds
- **THEN** the output has no task that only shares the change, and `related 009/D3` lists the task with `task names 009/D3`

#### Scenario: SCN-QRY-009-3 Archived change
- **WHEN** change 009 sits in the archive and `related 009/1.1` runs
- **THEN** the output has the main requirement for each delta ID of the archived change, with `delta in change of 009/1.1`

### Requirement: REQ-QRY-010 Capability edges
A requirement SHALL reach its capability, with the reason `capability of <req>`. The name comes from the `specs/<cap>/spec.md` path. A capability SHALL reach its requirements, with the reason `requirement in <cap>`, only when it is the start. `related` and `bundle` SHALL also list the main version of a modified requirement, with the reason `main version of <ID>`.

Refs: REQ-IDX-010, REQ-QRY-009

#### Scenario: SCN-QRY-010-1 Requirement and capability
- **WHEN** `related REQ-TH-001` and `related cap/thing` run
- **THEN** the first output has `cap/thing` with `capability of REQ-TH-001` and the second has REQ-TH-001 with `requirement in cap/thing`

#### Scenario: SCN-QRY-010-2 Main version
- **WHEN** `bundle REQ-TH-001` runs and a delta MODIFIES it
- **THEN** the output has the delta block and a second block from the main spec with the reason `main version of REQ-TH-001`

#### Scenario: SCN-QRY-010-3 No siblings at depth 2
- **WHEN** `related REQ-TH-001 --depth 2` runs and `cap/thing` also holds REQ-TH-002
- **THEN** the output has `cap/thing` and does not have REQ-TH-002 through it

### Requirement: REQ-QRY-011 Change as a start
`related` and `bundle` SHALL take a change key or a folder name where they take an ID. A change SHALL reach its delta requirements and scenarios with the reason `delta in <change>`, and its capabilities with the reason `capability touched by <change>`. An ID wins over a change, and a change wins over a path.

Refs: REQ-IDX-010, REQ-QRY-005

#### Scenario: SCN-QRY-011-1 Related by change
- **WHEN** `related 009` and `related 009-add-x` run
- **THEN** both outputs are equal and list the capabilities of the change with `capability touched by change/009`

### Requirement: REQ-QRY-012 Budget order
When a bundle passes its budget, `bundle` SHALL keep entries by class. Class 0 holds the requested IDs and the main version of each, which always stay. Class 1 holds code and test lines at depth 1. Class 2 holds ADRs, active decisions, requirements, capabilities, changes, and tasks at depth 1. Class 3 holds archived decisions and entries from depth 2. A decision that names a requested ID counts as depth 1. REQ-QRY-020 sets cards and bodies. The print order stays.

Refs: REQ-QRY-003, REQ-QRY-018

#### Scenario: SCN-QRY-012-1 Code and test lines first
- **WHEN** a requirement has 3 code lines, 2 test lines, and neighbors that fill the budget
- **THEN** all 5 lines are in the output, and each neighbor requirement or task prints its card or is in the omitted list

#### Scenario: SCN-QRY-012-2 This repository
- **WHEN** `bundle REQ-LOOP-001` runs at the default budget on a temp copy of this repository
- **THEN** every code and test line that tags REQ-LOOP-001 in the index of the copy is in the output. The test never reads or writes the real `.ctx/index.json`.

#### Scenario: SCN-QRY-012-3 Decisions for a requested ID
- **WHEN** an active and an archived decision both name a requested requirement, and the budget fits one
- **THEN** the active decision stays and the archived decision is in the omitted list

### Requirement: REQ-QRY-013 Plain query hides structure
`query` with no `--kind` SHALL return no `cap` or `change` entry, so the top 20 of a plain query does not change. `query --kind cap` and `query --kind change` SHALL list them.

Refs: REQ-QRY-001, REQ-IDX-010

#### Scenario: SCN-QRY-013-1 Plain query
- **WHEN** `query thing` runs with no `--kind` and `cap/thing` and `change/009` match
- **THEN** the output has no `cap/` or `change/` row, and `query thing --change 009` has none either

#### Scenario: SCN-QRY-013-2 Kind filter
- **WHEN** `query --kind cap thing` and `query --kind change 009` run
- **THEN** the first lists `cap/thing` and the second lists `change/009`

### Requirement: REQ-QRY-014 Omitted trailer
The `truncated:` trailer of `bundle` SHALL list the IDs that lost their card, in print order, not in class order. An entry that kept its card with `| body omitted` is not in it. It SHALL never list a requested ID, because the blocks of REQ-QRY-018 always print.

Refs: REQ-QRY-003, REQ-QRY-012, REQ-QRY-018

#### Scenario: SCN-QRY-014-1 Print order
- **WHEN** a bundle drops the cards of a task and a requirement that sit in different classes
- **THEN** the trailer lists the requirement before the task, as the blocks print

#### Scenario: SCN-QRY-014-2 Requested ID never omitted
- **WHEN** a delta modifies a requested requirement, and the delta block and the main version are each longer than the budget
- **THEN** both blocks print, and the trailer does not list the requested ID

#### Scenario: SCN-QRY-014-3 Requested decision
- **WHEN** `bundle` runs for a decision and for a requirement that the decision names
- **THEN** the decision block prints once, with the reason `requested`

### Requirement: REQ-QRY-015 Context command
`specctx context <input>` SHALL answer what an agent needs before it edits. The input is one task, ID, file, or change, resolved as `bundle` resolves it. Without `--direct-only`, the output SHALL equal the output of `bundle` for that input. `context` SHALL use the walk of REQ-QRY-002 and the budget of REQ-QRY-012. It takes `--budget`, `--depth`, `--direct-only`, and `--json`. No input, or more than one, exits 2.

Refs: REQ-QRY-003, REQ-QRY-005, REQ-QRY-011, REQ-QRY-012

#### Scenario: SCN-QRY-015-1 Four kinds of input
- **WHEN** `context` runs on a task, a requirement, a file, and a change in turn
- **THEN** each output equals the output of `bundle` for the same input, and `--json` has the same `text`, `omitted`, `chars`, `budget`, and `complete`

#### Scenario: SCN-QRY-015-2 One input only
- **WHEN** `context` runs with no input, and then with two inputs
- **THEN** both runs exit 2 and print a usage line, and neither prints a block

#### Scenario: SCN-QRY-015-3 Unknown input
- **WHEN** `context REQ-NOPE-001` runs and no such ID or file exists
- **THEN** it exits 2 and stderr names the input, as `bundle` does

### Requirement: REQ-QRY-016 Task reach
For a requested task at depth 1 or more, `bundle` SHALL put the requirements that the task cites, and their main versions, in class 0. It SHALL put the code and test lines of those requirements in class 1, with the reasons `implements <REQ>` and `covers <REQ>`. It SHALL keep the decisions that name those requirements, and those that name a requested ID, at depth 1 at every depth. A task that cites no requirement gets no change from this rule.

Refs: REQ-QRY-003, REQ-QRY-012

#### Scenario: SCN-QRY-016-1 Cited requirement and its lines first
- **WHEN** a task cites a requirement with 3 code lines and 2 test lines, and its change has deltas that fill the budget
- **THEN** the requirement block and all 5 lines are in the output, and the omitted IDs are deltas or tasks

#### Scenario: SCN-QRY-016-2 This repository
- **WHEN** `bundle 045/2.1` runs at the default budget on a temp copy of this repository
- **THEN** the output holds every code and test line that tags REQ-QRY-006 in the index of the copy. The test never reads or writes the real `.ctx/index.json`.

#### Scenario: SCN-QRY-016-3 A task with no citation
- **WHEN** a task cites no requirement and `bundle` runs on it
- **THEN** the output holds the task, its deltas, and its designs, and no code or test line

#### Scenario: SCN-QRY-016-4 Decision blocks stay
- **WHEN** a decision names a cited requirement, and the change has deltas that fill the budget, at `--depth 1` and at `--depth 2`
- **THEN** both outputs hold the decision block with the reason `decision for <REQ>`, in the same budget class

#### Scenario: SCN-QRY-016-5 Two requested IDs
- **WHEN** `bundle` runs for two requirements at `--depth 2`, and the decision of the second is reachable from the first, and deltas fill the budget
- **THEN** the decision of the second holds the reason `decision for <REQ>` and the same budget class as at `--depth 1`

### Requirement: REQ-QRY-017 File reach
For a requested file at depth 1 or more, `bundle` SHALL put the code and test lines of its tagged requirements into class 1. Their reasons are `implements <REQ>` and `covers <REQ>`. A requirement that only a task line names adds no lines. The answer of `related` for a file does not change.

Refs: REQ-QRY-005, REQ-QRY-012

#### Scenario: SCN-QRY-017-1 A file and its own tests
- **WHEN** `src/a.ts` tags REQ-AB-001, and `tests/a.test.ts` covers it, and `bundle src/a.ts` runs
- **THEN** the output holds the lines `src/a.ts:1` and `tests/a.test.ts:1` with the reasons `implements REQ-AB-001` and `covers REQ-AB-001`

#### Scenario: SCN-QRY-017-2 This repository
- **WHEN** `context src/graph/files.ts` runs at the default budget on a temp copy of this repository
- **THEN** the output holds every code and test line that tags the requirements that the file tags, in the index of the copy

#### Scenario: SCN-QRY-017-3 A task mention adds no lines
- **WHEN** a file has no tag and an active task line names its path, and `bundle` runs on it
- **THEN** the output holds the task and no code or test line, and `related` of the file lists no code or test entry

### Requirement: REQ-QRY-018 Requested blocks stay
`bundle`, `context`, and `task start` SHALL print each block with the reason `requested`, and the main version of each requested ID, also when it passes the budget. These blocks count toward the budget. Other blocks keep the classes of REQ-QRY-012. When the kept blocks pass the budget, the output SHALL end with `over budget: <used> of <budget> characters`, after the `truncated:` line. A negative budget SHALL exit 2.

Refs: REQ-QRY-003, REQ-QRY-012, REQ-QRY-014

#### Scenario: SCN-QRY-018-1 Requested block longer than the budget
- **WHEN** a spec holds one REQ-TEST-001 that is longer than 100 characters, and `context REQ-TEST-001 --budget 100` runs
- **THEN** the output holds the REQ-TEST-001 block and the `over budget:` line, it exits 0, and `omitted` does not hold REQ-TEST-001

#### Scenario: SCN-QRY-018-2 Several requested IDs
- **WHEN** `bundle` runs for two requirements, and each block is longer than the budget
- **THEN** both blocks print in the order of the input

#### Scenario: SCN-QRY-018-3 Task line
- **WHEN** a task line is longer than the budget, and `task start` runs on that task
- **THEN** the output holds the task line

#### Scenario: SCN-QRY-018-4 Over budget line
- **WHEN** the kept blocks pass the budget, and other blocks drop
- **THEN** the `truncated:` line comes first, the last line is `over budget: <used> of <budget> characters`, and `<used>` is the length of the kept blocks in code points, without the trailer lines

#### Scenario: SCN-QRY-018-5 All blocks fit
- **WHEN** every block fits in the budget
- **THEN** the output has no `over budget:` line and no `truncated:` line

#### Scenario: SCN-QRY-018-6 Zero and negative budget
- **WHEN** `bundle REQ-TH-001 --budget 0` runs, and then `bundle REQ-TH-001 --budget -1`
- **THEN** the first run prints the requested block, the `truncated:` line, and the `over budget:` line, and exits 0. The second run exits 2 and prints no block.

### Requirement: REQ-QRY-019 Completeness fields
`bundle --json` and `context --json` SHALL print `text`, `omitted`, `body_omitted`, `chars`, `budget`, and `complete`. `chars` counts the code points of `text`. `body_omitted` lists the IDs with the marker. `complete` is true only when `omitted` and `body_omitted` are empty. A named path that loses its card is in `omitted`. `--block` sets `budget` null, `complete` true, and both lists empty. `task start --json` holds them in `bundle`.

Refs: REQ-QRY-003, REQ-QRY-015, REQ-QRY-018

#### Scenario: SCN-QRY-019-1 Fields
- **WHEN** `bundle REQ-TH-001 --json` runs three times. The first budget drops a block. The second fits all blocks. The third run is on a lone requirement that is longer than the budget.
- **THEN** in each run `chars` equals the code point length of `text` and `budget` equals the flag. `complete` is false in the first run, true in the second, and true in the third, where `chars` is greater than `budget`.

#### Scenario: SCN-QRY-019-2 Block mode
- **WHEN** `bundle REQ-TH-001 --block --json` runs
- **THEN** `budget` is null, `complete` is true, `omitted` and `body_omitted` are empty, and `chars` equals the code point length of `text`

#### Scenario: SCN-QRY-019-3 Task start
- **WHEN** `task start <task> --json` runs
- **THEN** its `bundle` object holds `chars`, `budget`, and `complete` with the same rules

### Requirement: REQ-QRY-020 Cards before bodies
`bundle`, `context`, and `task start` SHALL print the card of each entry of class 0, 1, and 2 before the body of any block that is not requested. The card is a line that starts `-- <id> | <file>:<line> | <status> | <reason>`. An entry whose body does not fit keeps its card, which then ends with `| body omitted`. A card that does not fit goes to `truncated:`. The print order does not change.

Refs: REQ-QRY-003, REQ-QRY-012, REQ-QRY-018

#### Scenario: SCN-QRY-020-1 Cards survive long bodies
- **WHEN** a task cites 5 requirements whose bodies fill the budget, and they have 3 code lines and 2 test lines
- **THEN** all 5 code and test lines print, and every cited requirement has its card

#### Scenario: SCN-QRY-020-2 Body omitted marker
- **WHEN** the body of a depth 1 requirement does not fit
- **THEN** its card ends with `| body omitted`, its body is absent, and its ID is not in `omitted`

#### Scenario: SCN-QRY-020-3 Many deltas
- **WHEN** the change of a task holds 14 delta requirements that cannot all fit at the default budget
- **THEN** the output holds 14 delta cards, and the trailer names none of them

#### Scenario: SCN-QRY-020-4 Card lost
- **WHEN** `context` runs with `--budget 0` on a task with depth 1 entries
- **THEN** the task block prints, the trailer names the depth 1 entries, and no card ends with the marker

#### Scenario: SCN-QRY-020-5 Everything fits
- **WHEN** every block fits in the budget
- **THEN** no card ends with the marker, and the output has no `truncated:` line

### Requirement: REQ-QRY-021 Task named paths
For a requested task at depth 1 or more, `bundle` SHALL print one class 1 card for each path in `paths` of the task. The reason is `named by <task>`. These cards print after the `implements` and `covers` lines. A path that is no file, or that already has a line in the output, prints no card. `related` of a file SHALL list only tasks of active changes as `mentions`.

Refs: REQ-QRY-006, REQ-QRY-012, REQ-IDX-009

#### Scenario: SCN-QRY-021-1 Named file
- **WHEN** a task line names `src/a.ts`, a file with no tag, and `context` runs on the task
- **THEN** the output holds the line `-- src/a.ts | src/a.ts | active | named by <task>`, after any `implements` and `covers` line

#### Scenario: SCN-QRY-021-2 Missing path and duplicate
- **WHEN** a task line names `src/zz.ts`, which is no file, and a file that already has an `implements` line in the output
- **THEN** the output has no card for `src/zz.ts` and one line for the other file

#### Scenario: SCN-QRY-021-3 Archived task
- **WHEN** `context` runs on a task of an archived change whose line names an existing file
- **THEN** the output holds the `named by` card of that file

#### Scenario: SCN-QRY-021-4 Related of a file
- **WHEN** an archived task and an active task name `src/a.ts`, and `related src/a.ts` runs
- **THEN** the output lists only the active task, with the reason `mentions, in task line`

### Requirement: REQ-QRY-022 Uncited task label
When a requested task cites no requirement that the index holds, `bundle` and `context` SHALL print one `note:` line after the blocks of REQ-QRY-018. The line is for the first such task. It says where the blocks come from, and that the word order of REQ-QRY-043 is a guess. It asks for a `[REQ-...]` citation only when the index holds a requirement ID. The note is no block. It does not count toward the budget and is no entry of `omitted`.

Refs: REQ-QRY-016, REQ-QRY-018, REQ-QRY-043

#### Scenario: SCN-QRY-022-1 Uncited task
- **WHEN** a task line has no `[REQ-...]` citation, and `context` runs on it
- **THEN** the `note:` line with the task ID follows the task block, and the deltas and designs of its change follow it

#### Scenario: SCN-QRY-022-2 Cited task
- **WHEN** a task cites a requirement that the index holds
- **THEN** the output has no `note:` line

#### Scenario: SCN-QRY-022-3 Unknown citation
- **WHEN** a task cites only an ID that the index lacks
- **THEN** the output has the `note:` line, and `omitted` does not list it

#### Scenario: SCN-QRY-022-4 Several tasks
- **WHEN** `bundle` runs for two uncited tasks
- **THEN** the output has one `note:` line, and it names the first task

#### Scenario: SCN-QRY-022-5 Guessed order
- **WHEN** the change of the task holds two requirements with an ID
- **THEN** the line is `note: <task> cites no requirement that the index holds. The requirements of its change print in the order of the words that they share with the task. This order is a guess. Add a [REQ-...] citation.`
- **AND** with one requirement or none, the middle part is `The blocks come from its change and the paths it names.`
- **AND** in a project with no requirement ID, the last sentence is absent

### Requirement: REQ-QRY-023 Provenance class
Each card of `bundle`, `context`, and `task start` SHALL carry a fifth column: `declared`, `tagged`, `structural`, or `verified`. `declared` is a written link: requested, ref, citation, task line, or named path. `tagged` is a `// REQ` or `Covers:` tag. `structural` is a derived edge of a change, a capability, or a main version. `verified` is a tagged line whose file sits in the evidence of a done task that cites its requirement, with the same hash.

Refs: REQ-QRY-003, REQ-QRY-020

#### Scenario: SCN-QRY-023-1 Classes
- **WHEN** `context` runs on a task that cites a requirement with a tagged code line, a tagged test line, and a change delta
- **THEN** the requested task card ends with `declared`, the code and test cards with `tagged`, and the delta card with `structural`, each in the fifth column

#### Scenario: SCN-QRY-023-2 Verified line
- **WHEN** a done task cites REQ-X, its fresh evidence lists `src/a.ts`, and `src/a.ts` holds a REQ-X tag
- **THEN** the card of that code line ends with `verified`

#### Scenario: SCN-QRY-023-3 Changed file
- **WHEN** `src/a.ts` changed after the evidence, or no done task cites its requirement
- **THEN** its card ends with `tagged` and never `verified`

#### Scenario: SCN-QRY-023-4 Old columns
- **WHEN** a card ends with `| body omitted`
- **THEN** the marker follows the trust columns, and the first four columns equal those of change 060

### Requirement: REQ-QRY-024 Task evidence state
A task card SHALL carry a sixth column after the provenance: `fresh`, `stale since <path>`, or `no evidence`. A done task of an active change is `fresh` when every file of its evidence has its recorded hash. Else it is `stale since` the first stale path, as `staleOf` finds it. A done task of an archived change with evidence is `fresh`. Any other task is `no evidence`. No card prints `current`.

Refs: REQ-QRY-023, REQ-CHK-003, REQ-LOOP-008

#### Scenario: SCN-QRY-024-1 Fresh
- **WHEN** a done task of an active change has evidence whose files match their hashes
- **THEN** its card ends with `fresh`

#### Scenario: SCN-QRY-024-2 Stale
- **WHEN** one evidence file of a done task changed
- **THEN** its card ends with `stale since <path>`, the same path as `check --strict` reports

#### Scenario: SCN-QRY-024-3 No evidence
- **WHEN** a task is open, or done with no evidence file
- **THEN** its card ends with `no evidence`

#### Scenario: SCN-QRY-024-4 Archived
- **WHEN** a done task of an archived change has an evidence file
- **THEN** its card ends with `fresh`, and with no evidence file it ends with `no evidence`

### Requirement: REQ-QRY-025 Requirement evidence state
A requirement card SHALL carry the sixth column `verified` when at least one done task that cites the requirement has `fresh` evidence under REQ-QRY-024. Else it SHALL carry `unverified`. A main version and a delta copy get the state of their ID. The engine reads each evidence file at most once per run and stops at the first fresh task.

Refs: REQ-QRY-024

#### Scenario: SCN-QRY-025-1 Verified
- **WHEN** a requirement has one citing task with fresh evidence and one with stale evidence
- **THEN** its card ends with `verified`

#### Scenario: SCN-QRY-025-2 Unverified
- **WHEN** no task cites the requirement, or every citing task is open, stale, or has no evidence
- **THEN** its card ends with `unverified`

#### Scenario: SCN-QRY-025-3 Main version
- **WHEN** a requirement has a main version and a delta copy in an active change
- **THEN** both cards carry the same state

### Requirement: REQ-QRY-026 Trust fields in JSON
`bundle --json` and `context --json` SHALL print `used` and `blocks`. `used` is the code point length of the printed blocks. It is the figure of the budget and of the `over budget:` line. It differs from `chars` by the `note:`, `truncated:`, and `over budget:` lines. `blocks` lists each printed block in order with `id`, `file`, `line`, `status`, `reason`, `provenance`, and `evidence`, which is null for a kind with no state.

Refs: REQ-QRY-019, REQ-QRY-023, REQ-QRY-025

#### Scenario: SCN-QRY-026-1 Used and chars
- **WHEN** `context --json` runs at a budget that omits one entry
- **THEN** `used` equals the code point length of the printed blocks, `chars` is greater, and the two differ by the `truncated:` line

#### Scenario: SCN-QRY-026-2 Block objects
- **WHEN** `context <task> --json` runs
- **THEN** `blocks` holds one object per printed block in print order, and each has the seven fields, with `evidence` null for a code line

#### Scenario: SCN-QRY-026-3 Block mode
- **WHEN** `bundle REQ-X --block --json` runs
- **THEN** `blocks` is empty and `used` equals `chars`

#### Scenario: SCN-QRY-026-4 Task start
- **WHEN** `task start <task> --json` runs
- **THEN** its `bundle` object holds `used` and `blocks`

### Requirement: REQ-QRY-027 Cited bodies before repeat lines
`bundle`, `context`, and `task start` SHALL fill two kinds of card after the bodies of class 0. The `named by` path cards come first. Then come the cards of the second and later code or test lines of one file. They replace the class 1 place that REQ-QRY-020 and REQ-QRY-021 give. The first line card of each file in print order keeps that place. The print order does not change. A card that does not fit goes to `truncated:`.

Refs: REQ-QRY-020, REQ-QRY-021

#### Scenario: SCN-QRY-027-1 Cited body first
- **WHEN** a task cites a requirement whose body fits only if a second line card of a file goes unprinted
- **THEN** the body prints and that line card goes to `truncated:`

#### Scenario: SCN-QRY-027-2 Named path before repeat line
- **WHEN** the room after the cited bodies holds one card, and the task has a `named by` path card and a repeat line card
- **THEN** the `named by` card prints and the repeat line card goes to `truncated:`

#### Scenario: SCN-QRY-027-3 First line stays
- **WHEN** lines 9 and 100 of one file and a line of another file all cite the task requirement and the budget is tight
- **THEN** the card of `:100` is first in print order and keeps its place. The card of `:9` fills after the bodies. The card order does not change

### Requirement: REQ-QRY-028 Impact of a file
`impact <file>` SHALL list the requirements of the direct edges of the file (REQ-QRY-006): tags, `Covers:` tags, and task lines that name it. A task that names the file adds the requirements it cites, with the reason `task names <path> in <task>`. It SHALL list the active tasks that cite a listed requirement or name the file. It SHALL count archived tasks. `--archived` lists them.

Refs: REQ-QRY-006, REQ-QRY-021

#### Scenario: SCN-QRY-028-1 Tag and named path
- **WHEN** `src/a.ts` carries a tag of REQ-AB-001 and an active task that cites REQ-AB-002 names `src/a.ts`
- **THEN** REQ-AB-001 has the reason `implements` and REQ-AB-002 has the reason `task names src/a.ts in` that task. The tasks hold that task and every other active task that cites either

#### Scenario: SCN-QRY-028-2 Archived tasks
- **WHEN** an archived task cites a requirement of the file
- **THEN** the output lists no archived task and counts it, and `--archived` lists it

#### Scenario: SCN-QRY-028-3 Scenario in a tag line
- **WHEN** a test line reads `Covers: REQ-AB-001, SCN-AB-001-1`
- **THEN** the requirements hold REQ-AB-001 once, and the output holds no scenario row

### Requirement: REQ-QRY-029 Impact output
Each task of `impact` SHALL carry `fresh`, `stale since <path>`, or `no evidence` (REQ-QRY-024). Each requirement SHALL carry `verified` or `unverified` (REQ-QRY-025). `--json` SHALL carry the same facts. A file with no edge prints `no links: <path>`, exit 0. A missing file, a directory, or a path outside the root prints the error of `related`, exit 2.

Refs: REQ-QRY-024, REQ-QRY-025, REQ-QRY-008

#### Scenario: SCN-QRY-029-1 Labels
- **WHEN** a listed task has evidence that is stale since `src/a.ts`
- **THEN** its line carries `stale since src/a.ts`

#### Scenario: SCN-QRY-029-2 No edge and bad path
- **WHEN** `impact` runs on a file with no edge, on a directory, and on a path outside the root
- **THEN** the first prints `no links:` with exit 0, the other two print an error with exit 2

#### Scenario: SCN-QRY-029-3 Json
- **WHEN** `impact src/a.ts --json` runs
- **THEN** stdout is one JSON document with `file`, `requirements`, `tasks`, `verify`, and `archived`, and the same facts as the text

### Requirement: REQ-QRY-030 Impact verify plan
The verify plan of `impact` SHALL hold each `Verify:` command of listed and archived tasks once for each cwd and command. A manual Verify adds none. The plan drops a command whose path token names no file under the root (REQ-TASK-004). Commands of active tasks come first, then the others, each group in code point order. The plan shows 10 commands, then `<n> more. Use --all.`.

Refs: REQ-QRY-028, REQ-TASK-004

#### Scenario: SCN-QRY-030-1 Order and dedupe
- **WHEN** an active and an archived task share one command, two tasks run one command in different cwd, and one task has a manual Verify
- **THEN** the shared command appears once in the active group, the two cwd give two entries, and the manual task adds none

#### Scenario: SCN-QRY-030-2 Cap and all
- **WHEN** the plan holds 12 commands
- **THEN** the default prints 10 and the line `2 more. Use --all.`, and `--all` prints 12 with no such line

#### Scenario: SCN-QRY-030-3 Missing file
- **WHEN** an archived task runs `bun test tests/gone.test.ts`, a file that no longer exists
- **THEN** the plan holds no such command and the `archived:` line counts it as dropped

### Requirement: REQ-QRY-033 Ranked query
`specctx query` SHALL rank the entries that hold every term with BM25 in plain TypeScript. It uses k1 1.2 and b 0.75. The weights 3 for `id`, 2 for `title`, and 1 for `text` boost the term count. The length is the weighted length of `id` and `title`. Inverse frequency counts the entries that pass `--kind`, `--change`, and `--all`. A repeated term counts once. Scores round to 9 places. Ties sort by `id`, `file`, and `line`.

Refs: REQ-QRY-001, ADR-003, ADR-007

#### Scenario: SCN-QRY-033-1 Repeats rank
- **WHEN** `specctx query alpha` runs and entry B holds `alpha` three times in its text and entry A holds it once, with an `id` of B that sorts after A
- **THEN** B is the first line, because the term count raises the score

#### Scenario: SCN-QRY-033-2 Boosts stay
- **WHEN** one entry holds the term in its `id` and another holds it only in its `text`
- **THEN** the entry with the `id` hit ranks first

#### Scenario: SCN-QRY-033-3 Same order every run
- **WHEN** two entries get the same rounded score and the query runs twice
- **THEN** both runs print the same lines, and the two entries sort by `id`

### Requirement: REQ-QRY-034 OR fallback
When no entry holds every term, `specctx query` SHALL return the entries that hold at least one term, ranked as in REQ-QRY-033. It SHALL print `note: no entry holds every term. These entries hold some of them.` on stderr and exit 0. Stdout keeps one line for each hit, and `--json` keeps its array. A query with no term has no fallback. `--exact` turns the fallback and BM25 off. It scores 3 per term in `id`, 2 in `title`, 1 in `text`, highest first, ties by `id`.

Refs: REQ-QRY-001, REQ-QRY-033

#### Scenario: SCN-QRY-034-1 OR fallback
- **WHEN** `specctx query alpha zzzz` runs and no entry holds `zzzz` but entries hold `alpha`
- **THEN** stdout lists the entries that hold `alpha`, stderr is the `note:` line, and the exit code is 0

#### Scenario: SCN-QRY-034-2 No note when AND finds entries
- **WHEN** `specctx query push main` runs and an entry holds both terms, with and without `--json`
- **THEN** stderr is empty, and `--json` prints an array of entries

#### Scenario: SCN-QRY-034-3 Exact keeps the old rule
- **WHEN** `specctx query alpha zzzz --exact` runs, and `specctx query push main --exact` runs on the parity fixture
- **THEN** the first prints no line and no note, and the second prints the order of the score 3, 2, 1 with ties by `id`

### Requirement: REQ-QRY-035 Free text in context
When the one input of `specctx context` fails with `no such file` and holds a space or neither `/` nor `.`, it SHALL exit 2. It SHALL print that error and then `to search by words, run: <run> query <words>` on stderr. An unknown ID gets no such line. With several inputs and none ID-shaped, the usage error carries it. The words are shell-quoted, so the line pastes as is.

Refs: REQ-QRY-015, REQ-QRY-005

#### Scenario: SCN-QRY-035-1 One quoted text
- **WHEN** `specctx context "how does login work"` runs and nothing resolves
- **THEN** it exits 2, stdout is empty, and stderr has `no such file: how does login work` and `to search by words, run: specctx query how does login work`

#### Scenario: SCN-QRY-035-2 Several words
- **WHEN** `specctx context how does login work` runs, and `specctx context` runs with two IDs
- **THEN** both exit 2 with the usage error, the first adds the `to search by words` line, and the second does not

#### Scenario: SCN-QRY-035-3 Other bad inputs
- **WHEN** `specctx context src/missing.ts` runs, and `specctx context REQ-NOPE-001` runs
- **THEN** both exit 2 and neither prints the `to search by words` line, because the second is an unknown ID

#### Scenario: SCN-QRY-035-4 Quoting
- **WHEN** `specctx context "don't use $HOME"` runs and nothing resolves
- **THEN** the pointer line holds `query 'don'\''t' use '$HOME'`, which a shell runs as written

### Requirement: REQ-QRY-036 Delta fallback
When a requested task cites no requirement that the index holds, `bundle` and `context` SHALL add the main requirements of every `.md` file under `specs/` in its change folder. A header whose ID the index holds gives that ID. Any other header gives the one main requirement of its capability with the same folded title. ADDED, MODIFIED, and both RENAMED names count. REMOVED does not. The reason is `delta of <key>`. An entry with another reason keeps it.

Refs: REQ-QRY-009, REQ-QRY-016, REQ-QRY-022

#### Scenario: SCN-QRY-036-1 Archived delta with no ID
- **WHEN** an adopted repo holds an archived task with no citation
- **AND** its archived delta has an ADDED header with no ID, equal to a main header of the same capability after folding
- **THEN** `context` on the task prints that main requirement with the reason `delta of <key>`

#### Scenario: SCN-QRY-036-2 Rules of the match
- **WHEN** a header equals two main headers of its capability, or one in another capability only
- **AND** another header sits under REMOVED, and a third is the TO name of a RENAMED entry
- **THEN** the first two give no card, the REMOVED header gives none, and the TO name resolves by its folded title

#### Scenario: SCN-QRY-036-3 Cited task
- **WHEN** a task cites a requirement that the index holds
- **THEN** its output has no `delta of` reason

#### Scenario: SCN-QRY-036-4 Another reason wins
- **WHEN** a delta header holds an ID that the walk already reached with `delta in change of <task>`
- **THEN** the card keeps that reason, and the ID prints once

#### Scenario: SCN-QRY-036-5 Same rule as the bench
- **WHEN** `context` runs on each archived task of `tests/fixtures/recall-external` after `adopt`, for the tasks that cite no indexed requirement
- **THEN** the requirements with a `delta of` or `delta in change of` reason equal the delta labels of `scripts/recall-labels.mjs`, less the IDs that the task text names

#### Scenario: SCN-QRY-036-6 Unknown header ID
- **WHEN** a delta header holds an ID that the index lacks, and its folded title equals one main header of the capability
- **THEN** the task prints that main requirement with the reason `delta of <key>`

#### Scenario: SCN-QRY-036-7 Rename in an active change
- **WHEN** an active change only renames a main requirement, and a task of it cites nothing
- **THEN** `context` on the task prints the main requirement by its old name, with the reason `delta of <key>`

### Requirement: REQ-QRY-041 Direct only context
For a task, `context --direct-only` SHALL print only the task and the indexed requirements that its line cites. It selects them before the budget of REQ-QRY-012. Each requirement prints once. The active change of the task comes first, then the main spec, then the canonical copy. A note SHALL name the cited IDs that the index lacks, else say that the task cites no requirement. With an input that is no task, or with `--depth`, it SHALL exit 2.

Refs: REQ-QRY-015, REQ-QRY-022

#### Scenario: SCN-QRY-041-1 Cited requirement only
- **WHEN** a change adds two requirements, a task cites the second, and `context` runs on it with `--direct-only --budget 800`
- **THEN** the output holds the task and the second requirement with its scenario
- **AND** it holds no card for the first requirement, a code line, a test line, a decision, or a named file

#### Scenario: SCN-QRY-041-2 Text and JSON
- **WHEN** `context` runs on that task with `--direct-only`, as text and with `--json`
- **THEN** `blocks` lists the IDs of the provenance lines of the text in the same order, and `complete` is true

#### Scenario: SCN-QRY-041-3 A smaller budget
- **WHEN** the budget holds the card of the cited requirement and not its body
- **THEN** the card ends with `| body omitted`, `complete` is false, and no list names an uncited requirement
- **AND** at a budget that holds no card, the `truncated:` line names the cited requirement alone

#### Scenario: SCN-QRY-041-4 A task with no citation
- **WHEN** a task cites no requirement, its change holds deltas, and `context` runs on it with `--direct-only`
- **THEN** the output holds the task block and no other block
- **AND** the line is `note: <task> cites no requirement that the index holds. With --direct-only, only the task prints. Add a [REQ-...] citation.`

#### Scenario: SCN-QRY-041-5 One version
- **WHEN** a task of an active change cites a requirement that the change modifies
- **THEN** the output holds the block of the change and no block from the main spec
- **AND** an archived task with the same citation gets the block from the main spec
- **AND** with the same task number in an active and an archived change, the active task and its change count

#### Scenario: SCN-QRY-041-6 Refused runs
- **WHEN** `context` runs with `--direct-only` on a requirement, a file, and a change, and then on a task with `--depth 0`
- **THEN** each run exits 2, names `--direct-only` on stderr, and prints no block

#### Scenario: SCN-QRY-041-7 A cited ID that the index lacks
- **WHEN** a task cites requirement IDs that the index lacks, with or with no indexed one, and `context` runs with `--direct-only`
- **THEN** one line after the task block names each missing ID: `note: <task> cites <IDs>, which the index does not hold. Run <cli> check --strict.`
- **AND** the output has no other `note:` line, `omitted` is empty, and `complete` is true when the selected blocks fit

### Requirement: REQ-QRY-042 Retrieval without IDs
`query`, `related`, `bundle`, `context`, and `task start` SHALL read the names of REQ-IDX-029 as they read requirement IDs. A name SHALL work as an input. The card of a name SHALL have no evidence state, because no task can cite a name. `check`, `stats`, `status`, `next`, `impact`, and the gate SHALL NOT read names.

Refs: REQ-IDX-029, REQ-QRY-010, REQ-QRY-025

#### Scenario: SCN-QRY-042-1 Project that never ran adopt
- **WHEN** `context add-mfa/1.1` runs on the no-ID fixture
- **THEN** the output holds each requirement of the delta by its name, with its scenarios, and no file of the project changes

#### Scenario: SCN-QRY-042-2 Name as an input
- **WHEN** `query timeout` runs on that fixture, and then `bundle` and `related` run on the name that it prints
- **THEN** `bundle` prints the block of the requirement, and `related` prints its capability
- **AND** a name that the index lacks exits 2

#### Scenario: SCN-QRY-042-3 Nested capability
- **WHEN** the delta of a change sits in `specs/core/auth/spec.md`
- **THEN** `context` on a task of the change holds its requirements, and `related cap/core/auth` lists the main requirements of that folder

#### Scenario: SCN-QRY-042-4 Archived task
- **WHEN** an archived delta header equals one main header of its capability, and neither has an ID
- **THEN** `context` on a task of that change prints the main requirement with the reason `delta of <key>`
- **AND** the same holds for files with CRLF line ends, and for a custom `[scan] specs` folder

#### Scenario: SCN-QRY-042-5 Commands that need an ID
- **WHEN** `check`, `stats`, `status`, and `next` run on a project with no ID
- **THEN** `check` reports `missing-id` for each header, and no output holds a name

### Requirement: REQ-QRY-043 Word order for an uncited task
This rule holds for a requested task that cites no requirement of the index. `bundle`, `context`, and `task start` SHALL print the requirements of its change by the words that they share with the task line. The text from `Verify:` on does not count. A word in a title counts three times, and a rare word counts more. Equal scores keep the ID order. The main version of such a requirement goes to class 3 of REQ-QRY-012.

Refs: REQ-QRY-012, REQ-QRY-022, REQ-QRY-036

#### Scenario: SCN-QRY-043-1 Needed requirement first
- **WHEN** a change holds six requirements, the task shares words only with the last one by ID, and the budget holds one body
- **THEN** that requirement prints first with its text, and each other one keeps its card

#### Scenario: SCN-QRY-043-2 No shared word
- **WHEN** the task shares no word with a requirement of its change
- **THEN** the requirements print in the order of their IDs

#### Scenario: SCN-QRY-043-3 Cited task
- **WHEN** the task cites the first requirement and shares words with the last one
- **THEN** the requirements print in the order of their IDs

#### Scenario: SCN-QRY-043-4 Text with no spaces
- **WHEN** the task and the requirements are in Chinese or Japanese
- **THEN** the requirement that shares pairs of letters with the task prints first

#### Scenario: SCN-QRY-043-5 Pending text before main text
- **WHEN** the change modifies two requirements, and the budget holds two texts
- **THEN** both pending texts print with their bodies, and `omitted` lists both main versions

#### Scenario: SCN-QRY-043-6 This repository without its IDs
- **WHEN** a temp copy of this repository loses each ID and each citation, and `bundle` runs on a sample of its archived tasks
- **THEN** at least 95 percent of the requirements that the tasks cited have a card, and at least 70 percent have their text
- **AND** the first requirement is a cited one in at least 70 percent of the tasks

### Requirement: REQ-QRY-044 Own change first
This rule holds for a requested change that is active, and for a requested task or decision of one. `bundle`, `context`, `task start`, and `related` SHALL take each requirement and scenario that this change holds from it. The version of another active change SHALL NOT print for them. With several requested IDs, the first change that holds the requirement wins.

Refs: REQ-IDX-003, REQ-QRY-010

#### Scenario: SCN-QRY-044-1 Two changes on one requirement
- **WHEN** the changes `001-a` and `002-b` both modify REQ-TH-001, and `context 002/1.1` runs
- **THEN** the block of REQ-TH-001 holds the text and the path of `002-b`, the main version follows, and no text of `001-a` prints

#### Scenario: SCN-QRY-044-2 Related
- **WHEN** `related 001/1.1` and `related 002/1.1` run on that project
- **THEN** each output names the file of its own change for REQ-TH-001

#### Scenario: SCN-QRY-044-3 Change, decision, and two tasks
- **WHEN** `context 002`, `context 002/D1`, and `bundle 002/1.1 001/1.1` run on that project
- **THEN** each output takes REQ-TH-001 from `002-b`

#### Scenario: SCN-QRY-044-4 Removed requirement
- **WHEN** `002-b` removes REQ-TH-001 instead, and `context 002/1.1` runs
- **THEN** the output holds the main text of REQ-TH-001 and no text of `001-a`
