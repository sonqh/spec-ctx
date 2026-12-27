# Getting started with spec-ctx

This guide is for a developer who knows OpenSpec and has not seen spec-ctx. spec-ctx works with or without the OpenSpec CLI. OpenSpec stays the authority on the grammar, and its CLI and skills can run on the same repo. Every step below ran on a fresh Node project with spec-ctx 0.7. The output lines are real and trimmed. The same steps run in CI as `tests/paths/fresh.sh`.

## What spec-ctx adds

OpenSpec links a delta requirement to its main spec requirement by header text. A reword of the header breaks the link. spec-ctx gives every requirement and scenario an ID that stays: `REQ-<CAP>-NNN` for a requirement and `SCN-<CAP>-NNN-N` for a scenario. It indexes those IDs, links them to code and tests, and runs a task loop on top: `task next`, `task start`, `task done`. A task closes only when its `Verify:` command exits 0. The run leaves an evidence file.

## Install

spec-ctx runs through `npx`. Node 22 is the floor.

```bash
npx -y spec-ctx@latest init --all
```

The rest of this guide writes `npx -y spec-ctx@latest` as `specctx`. `npm install -g spec-ctx` puts `specctx` on your path.

## Try it on a toy project

The toy project is the online shop from the README. Delivery is free for orders of 50 dollars or more. The change `free-delivery` lowers this limit to 35 dollars. Its only task says "Lower the limit for free delivery", but it does not say how far or in which file.

Paste this block in a shell. It builds the project, gives each requirement an ID, and asks for the context of the task. It needs Node 22, `git`, and `npx`.

<!-- try:begin -->
```bash
set -e
mkdir -p spec-ctx-try && cd spec-ctx-try && git init -q
mkdir -p openspec/specs/orders openspec/changes/free-delivery/specs/orders src tests
cat > openspec/specs/orders/spec.md <<'MD'
# orders

## Purpose
How a customer orders goods in the shop, and what an order costs.

## Requirements

### Requirement: Delivery fee
The shop SHALL add a delivery fee of 5 dollars to an order.

#### Scenario: Small order
- **WHEN** a customer orders goods for 20 dollars
- **THEN** the customer pays 25 dollars

### Requirement: Free delivery
The shop SHALL deliver for free when the goods cost 50 dollars or more.

#### Scenario: Order at the limit
- **WHEN** a customer orders goods for 50 dollars
- **THEN** the delivery is free
MD
cat > openspec/changes/free-delivery/proposal.md <<'MD'
## Why
Many customers leave just below the limit.

## What Changes
- Lower the limit for free delivery to 35 dollars.
MD
cat > openspec/changes/free-delivery/specs/orders/spec.md <<'MD'
## MODIFIED Requirements

### Requirement: Free delivery
The shop SHALL deliver for free when the goods cost 35 dollars or more.

#### Scenario: Order at the limit
- **WHEN** a customer orders goods for 35 dollars
- **THEN** the delivery is free
MD
cat > openspec/changes/free-delivery/tasks.md <<'MD'
## 1. Free delivery

- [ ] 1.1 Lower the limit for free delivery
MD
printf '## Context\nOne line of code holds the limit.\n' > openspec/changes/free-delivery/design.md
printf '// REQ-ORD-002\nexport const fee = (goods: number) => (goods >= 50 ? 0 : 5);\n' > src/delivery.ts
printf '// Covers: REQ-ORD-002\n' > tests/delivery.test.ts
npx -y spec-ctx init --all
npx -y spec-ctx adopt
sed -i.bak 's/^- \[ \] 1.1 .*$/& [REQ-ORD-002]/' openspec/changes/free-delivery/tasks.md && rm openspec/changes/free-delivery/tasks.md.bak
npx -y spec-ctx query free
npx -y spec-ctx bundle REQ-ORD-002
npx -y spec-ctx context free-delivery/1.1
npx -y spec-ctx context src/delivery.ts
```
<!-- try:end -->

`adopt` gives the rule the ID `REQ-ORD-002`. The code and the test already name this ID, and the `sed` line writes it at the end of the task. In a real project you do that by hand. `context free-delivery/1.1` then prints the rule with the new limit, and it names the code and the test. The last command goes the other way, from the file to its rule.

The block uses no loop command. `## The specctx-run skill` in [the reference](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md) shows the loop.

## Fresh path

Start in a Node project that has a `src/` and a `test/` folder and runs `node --test`.

```bash
$ specctx init --all
wrote spec-ctx.toml
wrote openspec/templates/spec-driven-ids/spec.md
wrote openspec/templates/spec-driven-ids/tasks.md
wrote .claude/skills/specctx-run/SKILL.md
wrote openspec/specs/
wrote openspec/changes/archive/
wrote openspec/config.yaml (rules, operations)
wrote .gitignore (5 lines)
templates: openspec/templates/spec-driven-ids/ (spec.md, tasks.md hold the ID placeholders)
next: specctx status
```

What this did:

- `spec-ctx.toml` holds the scan globs. It found `code = ["src/**"]` and `tests = ["test/**"]` on its own.
- `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` with `schema: spec-driven` are the OpenSpec layout. `init` makes each one that is missing. spec-ctx runs no OpenSpec program there.
- `[gate] markdown = []`. The gate lints no markdown until you set the globs.
- `openspec/config.yaml` keeps `schema: spec-driven`. Its new `rules` tell the agent to take IDs from `specctx id new` and name the templates path. Its `operations.apply` guidance says that a task closes only with `specctx task done`. A `rules` key that existed keeps its items and gains the ones it lacked.
- `.gitignore` gets `.ctx/index.json`, `adopt-report.md`, `.ctx/current.json`, `.ctx/gate-log.jsonl`, and `.ctx/handoff.md`. The rest of `.ctx/` is meant for git.
- The `specctx-run` skill under `.claude/skills/` and `.agents/skills/` runs the loop below.

Create a change and allocate IDs.

```bash
$ specctx new change add-greeting
Created change 'add-greeting' at openspec/changes/add-greeting/
next: specctx next

$ specctx id new REQ GRT
REQ-GRT-001

$ specctx id new SCN GRT --for REQ-GRT-001 --count 2
SCN-GRT-001-1
SCN-GRT-001-2
```

`new change` writes only `.openspec.yaml`. Copy `proposal.md`, `design.md`, `specs/<capability>/spec.md`, and `tasks.md` from `openspec/templates/spec-driven-ids/` and fill them in. The two headers that matter:

```markdown
### Requirement: REQ-GRT-001 Greet by name
#### Scenario: SCN-GRT-001-1 A name is given
```

Give the spec a `## Purpose` of 50 characters or more. `check --strict` fails on a shorter one. Each task cites its requirement and names the command that proves it:

```markdown
- [ ] 1.1 Add `greet(name)` in `src/greeting.js` [REQ-GRT-001] Verify: `node --test test/greeting.test.js`
- [ ] 1.2 Cover both scenarios in `test/greeting.test.js` [REQ-GRT-001] Verify: `node --test`
```

Check before any code. `check --strict` holds the validator for specs and changes.

```bash
$ specctx check --strict
0 findings
```

## The task loop

```bash
$ specctx status
add-greeting  done 0  open 2
next: specctx task start add-greeting/1.1

$ specctx task next
add-greeting/1.1  Add `greet(name)` in `src/greeting.js`
reqs: REQ-GRT-001
verify: node --test test/greeting.test.js

$ specctx task start add-greeting/1.1
-- add-greeting/1.1 | openspec/changes/add-greeting/tasks.md:5 | open | requested
- [ ] 1.1 Add `greet(name)` in `src/greeting.js` [REQ-GRT-001] Verify: `node --test test/greeting.test.js`

-- REQ-GRT-001 | openspec/changes/add-greeting/specs/greeting/spec.md:3 | active | ref from add-greeting/1.1
### Requirement: REQ-GRT-001 Greet by name
...
-- bundle 626 chars, 148.7% of 421 chars of spec text
```

`task start` prints the `context` answer for the task. It holds the task line and the requirement it cites with its scenarios. It holds the code and test lines that tag it, the design decision that refers to it, and the deltas and designs of the change. An agent reads this and nothing else under `openspec/`. The footer compares the bundle to all spec text. On a two task project the bundle is bigger than the spec text, because it also carries the task line. On a real tree the ratio drops to a few percent.

Write the code with a tag that names the requirement, and the test with a cover tag and the scenario IDs.

```javascript
// REQ-GRT-001
export function greet(name = "world") { ... }
```

```javascript
// Covers: REQ-GRT-001
// SCN-GRT-001-1 SCN-GRT-001-2
test("a name is given", ...)
```

Close the task. `task done` runs the Verify command and refuses on a non zero exit.

```bash
$ specctx task done add-greeting/1.1
done add-greeting/1.1. Evidence: .ctx/evidence/add-greeting/1.1.json

$ specctx task done add-greeting/1.2
done add-greeting/1.2. Evidence: .ctx/evidence/add-greeting/1.2.json
```

The checkbox in `tasks.md` is now `[x]`. The evidence file records the Verify command and its exit code. It also holds a hash of each file that the task line names, that Verify names, or that changed since `task start`. A tag alone adds none. `check --strict` reports a task when one of those files changed after `task done` wrote its evidence.

## A retitle under a stable ID

Change the title of the requirement header in the delta. Keep the ID.

```bash
$ sed -i 's/REQ-GRT-001 Greet by name/REQ-GRT-001 Greeting text for a caller/' \
    openspec/changes/add-greeting/specs/greeting/spec.md

$ specctx check --strict
0 findings
```

The task, the code tag, and the test tag still point at `REQ-GRT-001`. spec-ctx does not care about the title.

The archive does. It matches a MODIFIED delta to the main spec by header text. A second change that retitles `REQ-GRT-001` in a MODIFIED block needs a RENAMED block, or `specctx archive` refuses the delta. `specctx check` prints the block to paste, through the rule `retitle-needs-renamed`:

```markdown
## RENAMED Requirements
- FROM: `### Requirement: REQ-GRT-001 Greet by name`
- TO: `### Requirement: REQ-GRT-001 Greeting text for a caller`
```

Paste it into the delta above the MODIFIED block. Archive then moves the new title into `openspec/specs/greeting/spec.md` under the same ID.

A scenario is different. A MODIFIED block keeps every scenario title, because OpenSpec matches a scenario by its full title. A new title reads as a lost scenario, and `check` and `archive` refuse it. To retitle a scenario, write a REMOVED block and an ADDED block with a new ID.

## The gate

`gate` runs `check --strict`, both markdown linters, the native validate, and a 500 character length check on active deltas. It stops at the first failure.

```bash
$ specctx gate --strict
check: ok (strict)
linters: ok (0 file(s))
validate: ok (strict)
spec-length: ok
```

The linters read the globs in `[gate] markdown`. The default is empty, so `linters: ok (0 file(s))` is the normal line until you opt in. The native validate step starts no process. The archive and the steps after it:

```bash
$ specctx archive add-greeting -y
Change 'add-greeting' archived as '2026-10-28-add-greeting'.

$ specctx check --strict
0 findings

$ specctx handoff write
wrote .ctx/handoff.md

$ specctx gate --strict
spec-length: ok
```

All five exit 0. `openspec/specs/greeting/spec.md` carries `REQ-GRT-001` with its scenarios.

## From 0.6.0

A repo that still holds `[gate] openspec` in `spec-ctx.toml` opts in again. The key still runs upstream, now after the native validate and only when every native step passed. Set the key to `""` or delete it to stay offline. Pin the version of the OpenSpec package in the key, so a new release cannot change the result. The entry for [`[gate] openspec`](reference.md#config-reference) shows the pin. A baselined fault fails the `upstream` step, because upstream has no baseline.

## Existing project

- Run `specctx init --all`. It prints `next: specctx adopt` when headers need an ID.
- Run `specctx adopt` to write the IDs. It derives the capability code from the folder name. `adopt --dry-run` shows each ID first.
- Run `specctx context <task>` for the specs, code, and tests that the task needs.
- Then, to gate the old debt, run `specctx baseline write` and `specctx gate --strict`. Commit the baseline with a subject that starts with `baseline:`.
- The full path with its rules is in [`docs/reference.md`](reference.md#two-paths).

## Things to know

- An agent may run the upstream `/opsx:propose` skill. That skill does not know about `specctx id new`. The `specctx-run` skill plans a change with the ID commands, and the rules that `init` merges into `openspec/config.yaml` name them too.
- `[ids] caps` in `spec-ctx.toml` is a guard, not a requirement. `id new REQ GRT` and `check` work with `caps = []`. Set it when you want `check` to reject an unknown code.
- `specctx new change` writes `.openspec.yaml` only. The templates with the ID placeholders live in `openspec/templates/spec-driven-ids/`. `init` prints that path and one rule in `openspec/config.yaml` names it. The rules carry the header format into every artifact instruction.
- The `task start` footer can read over 100 percent on a tiny project. The bundle holds decisions and task lines, which are not spec text.
- `handoff write` after the last archive prints `change: none` and `evidence: 0 task(s)`. It counts active changes only. The evidence files stay under `.ctx/evidence/<change>/`.
- `specctx task next` exits 1 with `no open task` when no change is active. Exit 1 is the findings code, not a crash.
- After archive the change sits under `openspec/changes/archive/`. `specctx check` catches the retitle case with `retitle-needs-renamed`.
- Each question is one file under `.ctx/questions/`. A project from 0.8 or earlier keeps its old `.ctx/questions.json`, and spec-ctx reads both. `specctx handoff ask "<text>"` adds one and `specctx handoff resolve <n> "<answer>"` closes it. A plan or archive question needs `--approve` or `--reject`, and a rejection keeps the stop. `handoff.md` shows both lists.
- `specctx handoff ask --change <c> "<text>"` gives the question to change `<c>`. `--task <id>` gives it to one open task. The question holds only the work that waits for the answer. With no other work, `specctx next` returns `ask` with `human: true` until a human resolves the question. `--plan` marks the question as the plan approval. Only a `--plan` question ends the plan stop. A plain question during planning has `stage: design`. The `specctx-run` skill runs the plan stop command that `next` prints.
- Commit `.ctx/evidence/`, `.ctx/questions/`, `.ctx/baseline.json`, and an old `.ctx/questions.json`. Keep `.ctx/handoff.md` out of git. `handoff write` makes it again in each clone. `init` puts the per session files in `.gitignore`.
