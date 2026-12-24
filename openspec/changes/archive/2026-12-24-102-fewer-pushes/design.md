## Context

Each push to an open pull request starts all CI jobs. `rerun` runs each task that the pull request closed (REQ-VER-005).

## Decisions

- D1 The rule is text in `CLAUDE.md`. No hook and no command enforces it, because a human can need a push at any time. This follows ADR-003.
- D2 `rerun` stays as it is. A short run cannot see that an archive broke an old Verify. This follows ADR-008 item 5.

## Lanes

One agent does the work.

## Risks / Trade-offs

- An agent can ignore the rule. Then a push costs time and proves no less than today.
- Work that nobody pushed is lost when the machine goes away. So the rule keeps a push at each stop for the owner.
