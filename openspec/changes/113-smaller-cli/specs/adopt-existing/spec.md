## MODIFIED Requirements

### Requirement: REQ-ADOPT-005 Baseline ratchet
`specctx baseline write` SHALL record each current finding of `uncovered`, `scenario-untested`, `done-without-evidence`, `manual-evidence`, `task-without-req`, `task-without-verify`, `weak-verify`, and `missing-id` as sorted `rule id` pairs in `.ctx/baseline.json`. A `missing-id` pair has `<file> <title>` as id. `check` SHALL hide a baselined finding in both modes. `baseline prune` SHALL drop entries that no longer fire, and each `lint` line of an older release, and print the count. No command SHALL add a single entry.

Refs: REQ-CHK-002

#### Scenario: SCN-ADOPT-005-1 Day one strict
- **WHEN** `baseline write` runs on the no-ID fixture after `adopt`
- **THEN** `check --strict` exits 0 and `.ctx/baseline.json` lists the pre-existing uncovered requirements and the legacy tasks without a REQ citation

#### Scenario: SCN-ADOPT-005-2 New debt is visible
- **WHEN** a new requirement without a test is added after the baseline
- **THEN** `check --strict` reports `uncovered` for it and for nothing in the baseline

#### Scenario: SCN-ADOPT-005-3 Prune
- **WHEN** a test gains `Covers:` for a baselined requirement and `baseline prune` runs
- **THEN** that entry is gone and the command prints `pruned 1`

#### Scenario: SCN-ADOPT-005-4 Unmatched delta headers go in the baseline
- **WHEN** an active delta holds a MODIFIED header that matches no main requirement, `adopt` leaves it without an ID, and `baseline write` runs
- **THEN** `.ctx/baseline.json` holds `missing-id <file> <title>` for that header and each of its scenarios, and `gate --strict` exits 0

#### Scenario: SCN-ADOPT-005-5 A new header without an ID still fires
- **WHEN** a main spec gains `### Requirement: Rate limit` without an ID after the baseline
- **THEN** `check` reports `missing-id` for it and for nothing in the baseline

#### Scenario: SCN-ADOPT-005-6 Lint lines of an older release
- **WHEN** `.ctx/baseline.json` holds `lint docs/notes.md tells:dash 1` and one entry that still fires
- **THEN** `check --strict` and `gate --strict` exit 0. `baseline prune` prints `pruned 1` and keeps the other entry, and `baseline write` writes no `lint` line

### Requirement: REQ-ADOPT-008 Baseline against the merge base
`gate` SHALL run a `baseline` step after `check`. It reads `.ctx/baseline.json` at the merge base of HEAD and `[gate] base` (default `origin/main`). A line that the merge base lacks is new debt. An old `lint` line never is. New debt fails the step with `baseline: fail, <n> new entr(y|ies)` and one line per entry, at most 50. A `baseline:` HEAD subject passes. Without git, a merge base, or the file there, the step prints `baseline: skipped (<reason>)`.

Refs: REQ-GOV-007

#### Scenario: SCN-ADOPT-008-1 A new entry fails the gate
- **WHEN** the merge base holds `["uncovered REQ-UA-001"]` and the working file holds that line and `uncovered REQ-UA-002`
- **THEN** `gate` prints `baseline: fail, 1 new entry`, then `uncovered REQ-UA-002`, runs no later step, and exits 1

#### Scenario: SCN-ADOPT-008-2 A baseline commit passes
- **WHEN** the same two files exist and the subject of HEAD is `baseline: adopt day one`, or `SPECCTX_BASELINE_SUBJECT` holds that text
- **THEN** `gate` prints `baseline: ok (baseline: commit)` and goes on to `validate`

#### Scenario: SCN-ADOPT-008-3 No base skips the step
- **WHEN** the project has no `.git`, or `[gate] base` names a ref with no merge base, or the merge base has no `.ctx/baseline.json`
- **THEN** `gate` prints one `baseline: skipped (<reason>)` line with `no git repository`, `no merge base with <base>`, or `no .ctx/baseline.json at <sha>`, and goes on to `validate`

## REMOVED Requirements

### Requirement: REQ-ADOPT-007 Lint ratchet
**Reason**: ADR-016 takes it out of the CLI before 1.0, because no job of spec-ctx needs it and a promise would hold it there.
**Migration**: `gate` ignores the old `lint` lines in `.ctx/baseline.json`. `baseline prune` drops them.
