## Why

ADR-014 decision 2 says upstream OpenSpec is the authority. Change 076 made `[gate] openspec` and `SPECCTX_OPENSPEC` inert, so a user has no way to prove that a repo passes the real OpenSpec CLI. The owner wants OpenSpec's goodwill and a gradual decoupling, not a retirement. The README and docs also say that spec-ctx needs no OpenSpec CLI. That wording clashes with ADR-014 decision 5. 0.7.0 releases right after this change.

## What Changes

- Part A. The native validate stays the default and always runs. When `[gate] openspec` or `SPECCTX_OPENSPEC` holds a command, `gate` also runs `<cmd> validate --all --strict --json` and fails when upstream fails. `gate` names each item where the two verdicts differ, says it is a spec-ctx bug, and links the bug report. A command that cannot start fails the gate with a message that names the key to unset. `init` never writes the key. A 0.6.0 value stays valid and opts in.
- REMOVED: REQ-DIST-020. ADDED: REQ-DIST-021 to REQ-DIST-024. MODIFIED: REQ-DIST-002, REQ-CLI-004, REQ-GOV-015. ADDED: REQ-GOV-020 for the wording.
- Part B. Wording sweep. Every user-facing line that says spec-ctx needs no OpenSpec CLI now says that it works with or without it. This covers the README, `docs/`, the skills and their copies, help text, `package.json` `description`, two CHANGELOG entries, and `CLAUDE.md`.

## Layer and benefit

Layer 2, the gate, plus documents. ADR-007 allows a layer 2 change that keeps the links true. This one serves ADR-014 decisions 2 and 5 and contract C2 on user repos.

Measures:

- A repo with a shim command for upstream gets `upstream: ok` or `upstream: fail`, and the output names each verdict difference. A repo without the key sees the same gate output as today.
- A test finds no "needs no OpenSpec" wording in the listed files.

## Out of scope

- A new default behavior of `gate`, `init` writing the key, and any version bump.
- The weekly upstream workflow and the contract tests (the next change in ADR-014 order).
- ADRs, archived changes, dated records under `docs/verification`, `docs/metrics`, and `docs/dogfood`.
- Goldens. Only the help golden changes, by its recorder.
