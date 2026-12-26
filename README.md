# spec-ctx

**One command gives your coding agent the specs for its task.**

With [OpenSpec](https://openspec.dev), you and your coding agent agree on a plan before you write code. OpenSpec calls this plan a *change*. It is a folder of text files. The specs hold the rules that your app must follow. The other files hold the design and a list of small tasks.

When the coding starts, the usual OpenSpec step loads the whole change, even for one small task. And your agent still has to find the right code.

spec-ctx gives your agent only the part for its task. It prints the rules of that task, the design decisions behind them, and the code and tests that belong to them. Each part says where it comes from and why it is there.

![Bar chart of the characters that an agent reads to start one task. Without spec-ctx it reads the whole change: 48,716 in the project interlock and 14,612 in the project spek. The default limit of spec-ctx context is 8,000.](https://raw.githubusercontent.com/sonqh/spec-ctx/main/docs/assets/less-to-read.svg)

Listed in the OpenSpec Community ([page](https://openspec.dev/docs/community))

## See what your agent gets

Imagine an online shop. Delivery is free for orders of 50 dollars or more, and the owner wants a lower limit. The change for this work has the name `free-delivery`. Its first task, number 1.1, says:

> Lower the limit for free delivery

Lower it to what? And which file holds the limit? The task does not say. Your agent can read the whole change and search the code, or it can guess.

With spec-ctx, your agent runs one command. It needs the name of the change and the number of the task:

```bash
npx -y spec-ctx context free-delivery/1.1
```

The output answers both questions:

```text
-- free-delivery/1.1 | openspec/changes/free-delivery/tasks.md:3
- [ ] 1.1 Lower the limit for free delivery [REQ-ORD-002]

-- REQ-ORD-002 | openspec/changes/free-delivery/specs/orders/spec.md:3
### Requirement: REQ-ORD-002 Free delivery
The shop SHALL deliver for free when the goods cost 35 dollars or more.

#### Scenario: SCN-ORD-002-1 Order at the limit
- **WHEN** a customer orders goods for 35 dollars
- **THEN** the delivery is free

-- src/delivery.ts:1 | implements REQ-ORD-002
-- tests/delivery.test.ts:1 | covers REQ-ORD-002
```

| In the output | What it tells your agent |
| --- | --- |
| Lines with `--` | Where each part comes from: the file and the line |
| **Requirement** | The rule. The new limit is 35 dollars. |
| **Scenario** | A case to test. Delivery is free for an order of 35 dollars. |
| `src/delivery.ts` | The code that holds the limit |
| `tests/delivery.test.ts` | The test for this rule |
| `REQ-ORD-002` | The ID of the rule. The task, the code, and the test name the same ID. That is how spec-ctx finds them. |

This is real output from a small example project. We left out the status labels and the old text of the rule, which the command prints too.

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

**2. Link one task.** Here is the shop again. Search for the requirement with a word from its title. The line with `req` starts with the ID.

```bash
npx -y spec-ctx query free
```

```text
REQ-ORD-002  req  modified  openspec/changes/free-delivery/specs/orders/spec.md:3  Free delivery
```

Put the ID at the end of the task line in `tasks.md`.

```markdown
- [ ] 1.1 Lower the limit for free delivery [REQ-ORD-002]
```

**3. Get its context.** Use the name of your change and the number of your task.

```bash
npx -y spec-ctx context free-delivery/1.1
```

No link yet? `context` then shows the requirements of the whole change, and tells you that the link is missing.

**4. Tell your agent.** Paste this into your `AGENTS.md` or `CLAUDE.md`.

```markdown
- Before you work on an OpenSpec task, run `npx -y spec-ctx context <change>/<task>`.
- When you need a text that it marks as omitted, run `npx -y spec-ctx bundle <ID>`.
```

That is the whole setup. Later, put `// REQ-ORD-002` in the code and `// Covers: REQ-ORD-002` in the test, and `context` shows those files too. It looks in `src/` and `tests/`. Name other folders under `[scan]` in `spec-ctx.toml`.

Do you have no project at hand? [Try the toy project](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md#try-it-on-a-toy-project).

## Ask from any side

| You have | Run |
| --- | --- |
| A task | `npx -y spec-ctx context free-delivery/1.1` |
| A requirement | `npx -y spec-ctx context REQ-ORD-002` |
| A file that you want to change | `npx -y spec-ctx context src/delivery.ts` |
| A whole change | `npx -y spec-ctx context free-delivery` |
| Only a word | `npx -y spec-ctx query delivery` |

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

**Where do the numbers come from?** We counted the characters of the proposal, the design, the tasks, and the specs in each finished change of two public projects, [interlock](https://github.com/renzrollon/interlock) and [spek](https://github.com/spekhq/spek). An agent that builds a whole change in one session reads them once, not once for each task. The numbers are self-reported. They are no independent benchmark, and they say nothing about tokens, cost, or accuracy.

## Documentation

- [Getting started](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md)
- [Commands and configuration](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md)
- [Use it next to the OpenSpec CLI](https://github.com/sonqh/spec-ctx/blob/main/docs/upstream.md)
- [Report a bug](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#report-a-bug)
- [Contribute](https://github.com/sonqh/spec-ctx/blob/main/docs/CONTRIBUTING.md)

[MIT license](https://github.com/sonqh/spec-ctx/blob/main/LICENSE)
