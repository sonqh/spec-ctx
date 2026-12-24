## Context

`formatMismatch` in `src/gate/rerun.ts` gets the full output of the Verify and prints its last 20 lines. Bun prints the error above the `(fail)` line. Vitest prints it below the `FAIL` line, in a block after all the test names. `failLine` in `src/loop/fails.ts` already knows both marks.

## Decisions

- D1 The report prints a window around the first failure line, 40 lines before it and 20 after it. One window serves both runners. The part before is longer, because bun also prints the source and the stack there. This follows ADR-016, job 3.
- D2 The first failure counts, not the last. Bun repeats each `(fail)` line in its summary with no error text. This follows ADR-016, job 3.
- D3 `src/loop/fails.ts` exports its regular expression, and `src/gate/rerun.ts` uses it, so the marks keep one home. Only the rerun removes color codes before the test, because vitest prints them under `CI=1`. `failLine` and REQ-LOOP-006 stay as they are. This follows ADR-003.
- D4 The window stops where the last 20 lines start. When it holds no line, the report has no block and keeps its bytes. This follows ADR-012.
- D5 Each line of the block starts with its number. The reader sees the gap before the last 20 lines. A `::group::` line of bun does not open a group in the log, because it no longer starts the line. This follows ADR-008 item 5.

## Lanes

One agent does the work. The close needs the text of the report.

## Risks / Trade-offs

- An error text of more than 40 lines still loses its first lines. The `reproduce:` line stays the way to the full output.
- A passing test can print a line that starts with `FAIL`. The window then shows the wrong place, and the last 20 lines still print.
- The report prints more of the output into a CI log. The same kind of text prints there today.
