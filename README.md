# spec-ctx

**One command gives your coding agent the specs for its task.**

The usual apply step of [OpenSpec](https://openspec.dev) loads the whole change: the proposal, the design, the task list, and every new requirement. Your agent reads all of it before it works on one checkbox, and then it still has to find the code.

spec-ctx starts from the checkbox. It prints the requirements of that task, the design decisions behind them, and the code and tests that belong to them. Each block says where it comes from and why it is there.

![Bar chart of the characters that an agent reads to start one task. The whole change holds 48,716 in interlock and 14,612 in spek. The default limit of spec-ctx context is 8,000.](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/assets/less-to-read.svg)

Listed in the OpenSpec Community ([page](https://openspec.dev/docs/community))

## See what your agent gets

```bash
npx -y spec-ctx context add-mfa/1.1
```

```text
-- add-mfa/1.1 | openspec/changes/add-mfa/tasks.md:3 | open | requested
- [ ] 1.1 Add the TOTP prompt to the login form [REQ-UA-002]

-- REQ-UA-002 | openspec/changes/add-mfa/specs/user-auth/spec.md:3 | ref from add-mfa/1.1
### Requirement: REQ-UA-002 TOTP second factor
The system SHALL ask for a TOTP code after a correct password.

#### Scenario: SCN-UA-002-1 Correct code
- **WHEN** a user enters a correct TOTP code
- **THEN** the user is logged in

-- src/login.ts:1 | implements REQ-UA-002 | tagged
-- tests/login.test.ts:1 | covers REQ-UA-002 | tagged
```

Your agent now has the rule, the case that proves it, and the two files to open. This output comes from an example project, and we trimmed it.

## Why use it

- **Less to read.** The output stays near 8,000 characters for each task. `--budget` changes the limit.
- **No silent gaps.** The output names each part that did not fit. One more command prints it.
- **Links that last.** Each requirement gets a stable ID. You can reword a title, and its tasks, code, and tests stay linked.
- **The same answer each time.** spec-ctx follows links in your files. It makes no LLM call and runs no server.
- **Private.** Your specs never leave your machine. You need no account and no API key.
- **Your workflow stays.** Your specs stay plain OpenSpec files, and your OpenSpec commands work as before.

## Start in two minutes

You need Node.js 22 or later. Work in the root folder of your OpenSpec project.

**1. Set it up.**

```bash
npx -y spec-ctx init
npx -y spec-ctx adopt
```

`init` writes `spec-ctx.toml` and adds a few lines to `.gitignore`. `adopt` writes an ID into each requirement and scenario header, and lists its edits in `adopt-report.md`. To undo it, revert the commit that contains those edits.

Do you want to look first? Run `npx -y spec-ctx adopt --dry-run`. `adopt --dry-run` exits 1 when headers need IDs.

**2. Link one task.** Find the ID of its requirement with a word from the title, and put the ID on the task line.

```bash
npx -y spec-ctx query totp
```

```markdown
- [ ] 1.1 Add the TOTP prompt to the login form [REQ-UA-002]
```

**3. Get its context.** Use your own change name and task number.

```bash
npx -y spec-ctx context add-mfa/1.1
```

No link yet? `context` then shows the requirements of the whole change, and tells you that the link is missing.

**4. Tell your agent.** Paste this into your `AGENTS.md` or `CLAUDE.md`.

```markdown
- Before you work on an OpenSpec task, run `npx -y spec-ctx context <change>/<task>`.
- When you need a text that it marks as omitted, run `npx -y spec-ctx bundle <ID>`.
```

That is the whole setup. Later, put `// REQ-UA-002` in the code and `// Covers: REQ-UA-002` in the test, and `context` shows those files too. It looks in `src/` and `tests/`. Name other folders under `[scan]` in `spec-ctx.toml`.

Do you have no project at hand? [Try the toy project](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md#try-it-on-a-toy-project).

## Ask from any side

| You have | Run |
| --- | --- |
| A task | `npx -y spec-ctx context add-mfa/1.1` |
| A requirement | `npx -y spec-ctx context REQ-UA-002` |
| A file that you want to change | `npx -y spec-ctx context src/login.ts` |
| A whole change | `npx -y spec-ctx context add-mfa` |
| Only a word | `npx -y spec-ctx query totp` |

For daily use, run `npm install -D spec-ctx`. A local call takes 0.1 to 0.3 seconds. [How it finds the context](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#how-it-finds-the-context)

## Add proof when you want it

You can stop here. If you also want a check on the work, add the skill for your agent.

```bash
npx -y spec-ctx init --skills
```

Your agent then picks the next task, reads its context, writes the code, and closes the task with `task done`. That command runs the `Verify:` command of the task and keeps the result as evidence. `check --strict` finds broken links and stale evidence. `handoff write` saves the state for the next session. You can also add the GitHub Action. It runs the `Verify:` commands of the closed tasks again on each pull request.

A passing Verify shows that the configured check passed. It does not prove that the code is correct.

[The skill](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#the-specctx-run-skill) · [A full run](https://github.com/sonqh/spec-ctx/blob/main/docs/demo/loop.txt) · [Security of the GitHub Action rerun](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#github-action-rerun)

## Questions

**Does it change my specs?** `adopt` adds an ID to each header. `query` and `context` only read.

**Do I need the OpenSpec CLI?** No. spec-ctx works with or without the OpenSpec CLI. OpenSpec stays the authority on the format.

**Which agents can use it?** Every agent that can run a shell command.

**What does it store?** An index and a short run journal in `.ctx/`. Git ignores both. Set `SPECCTX_JOURNAL=0` to turn the journal off.

**Why IDs?** OpenSpec finds a requirement by its title, so a new title breaks the link. An ID stays. The idea has a proposal in [OpenSpec#1967](https://github.com/Fission-AI/OpenSpec/issues/1967#issuecomment-6414314730).

**Where do the numbers come from?** We counted the characters of the proposal, the design, the tasks, and the specs in each finished change of two public projects. An agent that builds a whole change in one session reads them once, not once for each task. The numbers are self-reported. They are no independent benchmark, and they say nothing about tokens, cost, or accuracy.

## Documentation

- [Getting started](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md)
- [Commands and configuration](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md)
- [Use it next to the OpenSpec CLI](https://github.com/sonqh/spec-ctx/blob/main/docs/upstream.md)
- [Report a bug](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#report-a-bug)
- [Contribute](https://github.com/sonqh/spec-ctx/blob/main/docs/CONTRIBUTING.md)

[MIT license](https://github.com/sonqh/spec-ctx/blob/main/LICENSE)
