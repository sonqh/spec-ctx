## ADDED Requirements

### Requirement: REQ-CLI-011 Gate names the skipped lint rule
The summary of `help gate` and the gate section of `docs/reference.md` SHALL say that the lint step of `gate` skips the rule `ste:synonym-rotation`.

Refs: REQ-CLI-004, REQ-ADOPT-007

#### Scenario: SCN-CLI-011-1 Help names the skip
- **WHEN** `specctx help gate` runs
- **THEN** the output holds `synonym-rotation`

## MODIFIED Requirements

### Requirement: REQ-CLI-005 Spec length check in gate
`gate` SHALL add a fourth step after validate. It SHALL read every requirement in the deltas of active changes and report `spec-length: fail <ID> <n> chars` when the text after the header is longer than 500 characters. This is the limit strict validate applies to main specs after archive. The step SHALL exit 1 on any failure.

Refs: REQ-CLI-004

#### Scenario: SCN-CLI-005-1 Long requirement caught
- **WHEN** an active delta has a requirement of 535 characters
- **THEN** `gate` prints `spec-length: fail <ID> 535 chars` and exits 1, and `gate --strict` stops at the `check` step with a `spec-length` finding

#### Scenario: SCN-CLI-005-2 Short requirements pass
- **WHEN** every active delta requirement is at most 500 characters
- **THEN** `gate` prints `spec-length: ok`
