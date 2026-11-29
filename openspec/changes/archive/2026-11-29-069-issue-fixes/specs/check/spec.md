## ADDED Requirements

### Requirement: REQ-CHK-012 Spec length rule
`check --strict` SHALL report a `spec-length` finding for each requirement in the deltas of active changes whose text after the header is longer than 500 characters. The finding SHALL name the file and the line of the header. The finding SHALL carry the ID and the detail `<n> chars (limit 500)`.

Refs: REQ-CHK-002, REQ-CLI-005

#### Scenario: SCN-CHK-012-1 Long requirement
- **WHEN** an active delta has a requirement of 510 characters at line 3 of its spec file
- **THEN** `check --strict` prints a `spec-length` finding at that file and line 3 with the ID and `510 chars (limit 500)`, and exits 1

#### Scenario: SCN-CHK-012-2 Plain check
- **WHEN** the same tree runs `check` without `--strict`
- **THEN** it prints no `spec-length` finding
