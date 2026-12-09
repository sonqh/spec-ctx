## Context

Seven GitHub issues against 0.7.0 ask for small fixes: #54, #56, #57, #59, #62, #63, and part a of #64. Each fix stays inside one module. The change ships as the patch release 0.7.1 when the owner asks. It follows the pattern of change 069, one change for a batch of issues.

## Decisions

- D1 `scrub` of `scripts/record-archive-goldens.mjs` maps `✖` to `×`. Record and compare both pass the output of upstream through it. No golden changes, because every stored golden holds `×` already. The other three recorders store JSON or files with no error mark, so they keep their code. Follows ADR-014, decision 3: a false difference is a spec-ctx bug and gets no port.
- D2 A failed result of `commitPaths` keeps git stderr and stdout, for `git add` and for `git commit`. Git sends the stdout of a hook to stderr, so stderr comes first. One function in `src/git/commit.ts` turns the result into the stderr text of REQ-TASK-018. The first line holds the last non-empty line, and a task commit adds the retry hint of SCN-TASK-013-4 to it. Up to the last 10 non-empty lines follow. Git and its hooks write the cause last, so the tail beats the head. Follows ADR-012.
- D3 `reopenEvidence` takes a base with `snapshotBase`, the same function that `task start` calls, and writes it into the local reopen record under `.ctx/local/reopen/`. `task reopen` leaves `.ctx/current.json` alone. A write there would make `next` return `work` in place of `start` and skip the bundle, which breaks SCN-LOOP-021-1. It would also change `status`. The record goes away at `task done`, as before. Follows ADR-012 and REQ-TASK-009.
- D4 `taskFiles` takes the base of `.ctx/current.json` when it names the task, else the base of the reopen record. It carries the diff of the record whenever the record exists, and joins it with the diff since the base. The old `reopened-*` copies still carry only with no base. Follows ADR-004.
- D5 The linters check the stdin text only when the call names no file. Whitespace alone counts as empty. On stdin, spec-ctx now differs from the Python oracle, which passes empty input. A named file still lints, so `lint` on a file keeps byte parity with REQ-LINT-001. `gate` calls `lintCounts` and reads no stdin. Follows ADR-005.
- D6 `commit plan` collects `left out:` paths the same way as `commit archive`: every changed path that the keep rule refuses. It commits nothing more. The owner of a backlog folder decides on its move. Follows ADR-012.
- D7 The reference drops the two OpenSpec flags. The README gains one short section on a local install after the quickstart. Follows ADR-008: `npx -y` stays the first path of a stranger.
- D8 `changedPaths` and `deletedSinceHead` run `git diff` with `--no-renames`. Without it a `git mv` lists only the new path, and the result depends on the `diff.renames` setting of the user. A move then lists both sides, as SCN-LOOP-020-7 needs and as the comment of `deletedSinceHead` says. Follows ADR-012.

## Risks / Trade-offs

- D2 prints up to 11 lines on stderr. A hook that prints secrets prints them already, so the risk does not grow.
- D3 adds a write to `task reopen`. A user who runs `task reopen` and then `task start` of the same task gets the base of `task start`, which is the newer one.
- D8 changes the paths that `commit archive` and the task commit see after a move. Both sides were the intent of change 070, so the tests of 070 and 083 must still pass.
- D4 can carry a path that the repair no longer touches. This matches the old carry rule, and REQ-TASK-009 filters drop missing paths.
- D6 can print many `left out:` lines in a dirty tree. The lines only name paths. They change no commit.
