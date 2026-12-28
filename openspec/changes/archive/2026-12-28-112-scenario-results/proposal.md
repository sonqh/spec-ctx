## Why

A task closes when its Verify command exits 0. The exit code does not say which scenario ran.

- **A macOS project reported it (issues #52 and #83).** Its test command ran no test and exited 0.
- **Skipped tests pass too.** In a trial, `bun test` and `node --test` exit 0 when every test skips.
- **A tag is a link, not a result.** `check --strict` accepts a scenario that only a skipped test names.

## What Changes

1. **Reports.** A project lists its JUnit files under `[verify]` in `spec-ctx.toml`. Its test runner writes them.
2. **Table.** `specctx results` prints each requirement, its scenarios, and their results: passed, failed, skipped, or no result. A change or an ID narrows it. It marks a report that is older than the code or the tests.
3. **Close.** `task done` and `task reverify` read the reports that their own run wrote. When these hold no test, or only skipped tests, the command exits 1 and writes no evidence. With no report, both work as before.

## Job and measure

Proof (job 3). ADR-016 asks for the table and the refusal before 1.0.

| Measure | Today | Target |
| --- | --- | --- |
| Tagged scenarios with a result, in four test folders here | 0 of 323 | 320 |
| Reported runs with only skipped tests that close a task | All | 0 |

A trial gave the 320. Those scenarios have their ID in a test name.

## Choices of the owner

1. **How does a result find its scenario?**
   - A (recommended): the test name holds the scenario ID. `SCN_UA_004_2` counts too, for languages with no dash in a name.
   - B: a `Covers:` tag in the file also counts. One passed test can then vouch for a skipped scenario.
2. **Does an empty or skipped run stop the close?**
   - A (recommended): yes. A device test then closes its task only where it runs.
   - B: a warning only. This does not meet the condition of 1.0.

## Choices of the agent

- The worst result counts when several tests name one scenario.
- A small JUnit reader, with no new dependency.

## Out of scope

- Results in the evidence files, and a gate that fails on a missing result.
- The rerun in CI, where a device test can skip for a good reason.
- An empty `node --test` run, which reports one passed test.
- Python `unittest`, which writes no JUnit file.
