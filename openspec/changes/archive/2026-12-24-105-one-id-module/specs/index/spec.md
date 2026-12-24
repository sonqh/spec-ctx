## ADDED Requirements

### Requirement: REQ-IDX-025 One ID grammar
One module under `src/` SHALL declare the patterns of `REQ`, `SCN`, and `ADR` IDs and of the capability code. No other `.ts` file under `src/`, except the generated assets, SHALL declare one. Each such file SHALL build its forms from that module. The module SHALL import nothing.

Refs: REQ-IDX-001, ADR-016

#### Scenario: SCN-IDX-025-1 No second copy
- **WHEN** the test reads each `.ts` file under `src/`, except the module and the generated assets
- **THEN** no file declares an ID pattern

#### Scenario: SCN-IDX-025-2 A new copy
- **WHEN** a file holds its own copy of a pattern, as a regular expression, as a string, or with a character class
- **THEN** the test fails and names the file and the line
