# Compatibility promise

This promise starts with version 1.0.0 and holds for each 1.x release. Before 1.0.0, a release can change everything on this page.

It is for scripts and orchestrators that call `specctx`. It covers four things: the `--json` output, the exit codes, the config keys, and the `After:` line of `tasks.md`.

## The version

The version of the promise is the version of the package. `specctx --version` prints it. The JSON output has no version field of its own.

Upgrade spec-ctx everywhere at the same time: each clone, the CI, and a pinned `npx` version. A new release reads the project of an older 1.x release. An older release does not know the keys and fields that a newer one adds.

## What a 1.x release can change

| Can change in 1.x | Needs 2.0 |
| --- | --- |
| A new command, a new flag, or a new optional config key | A covered command, flag, or config key goes away, or a key gets another default |
| A new field in a JSON object | A field goes away, changes its type or its meaning, or is null for the first time |
| A new `state` of `next` | A new `action` of `next`, unless a config key that is off by default turns it on |
| A new rule of `check` that prints a warning | A new rule, or an old warning, that makes `check` or `gate` fail in either mode |
| A new form of the `After:` line that `check` refused before | A valid `After:` line gets another meaning |

- A rule that upstream OpenSpec adds to its own validate can fail `check` and `gate` in a 1.x release. OpenSpec owns the grammar.
- A fix of a wrong answer is no break. The changelog names it.
- The text output, the messages on stderr, and the words inside a field such as `reason`, `hint`, or `tail` can change in each release.
- The files under `.ctx/` are not an interface. Read them through a command.

## Rules for a client

1. Read the exit code first. When a command exits 2 or 3, do not read stdout. With exit 1, some commands print only a message on stderr, so stdout can be empty.
2. Ignore a field that you do not know.
3. Decide on `action`, and not on `state` or `reason`. Stop on an `action` that you do not know.
4. Read `command` before you run it. It can be null. For the action `plan` it can be a sentence that names the file to write. A part in angle brackets, such as `<result>` or `<answer>`, waits for your text. Never run it with the brackets in it.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Success |
| 1 | A finding, a failed Verify, a refusal, or no open task that can start here |
| 2 | A usage error |
| 3 | An internal error |

`specctx help <command>` names the codes of one command.

## Commands

Every command takes `--root`, `--json`, `--help`, and `--version`. The promise covers them too. Only `new change` refuses `--json`, with exit 2. The promise also covers the flags, the exit codes, and the JSON fields of these commands:

| Command | JSON |
| --- | --- |
| `status` | One object |
| `next` | One object |
| `lanes` | A list |
| `query` | A list |
| `related` | A list |
| `impact` | One object |
| `results` | One object |
| `context` | One object |
| `bundle` | One object |
| `check` | One object |
| `gate` | One object. With `--rerun` it is another object. |
| `id new` | A list |
| `id retire` | One object |
| `task next` | One object, or null when no open task can start here |
| `task start` | One object |
| `task verify` | One object |
| `task done` | One object |
| `task reopen` | One object |
| `task reverify` | One object |
| `handoff write` | One object |
| `handoff ask` | One object |
| `handoff resolve` | One object |
| `ran` | One object |
| `commit task` | One object |
| `commit plan` | One object |
| `commit archive` | One object |
| `archive` | One object |
| `new change` | None |

[The record](https://github.com/sonqh/spec-ctx/blob/main/tests/fixtures/compatibility/record.json) lists each field with its type. In a path, `$` is the document and `[]` is an item of a list. A field with the mark `optional` can be absent. A test compares the record with the output of the commands.

The promise leaves out `build`, `init`, `adopt`, `baseline write`, `baseline prune`, and `report`. A person runs them, or a setup script does so once. They keep working, but their JSON can change.

It also leaves out `gate --markdown` and the key `[gate] markdown`. They have no effect.

## The actions of `next`

`plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`, and `skill`. The action `skill` comes only when `[skills]` names a skill.

## Config keys

| Section | Keys |
| --- | --- |
| `[scan]` | `specs`, `changes`, `decisions`, `code`, `tests`, `ignore` |
| `[ids]` | `caps`, `task_pattern`, `paths`, `brackets`, `kind` |
| `[bundle]` | `budget`, `depth` |
| `[verify]` | `timeout_s`, `junit` |
| `[gate]` | `base`, `openspec` |
| `[loop]` | `max_attempts`, `archive`, `commit` |
| `[cli]` | `run` |
| `[skills]` | `plan`, `review` |

[The reference](reference.md#config-reference) explains each key and its default. spec-ctx ignores a key that it does not know. Two places refuse one with exit 2: `[skills]` and `[[ids.kind]]`.

## The `After:` line

| Line | The group waits for |
| --- | --- |
| No line | All groups before it |
| `After: 1` | Group 1 |
| `After: 1, 3` | Groups 1 and 3 |
| `After: none` | Nothing |
| `After: 006/2` | Group 2 of change 006 |
| `After: 006` | All of change 006 |

The line stands under the heading of its group and before the first task. A number of one or two digits is a group, as in `After: 12`. A number with a zero in front or with three digits is a change, as in `After: 113`. A change key without a number works too, as in `After: add-mfa/2`.

## How we keep it

A change that edits the record changes this promise. The pull request must say so, and the review checks it against the table above. The test sees names and types. It cannot see a new meaning or a renamed value, such as a state of `lanes`, so a person must look for that.
