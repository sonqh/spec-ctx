# Design

## Context

- The index keeps two facts on the files: their number and the newest mtime. A move, a new name, or a restored old copy changes neither.
- An edit of `[scan]` changes neither too. A user names `src/**/*.spec.ts` as tests, as the README says. `context` then shows no test until the next edit of a scanned file. Release 0.8.0 has both faults.
- A trial recorded a small project with the real release 0.8.0. One text file of 38 KB holds 21 moments, and the test takes about 6 seconds.

## Decisions

- D1 One digest in the `scanned` record covers the files and the scan config. `loadIndex` compares the whole record, so the two old conditions go. A build takes the record before it reads, so a file that changes in between makes the index stale. ADR-003 forbids a watcher, and ADR-008 forbids an answer that looks more current than it is.
- D2 The digest holds the `[scan]` table and the task pattern too. The proposal did not name them. The cause and the line of code are the same (ADR-008).
- D3 The recorded project is the output of `git fast-export`. It is text, git gives back the same commits, and equal files take their place once. The state of a started task names a commit, so the commits must stay the same. Each moment is a commit on `refs/moments/`. It holds the whole work tree with the ignored files, but not the index. Its message holds the values of `next`. It creates no ADR.
- D4 The test acts on `next` as the `specctx-run` skill does, `handoff write` included. It takes the code of the change from the last moment, so the test holds no copy of it. ADR-016 asks for this test.
- D5 `init` deletes no old skill. Such a file can hold edits of the user, and the old text sends an agent to `specctx-run` (ADR-016).
- D6 The README test builds the shop with the lines of the guide before its first `npx`. So the guide is the one source of the project. It creates no ADR.

## Lanes

- First: nothing. The four parts wait for nothing.
- Independent: all four. Only the index and the skills touch files of the engine, and they share none.
- Shared files: the golden files. Each belongs to one task.
- One group is enough, because one agent builds the change.

## Risks / Trade-offs

- The first command after the upgrade builds the index once. REQ-IDX-030 already does that for each new version.
- A file system with unstable mtimes builds the index at each command. The newest mtime has the same risk today.
- The recorded project is small and uses the default config. It does not show that every old project is safe.
- The parity golden of the index gets one new line.
