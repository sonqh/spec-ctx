## Context

The first trial of declared kinds on one record per file. REQ-IDX-016 to REQ-IDX-018 came with change 091.

## Decisions

- D1 The scan skips the front matter and reads no value from it. A second source for `Refs:` could disagree with the line in the body. It follows ADR-003.
- D2 Line 2 must hold text. A `---` line with a blank line below it is a horizontal rule. It follows ADR-014.
- D3 `code` is opt in. A project that names its IDs often would else get a larger index with no request. It follows ADR-008.
- D4 One entry for each file and ID. In the trial, the code named one ID on hundreds of lines, and one entry for each line would fill the budget. It follows ADR-007.
- D5 A citation counts anywhere in the line. In the trial, about 1 of 9 lines with a citation starts with the ID after the comment marker. The tag rule of REQ-IDX-008 would miss the rest. It follows ADR-007.
- D6 The source scan tests whole tokens of letters, digits, `_`, and `-`. The user pattern still runs alone (091/D8). A pattern with another character, such as `/`, gets no code link. It follows ADR-002.
- D7 The index holds the key `code` only when it is true. The index of a repo that does not use it stays the same. It follows ADR-003.

## Lanes

- What must finish first: group 1, the scan and its tests.
- Which groups are independent: none.
- Who owns a shared file: group 2 owns the changelog, the reference, and the record.
- Is one group enough: group 1 is one task, because the three rules are in one file.

## Risks / Trade-offs

- A citation can name an ID that the code does not implement. The line shows as `implements`, the same word as for a tag.
- An ID with hundreds of files still passes the budget. The `truncated:` line names each entry that drops.
- A code file that names an unknown ID gives a `dangling-ref`. That is the rule for a REQ tag too.
