## ADDED Requirements

### Requirement: REQ-VER-017 The first failure in the report
When the output of a `mismatch` has a failure line, the report SHALL also print the lines around the first one. The block holds at most 40 lines before it, the line, and 20 lines after it, and none of the last 20 lines. The block stands above the last 20 lines, and each of its lines starts with its number. A failure line starts with `fail:`, `FAIL`, or `(fail)` after spaces and color codes. The rest stays as in REQ-VER-007.

Refs: REQ-VER-007, REQ-LOOP-006, ADR-016

#### Scenario: SCN-VER-017-1 In the middle
- **WHEN** an output of 100 lines has its error text on line 40 and its first `(fail)` on line 45
- **THEN** the report prints lines 5 to 65 with their numbers, and then lines 81 to 100 as before

#### Scenario: SCN-VER-017-2 Near the end
- **WHEN** the first failure line of 100 lines is line 90
- **THEN** the report prints lines 50 to 80 with their numbers, and then lines 81 to 100. No line prints twice

#### Scenario: SCN-VER-017-3 Nothing to add
- **WHEN** the output has no failure line, or it has at most 20 lines
- **THEN** the report is the same as before, byte for byte

#### Scenario: SCN-VER-017-4 Color
- **WHEN** color codes stand before the word `FAIL`
- **THEN** the line counts as a failure line
