## Why

A project can keep one record per file, with YAML front matter above the title. A trial of `spec-ctx` on such a private repository on 2026-12-25 found three faults:

- The front matter pushes the title past line 3, so the scan finds no record. That holds for 1,032 of its 1,085 records.
- A record with no link says `Refs: none`. `check` reports `bad-ref` for each one.
- A code or test line links to a REQ only. A declared ID such as `FR-012` gets no code and no test in `context`, though the code names it.

## What Changes

- The scan skips the YAML front matter at the top of a markdown file. The first 3 lines of a title count from its end.
- `Refs: none` names no ID and gives no finding.
- A declared kind takes a new key `code`. With `code = true`, a citation in a code or test file links the file to the ID. The index holds one entry for each file and ID, at the first line. The default is off.

## Job, measure, and report

The job is context (ADR-016, job 1). The trial is the report.

Measures on a copy of the trial repository. The copy got a title line in 78 files that had none:

- Each of the 1,085 records resolves by its ID. Before, only the 53 files with no front matter did.
- 134 of the 144 requirements get a code or a test line. Before, none did. The other 10 IDs have no citation in the code.
- The index build takes less than 3 seconds for about 4,400 entries.

This repository keeps 0 findings, and no parity golden changes.

## Out of scope

- The fields of the front matter. The scan reads no value from it.
- A 4 digit ADR. A declared kind with the pattern `ADR-\d{4}` already covers it.
- A new print order or budget class for a declared kind.
- `id new` for a declared kind.
