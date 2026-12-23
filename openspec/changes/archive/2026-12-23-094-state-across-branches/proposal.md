## Why

Two branches of one project break each other today. This is step 2 of the order of work in ADR-016.

- PR #72 and PR #79 both took `REQ-QRY-037`. `id new` reads one worktree, so two worktrees get one ID.
- `new change 002-b` works when change `002-a` exists. `check` finds the second number only later.
- Two branches that each ask a question conflict in `.ctx/questions.json`. PR #79 and `main` both hold a question 179.
- Two branches that each write a handoff conflict in `.ctx/handoff.md`.

`check` finds a double ID after the merge. By then the specs, the tags, and the evidence of one branch are wrong.

## What Changes

- `id new` also counts the IDs in the other worktrees and in the unmerged branches of the clone (REQ-IDS-008).
- `new change` refuses a number that another change has, in any of these places (REQ-CLI-019).
- Each question gets a file of its own under `.ctx/questions/` (REQ-HND-002, REQ-HND-005). After a merge, the newest question decides a stop, not the file order (REQ-LOOP-015). The old `questions.json` stays readable (REQ-HND-006).
- **BREAKING** The handoff becomes a local view that git ignores (REQ-HND-001, REQ-HND-003, REQ-HND-008, REQ-DIST-002).
- One test merges two branches and holds the rule (REQ-HND-007).

## Job and measure

Coordination (ADR-016). The measure is the merge of two worktrees that each plan a change, ask, resolve, close a task, and write a handoff. Today the merge conflicts in one or two files under `.ctx/`, and both changes can hold one ID. The target is 0 conflicts and 0 double IDs.

## Out of scope

- A network call. spec-ctx never runs `git fetch`. An ID on a branch that nobody fetched stays unknown, and `check` finds it after the merge.
- A lock or a reservation. Two agents that call `id new` in the same moment can get one ID.
- A command that renumbers an ID, and question numbers that are unique across branches.
- `next` with several active changes, lanes, and `Files:`. They are step 3.
- The changelog, the metrics, and the main specs. The archive stays serial.
