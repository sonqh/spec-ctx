# spec-ctx

Your coding agent gets the specs, code, and tests of one OpenSpec task. spec-ctx marks it done only after the task's own check passes.

For engineers who use OpenSpec or a coding agent. spec-ctx is a CLI that reads the `openspec/` folder of your repo. It makes no LLM call and runs no server. It works with or without the OpenSpec CLI.

Listed in the OpenSpec Community ([page](https://openspec.dev/docs/community)). spec-ctx is an independent project. OpenSpec does not endorse it.

## What you get

| Without | With spec-ctx |
| --- | --- |
| The agent reads the whole `openspec/` tree, or guesses which requirements apply. | `context <task>` prints the requirements, scenarios, code, and tests of one task. |
| A reworded header breaks the link between a change and a spec. | Each requirement has an ID that stays, such as `REQ-UA-002`. Code and tests carry tags that name it. `check` finds broken links. |
| The agent ticks a task done with no check run. A later edit breaks it unseen. | `task done` ticks the box only after the Verify command exits 0, and writes an evidence file. `check --strict` flags evidence that went stale. |
| A new session starts cold. | `handoff write`, `status`, and `next` say where the work stands. |

## Why it exists

Agents on an OpenSpec project run into six problems:

- The agent misses a requirement that applies to its task.
- It reads far more spec than the task needs.
- It marks a task done with no check that ran.
- A later edit breaks a finished task, and nobody sees it.
- Spec, task, code, and test lose their link when a header changes.
- A new session loses the progress of the last one.

OpenSpec defines what to build: specs, changes, and tasks. spec-ctx gives the agent the context and the state of one task. The agent writes the code, and the Verify command of the task gives the evidence. spec-ctx reads the same `openspec/` layout, so it adds to OpenSpec and does not replace it. Version 0.7 (not yet on npm) adds its own validate and archive, built to match OpenSpec 2.2.0.

## Measured

`specctx stats --write` measures this repository after each change. The numbers come from this repository only. They are self-reported. They are no independent benchmark and no claim about tokens, cost, or accuracy. They may differ on your repo.

The newest file is `docs/metrics/2026-12-01.md`. Its total row:

| change | Spec text in one task's context | Done tasks closed by a passing check | Reopens caused by stale evidence | Median seconds per task | Open findings |
| --- | --- | --- | --- | --- | --- |
| total | 0.0114 (n=218) | 0.96 (373/389) | 107 (of 225 reopens) | 47 (n=218) | 0 (0 baselined + 0 new) |

- Spec text in one task's context is a fraction of all spec text. Lower means the agent reads less.
- Done tasks closed by a passing check counts the done tasks whose Verify command passed, out of all done tasks.
- Reopens caused by stale evidence counts the reopens that started because a later edit made the evidence stale, out of all reopens.
- The median seconds run from `task start` to `task done`. They are no measure of productivity. 0 open findings is the goal.

On a fresh OpenSpec 2.2.0 project, the path from `init` to the first useful `context` took about 3 seconds with a warm `npx` cache. The [dogfood report](https://github.com/sonqh/spec-ctx/blob/main/docs/dogfood/openspec-companion.md) has the steps.

## Quickstart

spec-ctx needs Node 22. Run it with `npx -y spec-ctx`. To try it on a toy project first, [paste this block](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md#try-it-on-a-toy-project).

### Existing OpenSpec project

```bash
npx -y spec-ctx init --all              # config, ID templates, rules, and the agent skill
npx -y spec-ctx adopt                   # gives an ID to every header without one
npx -y spec-ctx context <task>          # the specs, code, and tests that this task needs
```

- `init --all` writes `spec-ctx.toml`, ID templates under `openspec/templates/`, and skills under `.claude/skills` and `.agents/skills`. It merges rules into `openspec/config.yaml` and adds four lines to `.gitignore`. It prints the next command.
- `adopt` rewrites spec headers to add IDs. It writes the ID codes to `spec-ctx.toml` and a report to `adopt-report.md`. `adopt --dry-run` shows each ID and writes nothing.
- `adopt --dry-run` exits 1 when headers need IDs. A script with `set -e` must allow that code.
- `adopt` only adds IDs to headers. OpenSpec validate and archive still pass. To undo it, run `git checkout openspec/ spec-ctx.toml` or revert the adopt commit. `adopt-report.md` lists each change.
- To gate the old debt later, run `npx -y spec-ctx baseline write`, commit it with a subject that starts with `baseline:`, and run `npx -y spec-ctx gate --strict`.

### New project

```bash
npx -y spec-ctx init --all              # makes the missing openspec/ layout (needs 0.7)
npx -y spec-ctx new change <name>       # needs 0.7. The skill plans the change
```

## See it work

One story on a small project, in six commands. Each clip is one command.

### 1. Give every requirement an ID

![The adopt dry run lists each header and its new ID](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/1-adopt.svg)
You see: the dry run prints each header and the ID it gets. Then `adopt` writes them.

### 2. Where are we

![One change with two tasks done and one open](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/2-status.svg)
You see: `status` shows one change, two tasks done, one open, and the next command.

### 3. What is next

![Task add-mfa/1.3 with its requirement and Verify command](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/3-next.svg)
You see: task `add-mfa/1.3`, its requirement, and its Verify command `grep -q totp src/login.ts`.

### 4. Only the spec this task needs

![The bundle of one task and its size footer](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/4-start.svg)
You see: 711 characters, 3.6 percent of the tree. The agent reads this instead of the tree.

### 5. Done means Verify passed

![A refused done, the edit, and a passing done](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/5-done.svg)
You see: a red refusal, the edit, then a green done line. An evidence file records the files that the Verify command checked.

### 6. Hand off to the next session

![The head of the handoff file](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/6-handoff.svg)
You see: the head of `.ctx/handoff.md`. The next session starts from it.

## How it works

IDs link a task to the requirements it cites, and each requirement to the code and tests that carry its tag. `context <task>` follows those links inside a character budget. It prints one provenance line for each block. Trust labels tell how spec-ctx found the link and whether the evidence is fresh or stale. `query <term>` finds an ID by a word, `bundle <ID>` prints one body, and `related <ID>` lists the neighbors. The reference explains [the graph](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#how-it-finds-the-context), and [the labels and the budget](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#the-budget).

## Your agent and CI

`init --all` installs the `specctx-run` skill. It is optional. An agent that loads it runs `next`, `task start`, and `task done` in a loop. It stops for a human at the plan and before archive. The commands are plain CLI commands, so an agent that can run a shell command can call them. See [the skill](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#the-specctx-run-skill).

The GitHub Action runs `specctx gate` on a pull request. With `rerun: true` it runs only `gate --rerun`, which runs the Verify command of each task that the pull request closed. A Verify command is code from the pull request, so read [the security boundary](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#github-action-rerun) first.

## Documentation

- [Getting started](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md) walks the fresh path with real output.
- [Reference](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md) holds the install options, every command, and the config file.
- `docs/demo/loop.txt` holds the transcript of all six clips.
- [Report a bug](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#report-a-bug) explains the run journal and `specctx report`.

## Limits

- Until 0.7.0 ships, `npx -y spec-ctx` installs 0.6.0. It runs `init`, `adopt`, `context`, `query`, `related`, `bundle`, and the task loop. For `gate` it starts the OpenSpec CLI through `npx`. It has no `new change` or `archive`.
- A passing Verify command is evidence that the configured check passed. It does not prove that the implementation is correct.
- `context` takes a task, an ID, a path, or a change. It takes no free text. Use `query <term>` to find an entry.
- spec-ctx keeps a local run journal in `.ctx/local/`. Nothing leaves your machine. Set `SPECCTX_JOURNAL=0` to turn it off.
- spec-ctx does not run your workflow. The loop skill is optional, and your agent decides when to run it.
- Archived: 001 to 025, 027 to 034, 036 to 077, and 080. No change is open.
- Upstream: the ID scheme has a proposal in [OpenSpec#1967](https://github.com/Fission-AI/OpenSpec/issues/1967#issuecomment-6414314730).

## Contribute

[`docs/CONTRIBUTING.md`](https://github.com/sonqh/spec-ctx/blob/main/docs/CONTRIBUTING.md) holds the build steps, the layout, the ID scheme, and the gate steps.

## License

MIT.
