## Context

`task start` writes `snapshotBase` into `.ctx/current.json` on every run (`src/cli/workflow.ts`). `snapshotBase` holds HEAD and the digest of each changed or untracked file. `touchedSince` reports a file whose digest differs from the base or that the base lacks (`src/tasks/files.ts`). A second start puts the edited files into the new base with their new digest, so they no longer count as touched.

## Decisions

- D1 A restart writes a carried base. It takes a new snapshot, then drops each file whose digest is not equal to the one in the old base. `touchedSince` then reports the dropped files, because the base lacks them. A new pure function `carryBase(old, now)` in `src/tasks/files.ts` does this. This follows ADR-004 and creates no ADR.
- D2 The carried base uses the current HEAD, not the old one. With the old HEAD, a `git pull` between the starts would put every pulled file into the evidence of the task. This follows ADR-012.
- D3 The rule applies only when `.ctx/current.json` names the same task. `task done` removes that file, so a reopened task never meets an old base. REQ-TASK-019 stays as it is. This follows ADR-004.
- D4 The warning for tracked files is a line of its own. Tests and users match the text of the untracked line, so that line keeps its bytes. Both lines share one helper for the list and the fix. This follows ADR-012.
- D5 The warning lists every changed tracked file, also one from before the start. The untracked line works the same way. A filter on the base would hide the case where another task started between. This follows ADR-008 item 5, an answer never looks more complete than it is.

## Risks / Trade-offs

- A user who commits part of the work by hand between two starts loses that part from the evidence `diff`. The commit already holds it, so no work is lost.
- A project with permanent local edits gets one more warning line for each task. It goes to stderr and changes no exit code.
- An edit that restores a file to its content at HEAD drops it from the diff. That is correct, because nothing changed.
