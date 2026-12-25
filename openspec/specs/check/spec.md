# check Specification

## Purpose
`check` is the integrity gate. It runs in the pre-commit hook and in CI.

## Requirements

### Requirement: REQ-CHK-001 Base rules
`specctx check` SHALL report: `missing-id`, `scenario-id-mismatch`, `bad-ref`, `task-without-req`, `task-without-verify`, `duplicate-id`, `reused-id`, `dangling-ref`, `req-without-scn`, `code-tag-no-canonical`, `unknown-cap`, `retitle-needs-renamed` (a new title with no RENAMED pair). `missing-id`, `req-without-scn`, `task-without-req`, and `task-without-verify` skip archived entries. A finding prints `file:line  rule  id`. Exit 1 on a finding, else `0 findings`.

Refs: ADR-002

#### Scenario: SCN-CHK-001-1 Dangling ref
- **WHEN** a spec says `Refs: REQ-NOPE-001`
- **THEN** `check` exits 1 and prints the file, line, and `dangling-ref REQ-NOPE-001`

#### Scenario: SCN-CHK-001-2 Modified is not duplicate
- **WHEN** an active change holds a MODIFIED block for an ID that also exists in `openspec/specs/`
- **THEN** `check` reports no `duplicate-id` for it

#### Scenario: SCN-CHK-001-3 Unknown capability code
- **WHEN** a spec defines `REQ-ZZZ-001` and `ZZZ` is not in config
- **THEN** `check` reports `unknown-cap REQ-ZZZ-001`

#### Scenario: SCN-CHK-001-4 Replacement ID in a retire reason
- **WHEN** a retired row reads `| REQ-CTX-008 | 2026-10-24 | moved to spec-ctx REQ-CLI-001 |`
- **THEN** `check` reports no `reused-id` for `REQ-CLI-001`

#### Scenario: SCN-CHK-001-5 Archived REMOVED block
- **WHEN** an archived change holds a `## REMOVED` block whose requirement has no scenario
- **THEN** `check` reports no `req-without-scn` for it

#### Scenario: SCN-CHK-001-6 Archived header without an ID
- **WHEN** an archived change holds `### Requirement: Old header` and `#### Scenario: Old case` with no ID
- **THEN** `check` reports no `missing-id` for either line and `adopt --dry-run` does not list them

#### Scenario: SCN-CHK-001-7 Retitle needs a RENAMED pair
- **WHEN** the no-ID fixture after `adopt` changes the MODIFIED header `REQ-UA-001 Session timeout` to `REQ-UA-001 Idle timeout`
- **THEN** `check` prints `openspec/changes/add-mfa/specs/user-auth/spec.md:<line>  retitle-needs-renamed  REQ-UA-001  "Session timeout" -> "Idle timeout"` and the hint with the RENAMED block, and after a RENAMED pair whose TO line reads `### Requirement: REQ-UA-001 Idle timeout` it prints `0 findings`

#### Scenario: SCN-CHK-001-8 Archived task without REQ or Verify
- **WHEN** an archived `tasks.md` holds `- [x] 1.1 Old work` and an active `tasks.md` holds the same line
- **THEN** `check` and `index.json` report `task-without-req` and `task-without-verify` for the active task and for nothing in the archive

### Requirement: REQ-CHK-002 Strict rules
`specctx check --strict` SHALL add three rules. `unknown-task-req`: a task cites an ID that does not exist. `uncovered`: a canonical active REQ with no `Covers:` test. An ID named by a `## REMOVED` block of an active change SHALL be exempt from `uncovered` and `scenario-untested` until archive. A finding in `.ctx/baseline.json` SHALL be dropped in strict and non-strict mode and counted in a final line `baselined: <n>`.

#### Scenario: SCN-CHK-002-3 Pending removal is exempt
- **WHEN** an active change has `REQ-OLD-001` under `## REMOVED Requirements` and no test covers it
- **THEN** `check --strict` reports no `uncovered` and no `scenario-untested` for `REQ-OLD-001` or its scenarios

#### Scenario: SCN-CHK-002-1 Uncovered
- **WHEN** REQ-XX-003 is in main specs and no test has `Covers: REQ-XX-003`
- **THEN** `check --strict` exits 1 and prints `uncovered REQ-XX-003`

#### Scenario: SCN-CHK-002-2 Parity
- **WHEN** both engines run `check --strict` on the parity fixture with planted findings
- **THEN** the finding lists are identical

#### Scenario: SCN-CHK-002-4 Baselined findings are counted
- **WHEN** the baseline holds three entries that still fire
- **THEN** `check --strict` prints `baselined: 3` and exits 0 for a tree that is otherwise clean

### Requirement: REQ-CHK-003 Evidence rules
`check --strict` SHALL report three evidence rules. `done-without-evidence`: a `[x]` task in an active change with no evidence file. `stale-evidence`: an evidence file whose `files` digests differ from the tree. It is a warning. `evidence-without-done`: an evidence file whose task is `[ ]`. Archived changes SHALL be exempt from `stale-evidence`. Evidence with `kind: manual` in an active change SHALL print a warning `manual-evidence <task>` that is no finding.

Refs: ADR-004, ADR-015, REQ-TASK-004

#### Scenario: SCN-CHK-003-1 Evidence present
- **WHEN** `.ctx/evidence/001/1.1.json` exists and task 001/1.1 is `[x]` with matching digests
- **THEN** `check --strict` prints `0 findings` for a tree that is otherwise clean

#### Scenario: SCN-CHK-003-2 Hand ticked
- **WHEN** a task is `[x]` and no evidence file exists
- **THEN** `check --strict` reports `done-without-evidence 002/2.1`

#### Scenario: SCN-CHK-003-3 Code changed after done
- **WHEN** `src/a.ts` changes after evidence recorded its digest
- **THEN** `check --strict` prints `warning: stale-evidence 002/2.1 src/a.ts` and exits 0 for a tree that is otherwise clean

#### Scenario: SCN-CHK-003-4 Manual evidence warns
- **WHEN** task 003/4.1 has evidence with `kind: manual` and the change is active
- **THEN** `check --strict` prints `warning: manual-evidence 003/4.1` and still exits 0 for a tree that is otherwise clean

#### Scenario: SCN-CHK-003-5 Recorded deletion
- **WHEN** evidence of 002/2.1 maps `src/old.ts` to `null` and the file is absent, then the file is created again
- **THEN** `check --strict` prints no `stale-evidence` warning for the absent file, and prints `warning: stale-evidence 002/2.1 src/old.ts` after it exists again

### Requirement: REQ-CHK-004 Duplicate change key and summary
`check` SHALL report `duplicate-change-key` as a hard finding when two change folders, active or archived, resolve to one key. Human output SHALL end with one summary line `<n> findings in <m> files (<h> hard, <a> advisory)` and one line per rule present: `<rule>  <count>  <hint>`. Only `deferred:` lines (REQ-CHK-010) and the `baselined:` line SHALL follow. Hints SHALL live in one table beside the rule definitions. `--json` SHALL not change, except for REQ-CHK-010.

Refs: REQ-IDX-005, REQ-CHK-010

#### Scenario: SCN-CHK-004-1 Duplicate key
- **WHEN** both `001-a` and `001-b` exist under `openspec/changes/`
- **THEN** `check` prints `duplicate-change-key 001` as hard and exits 1

#### Scenario: SCN-CHK-004-2 Summary line
- **WHEN** `check --strict` finds 3 `uncovered` and 1 `req-without-scn` in two files
- **THEN** the output ends with `4 findings in 2 files (4 hard, 0 advisory)` and a line for each of the two rules with its hint

#### Scenario: SCN-CHK-004-3 Clean
- **WHEN** `check` finds nothing
- **THEN** it prints `0 findings` and exits 0

### Requirement: REQ-CHK-005 Weak Verify command
`check` SHALL report `weak-verify` for a task line of an active change whose Verify command, as `task done` runs it and trimmed, is only `true`, `:`, `exit 0`, or one `echo` with no `;`, `&`, or `|`. Plain `check` SHALL print it as an advisory warning and keep exit 0. `check --strict` SHALL print it as a hard finding and exit 1. `baseline write` SHALL record it.

Refs: REQ-CHK-001, REQ-CHK-002, REQ-VER-001, REQ-ADOPT-005

#### Scenario: SCN-CHK-005-1 Each weak form fires
- **WHEN** an active change has four task lines with Verify: `true`, Verify: `:`, Verify: `  exit 0 `, and Verify: `echo done`
- **THEN** `check --strict` prints `weak-verify` once for each of the four task IDs at its `tasks.md` line and exits 1

#### Scenario: SCN-CHK-005-2 Advisory in plain check
- **WHEN** an active change has one task line with Verify: `true` and the tree is otherwise clean
- **THEN** `check` prints `warning: weak-verify <task> <file>:<line>`, the summary counts `0 hard, 1 advisory`, and the exit code is 0

#### Scenario: SCN-CHK-005-3 A real command does not fire
- **WHEN** task lines have Verify: `bun test tests/a.test.ts`, Verify: `echo ok && bun test`, Verify: `echo ok | grep ok`, Verify: `truex`, and Verify: `exit 1`
- **THEN** `check --strict` prints no `weak-verify` finding

#### Scenario: SCN-CHK-005-4 Joined spans and cwd prefix
- **WHEN** one task line has Verify: `cwd=pkg true` and another has Verify: `true` `bun test`
- **THEN** `check --strict` reports `weak-verify` for the first task and not for the second

#### Scenario: SCN-CHK-005-5 Hint and archive
- **WHEN** an archived change has a task line with Verify: `true` and an active change has one
- **THEN** `check --strict` reports only the active task and prints the hint `Name a test file or a command whose exit code proves the task.`

#### Scenario: SCN-CHK-005-6 Baseline holds legacy debt only
- **WHEN** an active change has a task line with Verify: `true`, `baseline write` runs, and then the agent adds a second task line with Verify: `echo ok`
- **THEN** `.ctx/baseline.json` holds `weak-verify` for the first task, and `check --strict` reports `weak-verify` only for the second task and prints `baselined: 1`

### Requirement: REQ-CHK-006 Hint per finding
A finding MAY carry its own hint. The rule line of the summary SHALL print the distinct hints of its findings, or the hint of the table when no finding carries one. `retitle-needs-renamed` SHALL print the RENAMED block with the main header as `FROM` and the delta header as `TO`, each copied as the file writes it. The `stale-evidence` hint SHALL name `task reverify <change>`. `--json` output SHALL not change.

Refs: REQ-CHK-001, REQ-CHK-003, REQ-CHK-004, REQ-ADOPT-010, ADR-015

#### Scenario: SCN-CHK-006-1 Retitle hint in the form of the headers
- **WHEN** main holds `### Requirement: REQ-UA-001 Session timeout` and the MODIFIED block of a delta holds `### Requirement: [REQ-UA-001] Idle timeout` with no RENAMED block
- **THEN** the rule line of `check` ends with a block whose lines are `## RENAMED Requirements`, ``- FROM: `### Requirement: REQ-UA-001 Session timeout` ``, and ``- TO: `### Requirement: [REQ-UA-001] Idle timeout` ``

#### Scenario: SCN-CHK-006-2 Stale evidence hint
- **WHEN** `check --strict` finds `stale-evidence`
- **THEN** the rule line reads `Run specctx task reverify <change> after the last open task. It runs each Verify group once.`

#### Scenario: SCN-CHK-006-3 Other rules and JSON stay
- **WHEN** `check --strict` finds `uncovered`, and `check --json` finds `retitle-needs-renamed`
- **THEN** the rule line of `uncovered` carries the hint of the table, and no finding object of `--json` holds a `hint` key

### Requirement: REQ-CHK-007 Dangling-ref hint names the string literal cause
The hint of `dangling-ref` SHALL name the likely cause, which is a tag inside a string literal or fixture text, and the fix. The fix is to build the text at run time or to move the file under a path in `[scan] ignore`. The scan SHALL keep reading such a tag as a link.

Refs: REQ-CHK-006, REQ-IDX-001

#### Scenario: SCN-CHK-007-1 Hint names cause and fix
- **WHEN** `check` finds `dangling-ref` for a code tag that sits inside a quoted string of a test file
- **THEN** the rule line of `dangling-ref` names `string literal` and `fixture text`, and it names `run time` and `[scan] ignore`

#### Scenario: SCN-CHK-007-2 The scan does not skip strings
- **WHEN** a file under `src/` holds a quoted string with a tag of an ID that no entry has
- **THEN** `check` reports `dangling-ref` for that line

### Requirement: REQ-CHK-008 Delta scenarios need a test before archive
`check --strict` SHALL report `scenario-untested` for a scenario in an ADDED or MODIFIED block of an active change. This holds only when the change has a task and no task is open. The rule SHALL use the test that main-spec scenarios use. The hint SHALL name the `// Covers: <SCN>` tag.

Refs: REQ-CHK-002, REQ-CHK-006

#### Scenario: SCN-CHK-008-1 Open task
- **WHEN** an active change holds a delta scenario with no test and one task is open
- **THEN** `check --strict` reports no `scenario-untested` for it

#### Scenario: SCN-CHK-008-2 All tasks done
- **WHEN** no task of the change is open and the change has a task and a delta scenario has no test
- **THEN** `check --strict` reports `scenario-untested` for it and the hint names the `// Covers: <SCN>` tag

#### Scenario: SCN-CHK-008-3 Tested scenario
- **WHEN** no task of the change is open and the change has a task and a test names the delta scenario
- **THEN** `check --strict` reports no `scenario-untested` for it

### Requirement: REQ-CHK-009 Delta requirements need a test before archive
`check --strict` SHALL report `uncovered` for a requirement in an ADDED or MODIFIED block of an active change. This holds only when the change has a task, no task is open, and no `Covers:` tag names it. A requirement that a pending REMOVED block names SHALL get no finding.

Refs: REQ-CHK-002, REQ-CHK-008

#### Scenario: SCN-CHK-009-1 Open task
- **WHEN** an active change holds a delta requirement with no `Covers:` tag and one task is open
- **THEN** `check --strict` reports no `uncovered` for it

#### Scenario: SCN-CHK-009-2 All tasks done
- **WHEN** no task of the change is open, the change has a task, and no `Covers:` tag names a delta requirement
- **THEN** `check --strict` reports `uncovered` for it

#### Scenario: SCN-CHK-009-3 Covered requirement
- **WHEN** no task of the change is open, the change has a task, and a `Covers:` tag names the delta requirement
- **THEN** `check --strict` reports no `uncovered` for it

#### Scenario: SCN-CHK-009-4 Modified requirement
- **WHEN** no task of the change is open and no `Covers:` tag names a requirement in a MODIFIED block
- **THEN** `check --strict` reports `uncovered` for it

#### Scenario: SCN-CHK-009-5 Pending REMOVED
- **WHEN** no task of the change is open and a REMOVED block of an active change names a requirement with no tag
- **THEN** `check --strict` reports no `uncovered` for it

### Requirement: REQ-CHK-010 Deferred coverage notice
`check --strict` SHALL print a `deferred:` line for each active change that has no task or an open task, and a delta requirement or scenario without a test. It SHALL not print the line for a change with no such item. `--strict --json` SHALL always hold a `deferred` array. The line SHALL write `item` and `task` in the singular for a count of 1. A line SHALL not change the exit code. `gate` SHALL not print it.

Refs: REQ-CHK-008, REQ-CHK-009, REQ-CHK-004

#### Scenario: SCN-CHK-010-1 Open task
- **WHEN** an active change has one open task and a delta requirement with no `Covers:` tag
- **THEN** `check --strict` prints `deferred: <change>  <n> untested delta items, <k> open tasks` with the counts of that change, and `item` or `task` in the singular for a count of 1
- **AND** the exit code is the same as without the line

#### Scenario: SCN-CHK-010-2 All tasks done
- **WHEN** an active change has a task and no open task
- **THEN** `check --strict` prints no `deferred:` line for it

#### Scenario: SCN-CHK-010-3 Nothing deferred
- **WHEN** an active change has an open task and every delta requirement and scenario has a test
- **THEN** `check --strict` prints no `deferred:` line for it

#### Scenario: SCN-CHK-010-4 JSON
- **WHEN** `check --strict --json` runs and one change defers items
- **THEN** the output holds `deferred` with one object `{change, untested, open}` for it
- **AND** with nothing deferred, `check --strict --json` holds `deferred: []`
- **AND** `check --json` without `--strict` has no `deferred` key

#### Scenario: SCN-CHK-010-5 Line order
- **WHEN** `check --strict` prints `deferred:` and `baselined:` lines
- **THEN** the `deferred:` lines come first and the `baselined:` line stays last

#### Scenario: SCN-CHK-010-7 No task
- **WHEN** an active change holds a delta requirement with no `Covers:` tag and has no task
- **THEN** `check --strict` prints `deferred: <change>  1 untested delta item, 0 open tasks`

#### Scenario: SCN-CHK-010-6 Gate
- **WHEN** `gate --strict` fails at its check step and a change defers items
- **THEN** the gate output holds no `deferred:` line and the gate exit code is the same as without the deferral

#### Scenario: SCN-CHK-010-8 Singular
- **WHEN** an active change has one open task and one untested delta item
- **THEN** `check --strict` prints `deferred: <change>  1 untested delta item, 1 open task`

### Requirement: REQ-CHK-011 Purpose rules
`check --strict` SHALL report `delta-without-purpose <cap>` for a delta of an active change when the capability has no main spec and the delta has no `## Purpose` text. `check` SHALL warn `placeholder-purpose <cap>` for a main spec Purpose that reads as `TBD`, `TODO`, or the archive placeholder. `check --strict` SHALL report it as hard. Archived deltas are exempt.

Refs: REQ-CHK-001, REQ-CHK-006

#### Scenario: SCN-CHK-011-1 New capability without Purpose
- **WHEN** an active change has a delta for `newcap`, no main spec for `newcap` exists, and the delta has no `## Purpose`
- **THEN** `check --strict` exits 1 and prints `delta-without-purpose  newcap`, and plain `check` prints no such finding

#### Scenario: SCN-CHK-011-2 Purpose present or capability known
- **WHEN** the delta has a `## Purpose` with one sentence, or the capability already has a main spec
- **THEN** `check --strict` prints no `delta-without-purpose` finding

#### Scenario: SCN-CHK-011-3 Placeholder in a main spec
- **WHEN** `openspec/specs/newcap/spec.md` has a `## Purpose` whose text is `TBD - created by archiving change demo. Update Purpose after archive.`
- **THEN** `check` prints `warning: placeholder-purpose newcap` and exits 0, and `check --strict` prints `placeholder-purpose  newcap` as a finding and exits 1

#### Scenario: SCN-CHK-011-4 Archived delta
- **WHEN** a delta without `## Purpose` sits under `openspec/changes/archive/`
- **THEN** `check --strict` prints no `delta-without-purpose` finding

### Requirement: REQ-CHK-012 Spec length rule
`check --strict` SHALL report a `spec-length` finding for each requirement in the deltas of active changes whose text after the header is longer than 500 characters. The finding SHALL name the file and the line of the header. The finding SHALL carry the ID and the detail `<n> chars (limit 500)`.

Refs: REQ-CHK-002, REQ-CLI-005

#### Scenario: SCN-CHK-012-1 Long requirement
- **WHEN** an active delta has a requirement of 510 characters at line 3 of its spec file
- **THEN** `check --strict` prints a `spec-length` finding at that file and line 3 with the ID and `510 chars (limit 500)`, and exits 1

#### Scenario: SCN-CHK-012-2 Plain check
- **WHEN** the same tree runs `check` without `--strict`
- **THEN** it prints no `spec-length` finding

### Requirement: REQ-CHK-013 Verify misses the cited requirement
`check` SHALL report `verify-misses-req` for a ticked task of an active change with a cited REQ and a Verify that is not weak. It SHALL fire when the Verify names indexed test files and none has a `Covers:` line for a cited REQ. A token with `/` or `.` names a test file by its path, a folder above it, or a glob. `check --strict` SHALL count it as hard. Plain `check` SHALL print it as a warning. `baseline write` SHALL record it.

Refs: REQ-CHK-005, REQ-CHK-002, REQ-ADOPT-005

#### Scenario: SCN-CHK-013-1 A test of another requirement
- **WHEN** a ticked task cites REQ-AAA-001 with Verify: `bun test tests/b.test.ts`, and `tests/b.test.ts` has only `// Covers: REQ-BBB-001`
- **THEN** `check --strict` prints `verify-misses-req` for the task at its `tasks.md` line with the detail `REQ-AAA-001`, and exits 1

#### Scenario: SCN-CHK-013-2 A folder, a glob, or a cwd reaches the covering test
- **WHEN** four ticked tasks cite REQ-AAA-001 with Verify: `bun test tests/`, Verify: `bun test tests/*.test.ts`, Verify: `cwd=tests bun test a.test.ts`, and Verify: `cwd=tests bun test .`, and `tests/a.test.ts` has `// Covers: REQ-AAA-001`
- **THEN** `check --strict` prints no `verify-misses-req` finding

#### Scenario: SCN-CHK-013-3 Open tasks and plain check
- **WHEN** the task of SCN-CHK-013-1 is open, and then it is ticked and `check` runs without `--strict`
- **THEN** the open task gives no finding, and plain `check` prints `warning: verify-misses-req <task> <file>:<line>` and exits 0

#### Scenario: SCN-CHK-013-4 Baseline and hint
- **WHEN** `baseline write` runs on the tree of SCN-CHK-013-1, and then a second ticked task gets the same finding
- **THEN** `check --strict` reports only the second task, prints `baselined: 1`, and prints the hint `Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers.`

#### Scenario: SCN-CHK-013-5 No test file named
- **WHEN** `test/x.test.ts` covers only REQ-BBB-001, and ticked tasks cite REQ-AAA-001 with Verify: `npm test`, `node dist/cli.js lint tells README.md`, and `true`. Or the repo has no `Covers:` line
- **THEN** `check --strict` prints no `verify-misses-req` finding

### Requirement: REQ-CHK-014 Validate goldens
The validate rules SHALL match the pinned OpenSpec 2.2.0. For each fixture repo under `tests/fixtures/validate/`, the native validator SHALL give the `valid` flag and the ERROR and WARNING list of the recorded `validate --all --strict --json`. The list compares path, then level, then message, in that order. Tests SHALL read only the saved goldens and SHALL NOT start OpenSpec.

Refs: REQ-CHK-001, REQ-CLI-005

#### Scenario: SCN-CHK-014-1 Every fixture matches its golden
- **WHEN** the validator runs on each fixture repo with `--strict`
- **THEN** each item has the `valid` flag and the ERROR and WARNING list of its golden

#### Scenario: SCN-CHK-014-2 Goldens cover each rule
- **WHEN** a test reads the goldens of all fixtures
- **THEN** each rule of REQ-CHK-015, REQ-CHK-016, and REQ-CHK-017 has one failing fixture and one passing fixture

#### Scenario: SCN-CHK-014-3 No network
- **WHEN** the golden tests run with no network and no OpenSpec CLI on PATH
- **THEN** they pass and start no process of OpenSpec

### Requirement: REQ-CHK-015 Main spec rules
The validator SHALL check each main spec like OpenSpec 2.2.0. It SHALL need `## Purpose`, `## Requirements`, and one requirement. It SHALL warn on a Purpose under 50 characters or a placeholder. It SHALL warn on a requirement body over 500 characters, with no SHALL or MUST, or with no scenario. It SHALL fail a requirement with no body text.

Refs: REQ-CHK-014, REQ-CHK-011

#### Scenario: SCN-CHK-015-1 Purpose and sections
- **WHEN** a main spec has no `## Purpose`, a 10 character Purpose, or a Purpose that starts with `TBD`
- **THEN** the first fails, and the other two give a WARNING that fails `--strict`

#### Scenario: SCN-CHK-015-2 Requirement body and scenario
- **WHEN** a requirement has no SHALL or MUST, no scenario, or a body of 501 characters
- **THEN** the validator gives a WARNING for each, and an ERROR when the body is empty

#### Scenario: SCN-CHK-015-3 A clean spec
- **WHEN** a main spec has a Purpose of 50 characters, and a requirement with SHALL and one scenario with WHEN and THEN
- **THEN** the item is valid with no issue

### Requirement: REQ-CHK-016 Delta rules
The validator SHALL check each delta spec of an active change like OpenSpec 2.2.0. It SHALL report a duplicate name in one section, a name in two sections, and an unpaired RENAMED FROM or TO. It SHALL report an ADDED or MODIFIED block with no scenario. It SHALL report a MODIFIED block that drops a scenario of its main spec. It SHALL warn on prose that no requirement carries. It SHALL warn on SHALL or MUST, length, and scenario steps.

Refs: REQ-CHK-014, REQ-CHK-012

#### Scenario: SCN-CHK-016-1 Duplicates and conflicts
- **WHEN** a delta lists one name twice in ADDED, or one name in MODIFIED and REMOVED
- **THEN** the validator gives an ERROR that names the section pair and the requirement

#### Scenario: SCN-CHK-016-2 RENAMED pairs
- **WHEN** a RENAMED section has a FROM line with no TO line
- **THEN** the validator gives an ERROR that names the missing side and the line

#### Scenario: SCN-CHK-016-3 Scenario loss in MODIFIED
- **WHEN** a MODIFIED block omits a scenario that its main spec has
- **THEN** the validator gives an ERROR that lists the omitted scenario

#### Scenario: SCN-CHK-016-4 A valid delta
- **WHEN** a delta has one ADDED, one MODIFIED, one REMOVED, and one RENAMED entry with no fault
- **THEN** the item is valid

#### Scenario: SCN-CHK-016-5 Prose outside a requirement
- **WHEN** a delta section has prose before its first requirement, or a `## Notes` section holds text
- **THEN** the validator gives a WARNING that names the line, and `--strict` fails

#### Scenario: SCN-CHK-016-6 Scenario matches by its full title
- **WHEN** a MODIFIED block gives a scenario a new title, or omits a scenario that `decisions/retired-ids.md` names
- **THEN** the validator gives the ERROR of this requirement for the old title, and `archive` refuses the block with the same names

### Requirement: REQ-CHK-017 Change rules
The validator SHALL fail a change with no delta, unless `.openspec.yaml` sets `skip_specs: true` and `specs/` holds no file. It SHALL warn on duplicate task numbers and on a task file with no checkbox.

Refs: REQ-CHK-014, REQ-CHK-016

#### Scenario: SCN-CHK-017-1 No delta and skip_specs
- **WHEN** a change has no delta file, and then it sets `skip_specs: true` with an empty `specs/`
- **THEN** the first fails with `Change must have at least one delta`, and the second is valid

#### Scenario: SCN-CHK-017-3 Task files
- **WHEN** a `tasks.md` under `## 1.` has two tasks `1.1`, or has bullets and no checkbox
- **THEN** the validator gives a WARNING for each

### Requirement: REQ-CHK-018 invalid-spec rule
`check --strict` SHALL report `invalid-spec` for each ERROR or WARNING of the validator, at its file and line, with its message. REQ-CHK-029 has the one exception. Plain `check` SHALL run no validator rule. `baseline write` SHALL record `invalid-spec`. A WARNING that REQ-CHK-011 or REQ-CHK-012 owns SHALL print once, under that rule. An empty Purpose stays an ERROR here. A baselined finding keys on the file and the detail. Issues sort by path, level, then message.

Refs: REQ-CHK-014, REQ-CHK-002

#### Scenario: SCN-CHK-018-1 Strict only
- **WHEN** a main spec has a requirement with no scenario, and `check` and `check --strict` run
- **THEN** plain `check` prints no `invalid-spec` finding, and `check --strict` prints one at its file and exits 1

#### Scenario: SCN-CHK-018-2 One fault, one rule
- **WHEN** a delta requirement is over 500 characters, and a main spec has a placeholder Purpose
- **THEN** `check --strict` prints `spec-length` and `placeholder-purpose` for them and no `invalid-spec` for the same faults

#### Scenario: SCN-CHK-018-3 Baseline
- **WHEN** `baseline write` runs on a tree with an `invalid-spec` finding, and a second fault is added
- **THEN** `check --strict` reports only the second, and prints `baselined: 1`

#### Scenario: SCN-CHK-018-4 Order
- **WHEN** one spec has a WARNING and an ERROR, and another path sorts before it
- **THEN** the findings list the earlier path first, then ERROR before WARNING, then by message

### Requirement: REQ-CHK-019 Proposal rules
The validator SHALL read `proposal.md` of one change with the rules of OpenSpec 2.2.0. It SHALL report a missing `## Why`, a `## Why` under 50 or over 1000 characters, and a missing or empty `## What Changes`, with the OpenSpec messages. `archive` SHALL print each as a warning and not refuse, as OpenSpec does. `check` SHALL not run this rule.

Refs: REQ-CHK-017, REQ-CLI-013

#### Scenario: SCN-CHK-019-1 Proposal faults
- **WHEN** a proposal has a 10 character `## Why`, or a 1001 character one, or an empty `## What Changes`, or no `## Why`
- **THEN** the validator reports the message that OpenSpec 2.2.0 `archive` prints as a proposal warning for each. A proposal with a 50 character `## Why` and a `## What Changes` list reports none

#### Scenario: SCN-CHK-019-2 Archive warns
- **WHEN** `archive` runs on a change with a 10 character `## Why`
- **THEN** it prints the issue as a warning on stderr, archives the change, and exits 0

### Requirement: REQ-CHK-026 Evidence integrity
`check --strict` SHALL report two hard rules for active `[x]` tasks. `evidence-invalid`: evidence not a JSON object with the task ID, `kind` `command` or `manual`, and a `files` object of sha256 or `null` values. With `kind: command` it also needs a `verify.command`, `verify.exit` 0, an ISO `at`, and an ISO `verified_at` if set. `verify-drift`: a `kind: command` task whose Verify command or cwd differs from its evidence, as REQ-VER-006 compares them.

Refs: ADR-015, REQ-TASK-004, REQ-VER-006

#### Scenario: SCN-CHK-026-1 Failed exit
- **WHEN** the evidence of 002/2.1 has `kind: command` and `verify.exit: 1`
- **THEN** `check --strict` reports `evidence-invalid 002/2.1` and exits 1

#### Scenario: SCN-CHK-026-2 Empty or damaged file
- **WHEN** the evidence of 002/2.1 is `{}`, or is not JSON
- **THEN** `check --strict` reports `evidence-invalid 002/2.1` and no `stale-evidence` for it

#### Scenario: SCN-CHK-026-3 Bad files map
- **WHEN** the evidence of 002/2.1 has `files` as a list, or a value that is not 64 hex characters and not `null`
- **THEN** `check --strict` reports `evidence-invalid 002/2.1`

#### Scenario: SCN-CHK-026-4 Drift with no file change
- **WHEN** the files of 002/2.1 match its evidence, and its task line changes the Verify command, or sets another cwd
- **THEN** `check --strict` reports `verify-drift 002/2.1` and exits 1

#### Scenario: SCN-CHK-026-6 Kind
- **WHEN** the evidence of 002/2.1 has no `kind`, or `kind: other`
- **THEN** `check --strict` reports `evidence-invalid 002/2.1`

#### Scenario: SCN-CHK-026-7 Manual record for a Verify command
- **WHEN** 002/2.1 has a Verify command in its task line and `kind: manual` evidence with `verify.command` `null`
- **THEN** `check --strict` reports `verify-drift 002/2.1`, because the two commands differ

#### Scenario: SCN-CHK-026-5 Old evidence stays valid
- **WHEN** evidence written by 0.7.3 has no `cwd`, no `verified_at`, and no `reopens`
- **THEN** `check --strict` reports no `evidence-invalid` and no `verify-drift` for it

### Requirement: REQ-CHK-022 One definition site
`check` SHALL report `duplicate-id` for every ID of a built-in or declared kind that two or more current sites define. The line SHALL name the first site. A MODIFIED or REMOVED block of an active change, and every archived copy, SHALL NOT count as a site. A site of a REQ, SCN, or ADR keeps its present rule.

Refs: REQ-CHK-001, REQ-IDX-017, ADR-002, ADR-011

#### Scenario: SCN-CHK-022-1 Two main spec files
- **WHEN** two files under `openspec/specs/` define `REQ-IDX-001`
- **THEN** `check` reports `duplicate-id REQ-IDX-001` and the line names the first file

#### Scenario: SCN-CHK-022-2 Spec and decision file
- **WHEN** a spec file and a decision file both define one ID
- **THEN** `check` reports `duplicate-id` for it

#### Scenario: SCN-CHK-022-3 Two sites of a declared kind
- **WHEN** two `heading` sites of the kind `fr` define `FR-012`, in one file or in two files
- **THEN** `check` reports `duplicate-id FR-012` with the first site

#### Scenario: SCN-CHK-022-4 Modified is not a site
- **WHEN** an active change holds a MODIFIED block for an ID that `openspec/specs/` defines
- **THEN** `check` reports no `duplicate-id` for it

#### Scenario: SCN-CHK-022-5 Archived copy is history
- **WHEN** an archived change holds a copy of an ID that a main spec defines
- **THEN** `check` reports no `duplicate-id` for it

### Requirement: REQ-CHK-023 Duplicate task number
`check` SHALL report `duplicate-task-id` for a task number that a tasks file of an active change defines twice, because `task start`, `context`, and the evidence file key on `<change>/<n>`. An archived tasks file SHALL NOT count. The rule SHALL be a baseline debt kind. A rise is a task number that the baseline does not hold.

Refs: REQ-CHK-001, REQ-ADOPT-005, ADR-011

#### Scenario: SCN-CHK-023-1 Two tasks with one number
- **WHEN** the `tasks.md` of an active change holds two checkboxes numbered `1.1`
- **THEN** `check` reports `duplicate-task-id` for the second one

#### Scenario: SCN-CHK-023-2 Archived and baseline
- **WHEN** an archived `tasks.md` repeats a number, or the baseline holds the key of an active repeat
- **THEN** `check` reports nothing for the archived file, and `gate` passes the baseline repeat

### Requirement: REQ-CHK-024 Declared kind without entry
`check` SHALL print an advisory line `kind-without-entry <name>` for each declared ID kind that has no entry in the index. The line SHALL NOT fail `check` or `gate`, in plain or strict mode. It counts the entries in memory and `build` SHALL NOT print it. It shows a wrong `site`, `level`, or `files` key.

Refs: REQ-IDX-016, REQ-CHK-022, ADR-011

#### Scenario: SCN-CHK-024-1 A wrong site finds nothing
- **WHEN** the config declares the kind `feedback` with `files` that match no scanned file
- **THEN** `check` prints `kind-without-entry feedback` as an advisory line and exits 0

#### Scenario: SCN-CHK-024-2 A kind with entries
- **WHEN** every declared kind has at least one entry
- **THEN** `check` prints no `kind-without-entry` line

### Requirement: REQ-CHK-027 Order of the lanes
`check` SHALL give a hard finding `bad-after` for an `After:` item that names no group of a change in this worktree. A cycle and a line in another form than REQ-LOOP-029 SHALL give it too. An item that names a change this worktree does not have SHALL give the advisory finding `unseen-after`, because another branch can hold that change. Each finding names the file, the line, and the item.

Refs: REQ-LOOP-029

#### Scenario: SCN-CHK-027-1 Unknown group
- **WHEN** a plan with two groups holds `After: 7`
- **THEN** `check` exits 1 with one `bad-after` finding that names `7`

#### Scenario: SCN-CHK-027-2 Cycle
- **WHEN** lane 002/1 waits for 003/1, and lane 003/1 waits for 002/1
- **THEN** `check` exits 1 and the finding names both lanes

#### Scenario: SCN-CHK-027-3 No line
- **WHEN** no plan holds an `After:` line
- **THEN** `check` prints what it printed before this change

#### Scenario: SCN-CHK-027-4 A change on another branch
- **WHEN** a plan holds `After: 001/2`, and this worktree has no change 001
- **THEN** `check` exits 0 with one `unseen-after` finding, and the lane is `waiting`

### Requirement: REQ-CHK-028 Overlap before the build
`check --strict` SHALL give an advisory finding for two overlaps in the active changes. `lane-overlap`: two lanes of one change with no order between them name a common path. `shared-req`: two changes with no order between them modify or remove one requirement. Each finding SHALL name both sides and what they share.

Refs: ADR-016, REQ-LOOP-030

#### Scenario: SCN-CHK-028-1 One file in two free lanes
- **WHEN** lanes 2 and 3 hold `After: 1` and both name `src/a.ts`
- **THEN** `check --strict` prints one `lane-overlap` finding with both lanes and the path, and exits 0

#### Scenario: SCN-CHK-028-2 One requirement in two changes
- **WHEN** changes 002 and 003 both modify `REQ-SEA-001`
- **THEN** `check --strict` prints one `shared-req` finding with both changes, and an `After: 002` in 003 removes it

#### Scenario: SCN-CHK-028-3 A closed lane
- **WHEN** each task of one of the two lanes is closed
- **THEN** the pair gives no finding

### Requirement: REQ-CHK-029 A change with only its proposal
`check --strict` and `gate` SHALL accept a `spec-driven` change that has `proposal.md`, no `tasks.md`, and no markdown file under `specs/`. `next` stops there for the owner (REQ-LOOP-042), so the missing delta SHALL be no finding. With a spec file or a task file, it SHALL be an `invalid-spec` finding again. `archive` SHALL still refuse such a change. The step `upstream` SHALL keep the verdict of OpenSpec.

Refs: REQ-CHK-017, REQ-CHK-018, REQ-LOOP-042, ADR-016

#### Scenario: SCN-CHK-029-1 The proposal stop
- **WHEN** `next` returns `plan_stop` for a change that has only `proposal.md`, or `proposal.md` and `design.md`, and `check --strict`, `gate`, and `gate --strict` run
- **THEN** each exits 0 and prints no `invalid-spec`

#### Scenario: SCN-CHK-029-2 A later file with no delta
- **WHEN** the same change also has a `tasks.md`, or a file under `specs/` with no delta section
- **THEN** `check --strict` and `gate` exit 1 and print `Change must have at least one delta`

#### Scenario: SCN-CHK-029-3 No proposal
- **WHEN** the change folder has no `proposal.md`, or the schema of the change is not `spec-driven`
- **THEN** `check --strict` and `gate` exit 1 with the same message

#### Scenario: SCN-CHK-029-4 Archive and upstream
- **WHEN** `archive` runs on a change that has only `proposal.md`, and `gate` runs with an `upstream` command that refuses this change
- **THEN** `archive` exits 1, names the missing delta, and moves nothing. `gate` prints `upstream: fail` and no difference from the native verdict

#### Scenario: SCN-CHK-029-5 Another fault
- **WHEN** a change that has only `proposal.md` also has an unknown key in `.openspec.yaml`
- **THEN** `check --strict` exits 1, names the key, and does not name the missing delta
