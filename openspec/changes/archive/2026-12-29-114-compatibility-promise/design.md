# Design

## Context

- The JSON of `query` and `related` is the entry of the index. The other commands print an object of their own.
- `loadConfig` ignores an unknown key, except under `[skills]` and `[[ids.kind]]`.
- `gate` writes each step as text at once, so `--json` has no document to print.

## Decisions

- D1 The owner chose the scope, the rule for new failing rules, and the rule for new actions on 2026-12-29 (ADR-016). The page repeats them.
- D2 The package version is the version of the promise. No output gets a version field, because `query` and `lanes` print a list (ADR-016).
- D3 The record holds the fields that the commands print in real runs, not the types in the code. A type can name a field that no run prints (ADR-004).
- D4 The test compares in both directions. So nobody adds a field to the promise without a look at the record (ADR-008).
- D5 The record includes the flags of the covered commands. A removed flag turns a call that exits 0 into a usage error, so it breaks the promise on exit codes (ADR-016).
- D6 A step of `gate --json` holds its text lines. A client that needs the findings runs `check --json` (ADR-008).
- D7 The record is a test fixture and does not ship in the package (ADR-003).

## Lanes

- First: the record and its test. The page repeats the record.
- Second: `gate --json`. It waits for change 113, because both edit `src/cli/gate.ts`. The config part waits too, because 113 removes a key.
- Last: the page.
- One agent builds all three. The groups only hold the wait for 113.

## Risks / Trade-offs

- The test does not see a new meaning of a field that keeps its type. A review must see it.
- The test does not see a warning that becomes an error only with `--strict`. The page says that this counts as a break.
- An older 1.x version ignores a key that a later 1.x adds. The page tells a team to upgrade at the same time.
