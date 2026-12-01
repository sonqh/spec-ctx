# spec-ctx

Stable IDs for your OpenSpec requirements, and one command that gives your agent only the specs, code, and tests that one task touches.

For teams that run Claude Code, Codex, or Cursor on an OpenSpec project.

spec-ctx is an independent project. [OpenSpec lists it under Community projects](https://openspec.dev/docs/community) and does not endorse it. It works with or without the OpenSpec CLI.

## What OpenSpec is

[OpenSpec](https://github.com/Fission-AI/OpenSpec) is a folder named `openspec/` in your repo. It holds specs, the rules your software must follow, and changes. A change holds a proposal, a design, and a task list. A coding agent reads them and works down the list.

## Try it in two minutes

Paste this block in a shell. It builds a toy project, gives each requirement an ID, and asks for the context of one task. It needs Node 22, `git`, and `npx`. It runs on any spec-ctx version, including the 0.6.0 that `npx` installs today.

<!-- try:begin -->
```bash
set -e
mkdir -p spec-ctx-try && cd spec-ctx-try && git init -q
mkdir -p openspec/specs/user-auth openspec/changes/add-mfa/specs/user-auth src tests
cat > openspec/specs/user-auth/spec.md <<'MD'
# user-auth

## Requirements

### Requirement: Login with a password
The system SHALL let a user log in with a username and a password.

#### Scenario: Correct password
- **WHEN** a user enters a correct password
- **THEN** the user is logged in
MD
cat > openspec/changes/add-mfa/proposal.md <<'MD'
## Why
Passwords alone are weak.

## What Changes
- Ask for a TOTP code after the password.
MD
cat > openspec/changes/add-mfa/specs/user-auth/spec.md <<'MD'
## ADDED Requirements

### Requirement: TOTP second factor
The system SHALL ask for a TOTP code after a correct password.

#### Scenario: Correct code
- **WHEN** a user enters a correct TOTP code
- **THEN** the user is logged in
MD
cat > openspec/changes/add-mfa/tasks.md <<'MD'
## 1. Login

- [ ] 1.1 Add the TOTP prompt to the login form
MD
printf '## Context\nThe login form has one step.\n' > openspec/changes/add-mfa/design.md
printf '// REQ-UA-002\nexport const prompt = "password";\n' > src/login.ts
printf '// Covers: REQ-UA-002\n' > tests/login.test.ts
npx -y spec-ctx init --all
npx -y spec-ctx adopt
sed -i.bak 's/^- \[ \] 1.1 Add the TOTP prompt to the login form$/- [ ] 1.1 Add the TOTP prompt to the login form [REQ-UA-002] Verify: `grep -q totp src\/login.ts`/' openspec/changes/add-mfa/tasks.md && rm openspec/changes/add-mfa/tasks.md.bak
npx -y spec-ctx query totp
npx -y spec-ctx bundle REQ-UA-002
npx -y spec-ctx context add-mfa/1.1
npx -y spec-ctx context src/login.ts
```
<!-- try:end -->

On a toy project the bundle footer can show more than 100 percent of the spec text, because the tree is tiny. On a real repo the share is small. Step 4 of the clips below shows 3.6 percent.

The block uses no loop command. `## The optional loop skill` below shows the loop.

## Try it on your own repo

```bash
npx -y spec-ctx init --all              # config, ID templates, rules, and the agent skill
npx -y spec-ctx adopt                   # gives an ID to every header without one
npx -y spec-ctx context <task>          # the specs, code, and tests that this task needs
```

`init` prints the next command, from the state of your specs.

- `adopt --dry-run` shows the ID that each header gets and writes nothing.
- `adopt --dry-run` exits 1 when headers need IDs. A script with `set -e` must allow that code.
- `adopt` only adds IDs to headers. OpenSpec validate and archive still pass.
- To undo it, run `git checkout openspec/` or revert the adopt commit. `adopt-report.md` lists each change.
- To gate the old debt later, run `npx -y spec-ctx baseline write`, commit it with a subject that starts with `baseline:`, and run `npx -y spec-ctx gate --strict`.

The detail is in two guides:

- [`docs/getting-started.md`](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md) walks the fresh path with real output.
- [`docs/reference.md`](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md) holds the install options, every command, and the config file.

## What spec-ctx adds

| Without | With spec-ctx |
| --- | --- |
| The agent reads the whole `openspec/` tree for each task. | The agent asks `context <task>` and gets the requirements the task cites, their scenarios, and the code and tests that tag them. |
| OpenSpec links a change to a spec by header text. A reword breaks the link. | Every requirement, scenario, decision, and task has an ID. Code and tests carry tags that name it. |
| A new session starts cold. | `status`, `task next`, and the generated handoff say where the work stands. |
| The agent ticks `[x]` by hand. | `[x]` appears only after the Verify command of the task exits 0. The run leaves an evidence file. |

The first two rows are retrieval. The last two belong to the optional loop skill.

## How it finds the context

```mermaid
graph LR
  T["task add-mfa/1.3"] -->|cites| R["REQ-UA-004"]
  R -->|scenario| S1["SCN-UA-004-1"]
  R -->|scenario| S2["SCN-UA-004-2"]
  R -->|"// REQ tag"| C["src/login.ts"]
  R -->|"Covers:"| X["tests/login.test.ts"]
```

The ID is the stable key. A reword of a header does not change it. The index is the graph of IDs: tasks, requirements, scenarios, decisions, code tags, and test tags. A decision record joins the graph through its `Refs:` line.

`specctx context <task|ID|path|change>` is the one command to run before you edit. `query <term>` finds an ID by a word. `bundle <ID>` prints one body. It walks the edges inside a character budget and prints one provenance line for each block. Each entry prints its card first. A card carries its trust labels: the provenance of the link (`declared`, `tagged`, `structural`, or `verified`) and, for a task or a requirement, the evidence state (`fresh`, `stale since <path>`, `no evidence`, `verified`, `unverified`). A card ends with `| body omitted` when its body does not fit, and `bundle <ID>` gets the body. A `truncated:` line names an entry that has no card. A task that cites no requirement gets a `note:` line. A task also gets one card for each file that its line names, with the reason `named by <task>`. `related` prints each neighbor and the reason for the link:

```text
$ specctx related REQ-UA-004
scn  SCN-UA-004-1  active  openspec/changes/add-mfa/specs/user-auth/spec.md:8  scenario of REQ-UA-004
scn  SCN-UA-004-2  active  openspec/changes/add-mfa/specs/user-auth/spec.md:12  scenario of REQ-UA-004
task  add-mfa/1.3  done  openspec/changes/add-mfa/tasks.md:7  task cites REQ-UA-004
code  src/login.ts:1  active  src/login.ts:1  implements REQ-UA-004
test  tests/login.test.ts:1  active  tests/login.test.ts:1  covers REQ-UA-004
```

The reference has the budget rules and the lookups by file, by change, and by task.

## See it work

Six commands on a small project. Each clip is one command. Clips 1 and 4 show retrieval. Clips 2, 3, 5, and 6 show the loop.

### 1. Give every requirement an ID

OpenSpec names a requirement by its header text. A reword breaks every link to it. `adopt` gives each requirement and scenario an ID that stays.

![The adopt dry run lists each header and its new ID](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/1-adopt.svg)

You see: the dry run prints each header and the ID it gets. Then `adopt` writes them.

### 2. Where are we

`status` shows the open change, the task counts, and the next command to run.

![One change with two tasks done and one open](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/2-status.svg)

You see: one change, two tasks done, one open, and the hint.

### 3. What is next

`task next` picks the first open task. It prints the requirements the task cites and its Verify command, the shell command that proves the task works.

![Task add-mfa/1.3 with its requirement and Verify command](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/3-next.svg)

You see: task `add-mfa/1.3`, its requirement, and `grep -q totp src/login.ts`.

### 4. Only the spec this task needs

`task start` prints the context of the task. It holds the task line, the requirements it cites with their scenarios, the code and test lines that tag them, and the decisions. The blocks fit a character budget. The last line compares that size with all spec text.

![The bundle of one task and its size footer](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/4-start.svg)

You see: 711 characters, 3.6 percent of the tree. The agent reads this instead of the tree.

### 5. Done means Verify passed

`task done` runs the Verify command. On exit 1 the box stays open. On exit 0 the box flips to `[x]` and an evidence file records the files that it checked.

![A refused done, the edit, and a passing done](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/5-done.svg)

You see: a red refusal, the edit, then a green done line.

### 6. Hand off to the next session

`handoff write` puts the state in one file: the change, the done tasks, the current task, and the open questions. The next session starts from it.

![The head of the handoff file](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/demo/clips/6-handoff.svg)

You see: the head of `.ctx/handoff.md`.

The transcript of all six clips is in `docs/demo/loop.txt`. `bash docs/demo/record.sh` records them again.

## The optional loop skill

`init --all` installs one skill, `specctx-run`. The user types one prompt, such as "build this" or "continue". The skill loops until the change reaches the archive or a human must decide.

1. It runs `specctx next --json`. The engine reads the files on disk and prints one action, such as `start`, `fix`, or `archive`.
2. It runs the exact commands of that action.
3. It runs `specctx handoff write` and repeats.

It stops for a human at the plan and before archive. A Verify command that fails three times writes a question and stops too. The agent never opens `openspec/specs/` by hand, never ticks a checkbox, and never runs `/opsx:apply`. `specctx-bootstrap`, `specctx-next`, and `specctx-done` stay for one release as aliases of `specctx-run`. The skill is in [`skills/`](https://github.com/sonqh/spec-ctx/blob/main/skills/).

You can run the same commands by hand:

```bash
npx -y spec-ctx new change <name>       # a new change folder. Needs 0.7. The skill plans it
npx -y spec-ctx task next               # the next task and the command that proves it
npx -y spec-ctx task start <task>       # only the spec that this task needs
npx -y spec-ctx task done <task>        # runs that command. A pass ticks the box.
npx -y spec-ctx handoff write           # the state of the work for the next session
```

`status` prints a `next:` line that asks for plan approval with `handoff ask --plan`. The `specctx-run` skill handles that step.

A later edit can break a task that passed. `check --strict` names each task whose files changed after its Verify passed. While a change has an open task or no task, it prints a `deferred:` line for the delta items it did not test yet.

## GitHub Action

```yaml
- uses: sonqh/spec-ctx@v0
  with:
    version: latest   # npm version, or a git spec such as github:sonqh/spec-ctx#main
    strict: true
```

The action runs `specctx gate`: `check --strict`, both markdown linters, the native validate, and the length check. With `rerun: true` it runs the Verify command of each task that the pull request closed. The reference has the full workflow.

A Verify command is code from the pull request. The boundary:

- Use the `pull_request` and `push` events only. The action exits 1 on any other event.
- Never use `pull_request_target` or `workflow_run` with code from a pull request. The action exits 1 on `pull_request_target`.
- Set `permissions: contents: read`.
- Give the job no secrets.
- For fork pull requests, turn on the repository setting that asks for approval before a workflow runs.
- Check out with `fetch-depth: 0`. The merge base needs full history.

`SPECCTX_OPENSPEC` and `[gate] openspec` have no effect since 0.7. spec-ctx starts no OpenSpec program, so an offline machine needs nothing. A config that still holds the key loads, and `gate` prints one note on stderr.

## Status

- Published: `spec-ctx@0.6.0` on npm, with binaries on the GitHub release. See `CHANGELOG.md` for each release.
- Archived: 001 to 025, 027 to 034, 036 to 077, and 080. No change is open.
- Community page: OpenSpec lists spec-ctx under [Community projects](https://github.com/Fission-AI/OpenSpec/blob/16e69c1e2a394472fa10c91ec9864f79c62a48fa/docs-lab/community/index.md#L37). The entry reads: "CLI that assigns stable IDs to requirements and scenarios and gives agents the relevant specs for each task."
- Upstream: the ID scheme has a proposal in [OpenSpec#1967](https://github.com/Fission-AI/OpenSpec/issues/1967#issuecomment-6414314730).

## Limits

- spec-ctx works with or without the OpenSpec CLI.
- Until 0.7.0 ships, `npx -y spec-ctx` installs 0.6.0. That version needs the OpenSpec CLI for `gate` and has no `new change` or `archive`. The retrieval path works on both: `init`, `adopt`, `context`, `query`, `related`, and `bundle`.
- No LLM call, no daemon, and no server. The same files give the same output.
- `context` takes a task, an ID, a path, or a change. It takes no free text. Use `query <term>` to find an entry.
- spec-ctx does not orchestrate your workflow. The loop skill is optional, and your agent decides when to run it.

## Measured

`specctx stats --write` measures this repository after each change.

The newest file is `docs/metrics/2026-12-01.md`. Its total row:

| change | context_ratio | evidence_ratio | stale_catches | cycle_time_median_s | debt |
| --- | --- | --- | --- | --- | --- |
| total | 0.0114 (n=217) | 0.96 (372/388) | 106 (of 220 reopens) | 47 (n=217) | 0 (0 baselined + 0 new) |

- `context_ratio`: the size of one task bundle divided by the size of all spec text. Lower is better. Change 047 on 2026-10-30 made the bundle hold more, so older values do not compare.
- `evidence_ratio`: done tasks with a passed Verify command, divided by all done tasks. Higher is better.
- `stale_catches`: reopened tasks that `check --strict` flagged as stale, out of all reopened tasks.
- `cycle_time_median_s`: the median seconds from `task start` to `task done`.
- `debt`: findings that the baseline hides plus new findings. Zero is the goal.

The value in brackets is the count of inputs.

## Report a bug

spec-ctx keeps a small run journal on your machine. It helps the team see where first runs fail. Nothing leaves your machine unless you file a report.

- What it holds: one JSON line per command in `.ctx/local/runs.jsonl`. Each line has the time, the version, the command name, the exit code, the run time, and signals such as `init-ok` or `empty-context`.
- What it never holds: flag values, paths, IDs, change names, spec text, or error messages.
- Where it is: `.ctx/local/` in the project root. A `.gitignore` of `*` in that folder keeps it out of git. The file rotates at 256 KB.
- How to turn it off: set `SPECCTX_JOURNAL=0`.
- How to file a bug:
  1. Run `specctx report > report.md`.
  2. Read `report.md`. Remove what you do not want to share.
  3. Run `gh issue create -R sonqh/spec-ctx --body-file report.md`.

`specctx report` only prints. It never runs `gh` and never uses the network.

## Contribute

`docs/CONTRIBUTING.md` holds the build steps, the layout, the ID scheme, and the gate steps.

## License

MIT.
