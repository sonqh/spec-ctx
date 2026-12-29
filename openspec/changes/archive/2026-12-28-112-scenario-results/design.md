# Design

## Context

- `task done`, `task verify`, and `task reverify` each call one runner and read only its exit code (REQ-VER-001).
- Evidence digests each file that the Verify command names (REQ-TASK-004). A report that a command names would make each closed task stale at the next run.
- `node --test` puts no file name into its report, so only a name can link a test to a scenario on every runner.

## Decisions

- D1 A result links by the ID in a name, and never by a tag. The owner chose this on 2026-12-28 (ADR-002, ADR-016). The name of a suite gives no link, because `node --test` writes a failed parent test as a suite with no failure.
- D2 A run with no executed test counts as a failed Verify, with a fail file and the attempt cap. So `next` returns `fix` with the cause, and the loop needs no new state. The owner chose the refusal on 2026-12-28 (ADR-004, ADR-016).
- D3 The run owns a report when the size, the inode, or the change time of the file differs from a look before the run. It needs no clock, so a coarse file system clock does no harm (ADR-003).
- D4 An unreadable report refuses the close. A half report cannot show that a test ran (ADR-008).
- D5 The engine reads the XML with its own small reader. It knows elements, attributes, comments, CDATA, and the five entities. It checks that the tags match. No dependency joins `smol-toml` (ADR-001).
- D6 Reports stay out of the evidence, and the shape of the evidence does not change (ADR-004).
- D7 A result is old when a code or test file is newer than its report. A fresh checkout makes old reports look old, which is the safe side (ADR-008).
- D8 `init` writes the key as a comment, as it does for `[skills]`. A project opts in (ADR-006).
- D9 The rerun of the gate reads no report. A device test can skip in CI for a good reason (ADR-016).
- D10 The reader enters no folder below the root that holds a `.git` entry. A worktree of another agent there has its own reports (ADR-016).
- D11 A passed run that wrote no report gets a note, not a refusal. A build writes none, and the CLI cannot tell it from a runner that failed to write (ADR-008).

## Lanes

- First: the reader. The table and the close both need it.
- Independent: the table and the close, after the reader.
- Shared files: the help text and the docs. The last task owns the docs.
- One group is enough, because one agent builds the change.

## Risks / Trade-offs

- A project whose test names hold no ID gets a table of `no result`. The table says so, and the reference explains the name.
- Two commands in one Verify that write the same report leave only the last one.
- `node --test` reports a file with no matching test as one passed test. The close cannot see it.
