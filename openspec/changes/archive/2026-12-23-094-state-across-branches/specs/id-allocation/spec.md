## MODIFIED Requirements

### Requirement: REQ-IDS-001 Next ID
`specctx id new <REQ|SCN|ADR|DEC> <CAP> [--for <REQ-ID>]` SHALL print the next unused ID for that kind and code. It SHALL be one more than the highest number in canonical entries, archived entries, and `retired-ids.md` for that code, and the IDs of REQ-IDS-008. For `SCN`, `--for` is required and `-<n>` is the next scenario number under it. A non-empty `caps` list SHALL hold `CAP`, or the command exits 2 with `unknown-cap` and a hint. An empty list accepts any `[A-Z]{2,6}` code.

Refs: ADR-002

#### Scenario: SCN-IDS-001-1 Next requirement
- **WHEN** the highest IDX requirement is `REQ-IDX-004` and `REQ-IDX-006` is retired
- **THEN** `specctx id new REQ IDX` prints `REQ-IDX-007`

#### Scenario: SCN-IDS-001-2 Next scenario
- **WHEN** `REQ-IDX-004` has scenarios `-1` to `-3`
- **THEN** `specctx id new SCN IDX --for REQ-IDX-004` prints `SCN-IDX-004-4`

#### Scenario: SCN-IDS-001-3 Unknown code
- **WHEN** `specctx id new REQ ZZZ` runs and `caps` is `["IDX"]`
- **THEN** it exits 2 and prints `unknown-cap ZZZ`, the configured codes, and `Add "ZZZ" to caps under [ids] in spec-ctx.toml.`

#### Scenario: SCN-IDS-001-4 Empty caps
- **WHEN** `caps` is `[]` and `specctx id new REQ UA` runs in a project with no UA requirement
- **THEN** it prints `REQ-UA-001` and exits 0

## ADDED Requirements

### Requirement: REQ-IDS-008 IDs across the clone
In a git repository, `specctx id new` for `REQ`, `SCN`, and `ADR` SHALL also count the IDs defined elsewhere in the clone. A header, an ADR title, or a row of `retired-ids.md` defines an ID. Elsewhere is each other worktree, committed or not, and each local or remote-tracking branch that HEAD does not contain. It SHALL run no `git fetch` and write no file. When it cannot read one of them, it SHALL print the IDs from the rest and one stderr line that names it.

Refs: REQ-IDS-001, ADR-002, ADR-016

#### Scenario: SCN-IDS-008-1 Other worktree
- **WHEN** `REQ-SEA-001` is the highest here, and another worktree holds an uncommitted spec with the header of `REQ-SEA-002`
- **THEN** `id new REQ SEA` prints `REQ-SEA-003`

#### Scenario: SCN-IDS-008-2 Unmerged branch
- **WHEN** a local branch and a remote-tracking branch that HEAD does not contain define `REQ-SEA-004` and `ADR-007`, and no worktree has them checked out
- **THEN** `id new REQ SEA` prints `REQ-SEA-005`, and `id new ADR` prints `ADR-008`

#### Scenario: SCN-IDS-008-3 Mention only
- **WHEN** a branch names `REQ-SEA-999` in the text of a proposal and defines no such header
- **THEN** `id new REQ SEA` does not count it

#### Scenario: SCN-IDS-008-4 No git
- **WHEN** the project has no git repository, or a repository with no commit
- **THEN** `id new` counts this folder only, and stderr is empty

#### Scenario: SCN-IDS-008-5 Unreadable branch
- **WHEN** git fails on one of two unmerged branches
- **THEN** stdout holds the next ID after the ones of the other branch. One stderr line names the branch it did not read, and the exit code is 0

#### Scenario: SCN-IDS-008-6 Project in a subfolder
- **WHEN** the project root is `app/` inside the git repository, and another worktree defines `REQ-SEA-002` under its `app/openspec/`
- **THEN** `id new REQ SEA` prints `REQ-SEA-003`

#### Scenario: SCN-IDS-008-7 Partial clone
- **WHEN** the clone lacks the file contents of a remote-tracking branch, and `id new REQ SEA` runs
- **THEN** git fetches nothing, and one stderr line names that branch

#### Scenario: SCN-IDS-008-8 Deleted worktree folder
- **WHEN** git still lists a worktree whose folder is gone
- **THEN** `id new` reads its commit as it reads a branch, and stderr is empty
