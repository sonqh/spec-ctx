## Why

GitHub issue #80 reports it, from a task of another project. `context <task>` prints the task, the requirements that it cites, and many other cards. The agent cannot see at once which requirements the task names. Today it needs `--depth 0` and then a second call with `bundle --block`.

The same happens here. For task 104/1.3, `context` prints 34 cards, and 23 of them have no body. The task and the requirements that it cites are 3 cards.

## What Changes

1. `context <task> --direct-only` prints the task and the requirements that its line cites, with their scenarios. It selects them before the budget applies.
2. Text and `--json` hold the same IDs. `complete` is true when each selected block fits. A requirement that the task does not cite is no omission.
3. A task with no citation prints the task and the note of today.
4. The default output does not change.

## Job and measure

Context.

| Measure | Today | Target |
| --- | --- | --- |
| Calls to read a task and only the requirements that it cites | 2 | 1 |
| Cards for task 104/1.3 | 34 | 3 |

## Choices

The agent makes these. None needs the owner.

- The flag works for a task only. Another input exits 2, and so does the flag with `--depth`.
- A requirement that the change modifies prints once, in the new version. The old version stays out.
- `bundle` and `task start` do not get the flag.

## Out of scope

- A new default. A review still needs the whole change.
