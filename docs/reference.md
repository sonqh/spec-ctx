# spec-ctx reference

The README tells the story. This page holds the details: install, the two paths, every command, the config file, the linters, and the GitHub Action.

The examples use `specctx`. With `npx`, write `npx -y spec-ctx` in its place.

## Install

spec-ctx needs Node 22. Run it in any project. `init` makes the `openspec/` layout that is missing.

```bash
npx -y spec-ctx init --all                           # from npm
npm install -g spec-ctx                              # puts specctx on your path
npx -y github:sonqh/spec-ctx#<sha> init --all        # from git, for an unreleased commit
```

The git form builds the package on install with Node only. Pin a commit SHA. A branch name such as `main` also works, but it moves. Each GitHub release also carries a single binary for Linux and macOS.

Install the skill alone with `npx skills add sonqh/spec-ctx` or `specctx init --skills`.

`init --all` does these things:

- It writes `spec-ctx.toml`.
- It copies the templates with ID placeholders to `openspec/templates/spec-driven-ids/`. The project keeps the stock `schema: spec-driven`.
- It adds the spec-ctx `rules` and `operations` to `openspec/config.yaml`. Upstream OpenSpec injects the rules into every artifact instruction.
- It installs the `specctx-run` skill into `.claude/skills/` and `.agents/skills/`.
- It makes `openspec/specs/`, `openspec/changes/archive/`, and `openspec/config.yaml` when they are missing. It runs no OpenSpec program. spec-ctx works with or without the OpenSpec CLI, and OpenSpec stays the authority on the grammar.
- It adds five lines to `.gitignore`: `.ctx/index.json`, `adopt-report.md`, `.ctx/current.json`, `.ctx/gate-log.jsonl`, and `.ctx/handoff.md`. The rest of `.ctx/` is meant for git, the question files included. `.ctx/local/` holds the run journal and `verify.log`, and its own `.gitignore` keeps it out of git. When `.gitignore` does not list `.ctx/index.json`, a new index goes to `.ctx/local/` too.

## Two paths

[`docs/getting-started.md`](https://github.com/sonqh/spec-ctx/blob/main/docs/getting-started.md) walks the fresh path with real output.

### Fresh project

```bash
npx spec-ctx init --all
specctx gate --strict
```

`init --all` asks no question. It merges the ID rules into an existing `rules` key of `openspec/config.yaml` item by item and prints `merged openspec/config.yaml rules (<n> added)`.

### Existing OpenSpec project

You can look first. `context`, `query`, `related`, and `bundle` work before `init` and `adopt`, and they change no file that git tracks. See [A project with no IDs](#a-project-with-no-ids).

```bash
npx spec-ctx init                       # prints `next: specctx adopt` when headers need an ID
specctx adopt                           # writes the IDs into main specs and active deltas
specctx context <task>                  # the specs, code, and tests that the task needs
```

`adopt --dry-run` shows the ID that each header gets and writes nothing. `adopt` ends with the `context` command for the next open task. Add a requirement ID in square brackets to the task line for a direct link. Use `init --all` if you also want templates, rules, and the loop skill.

Then, to gate the old debt, record it and run the gate. Commit the baseline with a subject that starts with `baseline:`.

```bash
specctx baseline write
specctx gate --strict
```

- `adopt` gives an ID to every requirement and scenario header without one, in `openspec/specs/` and in the deltas of active changes. A delta header gets the main ID by its text or through its RENAMED line. A delta header that matches neither keeps its text and goes into `adopt-report.md`.
- `adopt` derives a capability code from each folder name, for example `UA` for `user-auth`. It writes the codes into `spec-ctx.toml`. Rename a code there before the IDs spread.
- `adopt` runs `check` before and after the write. A finding that the write added undoes every file. A second run prints `nothing to adopt`.
- `baseline write` records the debt of the day in `.ctx/baseline.json`. The debt has five kinds. Ticked tasks without evidence. Legacy tasks without a citation or a Verify code span. Delta headers that match no main requirement. Hard lint findings per file and rule on the gate globs. `check` hides that debt and prints `baselined: <n>`. `gate` fails the lint step only when a count rises. New debt still shows.
- `gate` compares `.ctx/baseline.json` with the copy at the merge base of `HEAD` and `[gate] base`, default `origin/main`. A new entry fails the `baseline` step. Commit a grown baseline with a subject that starts with `baseline:` to pass once. In CI, check out with `fetch-depth: 0`, so the merge base exists. Without git or a merge base the step prints `skipped`.
- `[gate] markdown` in `spec-ctx.toml` names the markdown globs that `gate` lints. `init` writes `[]`, so the gate lints nothing until you opt in.
- Legacy tasks stay in the baseline until an agent adds `[REQ-...]` citations and a `Verify:` code span. `specctx baseline prune` then drops them. No command adds a single entry.

Both paths have an end to end test on upstream OpenSpec: `tests/paths/fresh.sh` and `tests/paths/existing.sh`. `tests/paths/rules-only.sh` shows that the merged `rules` reach the stock `spec-driven` schema.

## How it finds the context

The ID is the stable key. A reword of a header does not change it. The index is the graph of IDs: tasks, requirements, scenarios, decisions, code tags, and test tags. A decision record joins the graph through its `Refs:` line.

```mermaid
graph LR
  T["task add-mfa/1.3"] -->|cites| R["REQ-UA-004"]
  R -->|scenario| S1["SCN-UA-004-1"]
  R -->|scenario| S2["SCN-UA-004-2"]
  R -->|"// REQ tag"| C["src/login.ts"]
  R -->|"Covers:"| X["tests/login.test.ts"]
```

`context <task|ID|path|change>` walks the edges of this graph inside a character budget. It prints one provenance line for each block. `query <term>` finds an ID by a word. `bundle <ID>` prints one body.

`related` prints each neighbor and the reason for the link:

```text
$ specctx related REQ-UA-004
scn  SCN-UA-004-1  active  openspec/changes/add-mfa/specs/user-auth/spec.md:8  scenario of REQ-UA-004
scn  SCN-UA-004-2  active  openspec/changes/add-mfa/specs/user-auth/spec.md:12  scenario of REQ-UA-004
task  add-mfa/1.3  done  openspec/changes/add-mfa/tasks.md:7  task cites REQ-UA-004
code  src/login.ts:1  active  src/login.ts:1  implements REQ-UA-004
test  tests/login.test.ts:1  active  tests/login.test.ts:1  covers REQ-UA-004
```

## Ask for the context

`specctx context <task|ID|path|change>` takes one input and prints the spec text that relates to it, with one provenance line for each block.

- A task gets the requirements it cites and the code and test lines that tag them. It also gets the decisions that name them, and the deltas and designs of its change. `task start` prints this same answer.
- A file gets the requirements it tags and the code and test lines of those requirements, so its own tests appear.
- When two active changes modify one requirement, the text of the change that you ask about prints, and then the main version. The text of the other change does not print.
- Words are no input. `specctx context "how does login work"` exits 2. It prints `to search by words, run: specctx query how does login work` on stderr. A missing path such as `src/missing.ts` and an unknown ID get no such line.

This is the output for task `045/2.1` of this repository, with the text of each block left out:

```text
$ specctx context 045/2.1
-- 045/2.1 | openspec/changes/archive/2026-10-30-045-query-by-file/tasks.md:11 | done | requested | declared | fresh
-- 045/D2 | openspec/changes/archive/2026-10-30-045-query-by-file/design.md:22 | archived | design named in 045/2.1 | structural
-- 045/D3 | openspec/changes/archive/2026-10-30-045-query-by-file/design.md:23 | archived | design named in 045/2.1 | structural
-- REQ-IDX-008 | openspec/specs/index/spec.md:137 | active | delta in change of 045/2.1 | structural | verified
-- REQ-IDX-009 | openspec/specs/index/spec.md:150 | active | delta in change of 045/2.1 | structural | verified
-- REQ-QRY-005 | openspec/specs/query/spec.md:76 | active | delta in change of 045/2.1 | structural | verified
-- REQ-QRY-006 | openspec/specs/query/spec.md:93 | active | ref from 045/2.1 | declared | verified
-- REQ-QRY-008 | openspec/specs/query/spec.md:106 | active | delta in change of 045/2.1 | structural | verified
-- src/graph/files.ts:1 | src/graph/files.ts:1 | active | implements REQ-QRY-006 | verified
-- tests/query/file-edges.test.ts:1 | tests/query/file-edges.test.ts:1 | active | covers REQ-QRY-006 | verified
-- src/graph/related.ts | src/graph/related.ts | active | named by 045/2.1 | declared
-- tests/query/bundle.test.ts | tests/query/bundle.test.ts | active | named by 045/2.1 | declared
-- tests/query/related.test.ts | tests/query/related.test.ts | active | named by 045/2.1 | declared
```

### A project with no IDs

This needs version 0.9.0 or later. A requirement with no ID gets a name from its folder and its title:

```text
$ specctx query timeout
user-auth#session-timeout  req  modified  openspec/changes/add-mfa/specs/user-auth/spec.md:23  Session timeout
add-mfa/1.2  task  done  openspec/changes/add-mfa/tasks.md:6  Shorten the session timeout to 15 minutes
```

- A name works where `context`, `bundle`, and `related` take an ID, such as `specctx context user-auth#session-timeout`.
- A name follows its title. After a new title, the old name is an unknown ID.
- A long title gives a name of at most 40 characters, then `~` and four hex digits. Two titles that differ only in signs, such as `Support C` and `Support C++`, get the digits too.
- No file of the project holds a name. Each build of the index makes the names again.
- Citations, evidence, `check`, `stats`, `next`, and the gate need IDs. `adopt` writes them.

### A task with no citation

`context` cannot know which requirement such a task needs. So it guesses. The requirements of the change print by the words that they share with the task line. One line after the task says so:

`note: <task> cites no requirement that the index holds. The requirements of its change print in the order of the words that they share with the task. This order is a guess. Add a [REQ-...] citation.`

- A word in a title counts three times, and a rare word counts more. The text from `Verify:` on does not count.
- With no shared word, the requirements print in the order of their IDs or names.
- The main version of these requirements prints last, when there is room.
- With fewer than two requirements, the note says that the blocks come from the change and the paths that the task names.
- In a project with no ID, the note does not ask for a citation.

### Only what the task cites

`specctx context <task> --direct-only` prints the task and the requirements that its line cites, with their scenarios. It prints no card for a delta, a design, a decision, a code line, a test line, or a named file. It selects these blocks before the budget applies, so a `truncated:` line or a marker names only them.

- A requirement prints once. The text comes from the change of the task when that change is active and holds it. Else it comes from the main spec, so an archived task reads the current text.
- A task with no citation prints with this line: `note: <task> cites no requirement that the index holds. With --direct-only, only the task prints. Add a [REQ-...] citation.`
- A cited ID that the index lacks gets one line in place of its block: `note: <task> cites <ID>, which the index does not hold. Run specctx check --strict.` Several IDs share the line. `complete` covers the selected blocks, so it can still be true.
- The flag needs a task. Another input exits 2, and so does the flag with `--depth`.

A review needs the whole change, so leave the flag out there.

### The budget

`bundle` gives the same answer for one input. It also takes several inputs, `--block`, and `--all`. Every entry has a card, which is its provenance line. The card ends with trust labels: the provenance of the link (`declared`, `tagged`, `structural`, `verified`) and, for a task or a requirement, its evidence state (`fresh`, `stale since <path>`, `no evidence`, `verified`, `unverified`). `--json` lists the printed blocks with both labels and gives `used`, the length of the blocks. When the text passes the budget, the output fills in five steps. Each step runs in print order.

1. The cards of the requirements that a task cites.
2. The code and test cards.
3. The bodies of those requirements.
4. The cards of the specs, the decisions, the tasks, and the changes.
5. The bodies of those entries.

Then the archived decisions and the entries two steps away print whole or not at all.

A card whose body did not fit ends with `| body omitted`. Run `bundle <ID>` to get that body. The cards of a repeat line of one file and the `named by` cards fill after the bodies of cited requirements. They can go to `truncated:`. The `truncated:` line names only the entries that lost their card, and is not in the budget. The input itself never drops. Its block prints also when it is longer than the budget, and then the output ends with `over budget: <used> of <budget> characters`.

For a task, `bundle` also prints one card for each file that the task line names in backticks. The reason is `named by <task>`. These cards print after the `implements` and `covers` lines. A path that is no file, or that already has a line, prints no card. The note of [a task with no citation](#a-task-with-no-citation) is outside the budget. Such a task also gets the main requirements of the deltas of its change, with the reason `delta of <key>`. A delta header with no ID resolves by its capability and its folded title. A tie, a miss, and a REMOVED header give none.

Do not take the output as a full answer when the `truncated:` line or a marker is there. With `--json`, the fields `omitted`, `body_omitted`, `chars`, `budget`, and `complete` give the same facts. `omitted` lists the entries with no card. `body_omitted` lists the entries with the marker. `complete` is true when both lists are empty.

### Ask about a file

`related`, `context`, and `bundle` take a file path where they take an ID. The reason on each line tells you how strong the link is.

- `implements` comes from a code tag.
- `covers` comes from a `Covers:` tag.
- `mentions` comes from a path in backticks in a task line of an active change.

```text
$ specctx related src/util/hash.ts
adr  ADR-004  active  decisions/ADR-004-tasks-md-is-the-view-evidence-is-the-record.md:1  ref from REQ-TASK-004
req  REQ-CHK-003  active  openspec/specs/check/spec.md:64  ref to REQ-TASK-004
req  REQ-STAT-002  active  openspec/specs/metrics/spec.md:19  ref to REQ-TASK-004
req  REQ-TASK-004  active  openspec/specs/task-workflow/spec.md:89  implements, tag at src/util/hash.ts:1
req  REQ-VER-004  active  openspec/specs/verify-runner/spec.md:37  ref to REQ-TASK-004
scn  SCN-TASK-004-1  active  openspec/specs/task-workflow/spec.md:94  scenario of REQ-TASK-004
task  002/3.3  done  openspec/changes/archive/2026-10-24-002-ids-and-tasks/tasks.md:17  task cites REQ-TASK-004
```

A path that is not a file in the repository exits 2. A file with no links prints `no links: <path>` and exits 0.

### Ask what a file affects

`specctx impact <file>` prints what an edit of one file touches. It reads the direct edges only: the code tags, the `Covers:` tags, and the task lines that name the file. It prints three sections.

- `requirements` lists each requirement with `verified` or `unverified` and the reason for the link. A task line that names the file adds the requirements that task cites, with the reason `task names <path> in <task>`.
- `tasks` lists the active tasks that cite those requirements or name the file. Each task has its state: `fresh`, `stale since <path>`, or `no evidence`.
- `verify` is the plan. It holds the `Verify:` commands of those tasks and of archived tasks, once each. Active tasks come first. A command whose path names a missing file stays out. The plan shows 10 commands. `--all` shows the rest. `--archived` lists the archived tasks. `--json` prints the same facts.

```text
$ specctx impact src/stats/write.ts
impact src/stats/write.ts
requirements (3)
  REQ-STAT-005  verified  implements, tag at src/stats/write.ts:1  Gate log and series
tasks (0)
verify (8)
  bun run build && bun test tests/stats
archived: 9 tasks, 1 Verify commands dropped. Use --archived to list the tasks.
```

`related` lists every neighbor to a depth, with no state and no command. `impact` stops at the direct edges and adds the state and the plan. A path that is not a file exits 2. A file with no links prints `no links: <path>` and exits 0.

### Ask about a change or a task

`related`, `context`, and `bundle` take a change key or a folder name where they take an ID. A change reaches the requirements and scenarios of its delta specs and the capabilities they touch. For example, `specctx related 045` lists the 5 requirements and 13 scenarios of change 045, then `cap/index` and `cap/query`.

A task reaches the same delta entries and the design decisions that its line names, for example `specctx related 045/2.1`. A requirement reaches its capability, and `related cap/query` lists the requirements of one capability. A modified requirement shows its main version beside the delta. The index stores only the `change` and `cap` entries and the design links of tasks. The other edges come from the folder structure when you ask. `query` hides the `change` and `cap` entries unless you pass `--kind change` or `--kind cap`.

## Commands

| Command | Use |
| --- | --- |
| `build` | Write `.ctx/index.json`. Every other command rebuilds a stale index first, and also the index of another version of spec-ctx. |
| `status` | Active changes with task counts, the current task, and open questions. The current task comes from `.ctx/current.json`, which `task start` writes, as in `next`. |
| `next` | The next action of the loop from the files on disk: `plan`, `cite`, `start`, `work`, `fix`, `repair`, `gate`, `archive`, `ask`, `stop`, or `skill`. `--json` prints one object. For `skill`, see [Skills of your project](#skills-of-your-project). For an open question, see [Questions](#questions). When no task is open and a ticked task has a `verify-misses-req` finding, `next` returns `repair` with the state `oracle_missing` and a `task reopen` command, before the gate. After that, damaged evidence gives `repair` with the state `evidence_invalid`. A changed Verify gives the state `verify_drift`. Stale evidence of a command task gives `repair` with the state `evidence_stale` and the command `task reverify <c>`. At the `archive` action the command is `<run> archive <c> -y`, the native command. Flag: `--change`. The planning state comes from the files of the change, for the schema `spec-driven`. While a file is missing, `plan` prints the file to write. After `proposal.md` it first asks for your approval. Another schema gives `stop` with the state `planning_unsupported`. |
| `query <term...>` | Entries that hold every term, ranked by BM25. When no entry holds every term, it ranks the entries that hold some and prints a `note:` on stderr. `--exact` keeps the old rule: every term, the score 3, 2, and 1, and no fallback. Flags: `--kind`, `--change`, `--limit`, `--all`, `--exact`. |
| `context <task\|ID\|path\|change>` | The spec text, code lines, and test lines that relate to one input, in a budget. `task start` prints the same answer. Flags: `--budget`, `--depth`, `--direct-only`. See [Only what the task cites](#only-what-the-task-cites). |
| `related <ID\|path\|change>` | Linked entries with the reason for each link. A file path or a change works too. Flags: `--depth`, `--all`. |
| `impact <path>` | The requirements that a file touches, the tasks that cite them with their state, and the `Verify:` commands as a plan. Flags: `--archived`, `--all`. |
| `results [change\|ID]` | Each requirement, its scenarios, and their test results from your JUnit reports. It runs no test. See [Test results](#test-results). |
| `bundle <ID\|path\|change...>` | The answer of `context` for several inputs. Flags: `--budget`, `--depth`, `--all`, `--block`. |
| `check` | ID and link integrity. `--strict` adds test coverage and evidence. For an active change, the coverage rules start when the change has a task and no open task. While a task is open, or when the change has no task, `--strict` prints `deferred: <change>  <n> untested delta items, <k> open tasks` for the delta items that have no test yet. A count of 1 is singular. `--strict --json` holds the same in a `deferred` array. A clean result with a `deferred:` line does not show that the tests are complete. A change with no task shows `0 open tasks`. `retitle-needs-renamed` names a retitled delta header that needs a RENAMED pair before `specctx archive`. `--strict` reports `delta-without-purpose` for a delta of a new capability with no `## Purpose` text, because `specctx archive` copies that section into the new main spec. `check` warns `placeholder-purpose` for a main spec whose Purpose reads as `TBD`, `TODO`, or the archive placeholder. `--strict` reports `spec-length` for a delta requirement over 500 characters, at the line of its header, with the count and the limit. `--strict` reports `verify-misses-req` for a ticked task of an active change. It fires when the Verify names test files and none of them has a `Covers:` tag for a cited REQ. A path, a folder above the file, or a glob names a test file. A Verify that names no test file, such as `npm test`, gives no finding. Plain `check` prints it as a warning. `bad-after`, `unseen-after`, `lane-overlap`, and `shared-req` check the [lanes](#lanes). |
| `id new`, `id retire` | Allocate and retire IDs. |
| `task reverify <c>` | Run the `Verify:` command of each done task of change `<c>` whose recorded files changed. Tasks with the same command and cwd share one run. It first checks the evidence of every done task: `evidence-invalid` or `verify-drift` stops it before any run. It reads every recorded file before the runs and again after them. It writes `verify`, `files`, and `verified_at` only when every run passed and no file changed. `at` and `diff` keep the values of the close. It never reopens a task, ticks a box, or commits. A failed run writes `.ctx/evidence/<key>/reverify.fail-<n>.json`. At `[loop] max_attempts` it adds a question with `stage: reverify`. A drift adds a question with `stage: drift`. `--json` prints one summary. |
| `task next`, `start`, `verify`, `done`, `reopen` | The task state machine. `task done` writes the full output of each Verify run to `.ctx/local/verify.log`. After a failure it prints the last 20 lines and `full output: .ctx/local/verify.log`. `task verify` writes no log. `task reopen` deletes the evidence file and keeps the reason, the time, and the old `diff` in `.ctx/local/reopen/`. The next close adds them to the `reopens` list of the new evidence. It writes no `reopened-<n>` copy. `task start` refuses a task when another worktree or branch holds its lane. `task done` refuses an open task that another place runs or closed, unless it is the current task here. See [Lanes](#lanes). `task done` refuses a Verify that names test files when none of them covers a cited REQ. It does not run the command, exits 1, and prints `verify-misses-req <task>` with the hint. `--json` prints `hint`, `reqs`, `rule`, and `task`. A finding in the baseline does not count. |
| `lanes` | The lanes of the active changes, and who works on each. Flags: `--change`, `--json`. See [Lanes](#lanes). |
| `handoff write`, `ask`, `resolve` | The session handoff and its open questions. Each question is one file under `.ctx/questions/`. `ask --plan` writes a plan question. `ask --task <id>` writes a question on one open task. `ask --change` writes an archive question only when `next` returns `archive` for the change. A plan or archive question needs `--approve` or `--reject`, and a rejection keeps the stop. When two open questions have one number after a merge, `resolve` takes `<n>-<key>`, the name of the file. |
| `ran <name> "<result>"` | Record that a skill of `[skills]` ran. It exits 1 when `next` does not ask for this skill. Flag: `--change`. See [Skills of your project](#skills-of-your-project). |
| `init` | Config file, ID templates and rules, and skills. Flags: `--schema`, `--skills`, `--all`, `--force`. |
| `adopt` | IDs for a project without them. `--dry-run` writes nothing. |
| `baseline write`, `prune` | The debt ratchet in `.ctx/baseline.json`. |
| `new change <name>` | Create `openspec/changes/<name>/` with `.openspec.yaml` (`schema: spec-driven` and the local date), as OpenSpec 2.2.0 does. Add `openspec/specs/`, `openspec/changes/archive/`, and a one line config when none exists. It exits 1 for a bad name, an existing change, or a schema other than `spec-driven`, and writes nothing. It has no `--json`. |
| `archive <change>` | Merge the delta specs of `openspec/changes/<change>/` into `openspec/specs/`, then move the change to `openspec/changes/archive/YYYY-MM-DD-<name>/` with the local date. The merge applies RENAMED, REMOVED, MODIFIED, then ADDED, by requirement name. A new capability takes the `## Purpose` of its delta, or the OpenSpec placeholder. It runs the native merge. It refuses and writes nothing in these cases. A RENAMED line has no pair. A name repeats, or it sits in two sections. MODIFIED or RENAMED names a missing spec. A scenario drops. A change has no delta and no `skip_specs`. The target spec has a structure fault. A rebuilt spec has a validator error. An open task refuses without `-y`. The proposal rules (`## Why` of 50 to 1000 characters, `## What Changes` not empty) print as warnings. Flag: `-y`, `--yes`, `--json`. `--json` prints one object: `change`, `archived` (the folder name), `specs` (one `{capability, added, modified, removed, renamed}` per written spec), and `warnings`. |
| `commit task`, `plan`, `archive` | One git commit for one scope of work, with `[loop] commit = "task"`. With `"off"` each prints `commit: off`. See [One commit per task](#one-commit-per-task). |
| `gate` | `check`, the baseline against the merge base, both markdown linters, the native spec rules, and the 500 character length check on active deltas. The native `validate` step runs no OpenSpec process. With `[gate] openspec` set, the `upstream` step then runs that command and compares the verdicts. With `--strict` it prints `ok` from the `check` step. Without `--strict` it fails on an error of the native rules that the baseline does not hold. A change that has only its `proposal.md` passes, because `next` stops there for the owner. With a `tasks.md` or a markdown file under `specs/`, a missing delta is an error again. The lint step skips the rule `synonym-rotation` of `lint ste`, so a file that fails `lint ste` on that rule alone still passes the gate. |
| `lint tells`, `lint ste` | The two markdown linters. Flags: `--baseline`, `--disable`, `--json`, `--selftest`. |
| `stats` | The metrics of this repository. `--write` saves them to `docs/metrics/`. A second write on the same day keeps the old change rows and the gate rows, adds rows for new changes, and recomputes the total. It also sets the path and the total row under `## Measured` in `README.md`, when that section has both. ADR-015 deprecates the column `stale_catches`. `task reverify` reopens no task, so the column stops growing. |
| `help <command>` | The page of one command. `specctx <command> --help` prints the same page. |

Every command takes `--root <path>` and `--json`. A task ID takes the change key, such as `008/1.1` or `add-mfa/1.1`, or the full folder name. A number without a key, such as `1.1`, works when one active change holds that task. Outside an OpenSpec project every command but `init` exits 2.

Exit codes:

- 0 for success.
- 1 for findings or a failed Verify command.
- 2 for a usage error.
- 3 for an internal error.

## Config reference

`spec-ctx.toml` sits at the project root. Every key is optional.

```toml
[scan]
specs = ["openspec/specs/**/*.md"]      # main specs
changes = ["openspec/changes/**/*.md"]  # active and archived changes
decisions = ["decisions/*.md"]          # decision records
code = ["src/**"]                       # files with code tags
tests = ["tests/**"]                    # files with Covers tags and scenario IDs
ignore = []                             # globs that the scan skips

[ids]
caps = []                               # capability codes. Empty means any code is valid.
task_pattern = '\d+\.\d+'               # the task number in a tasks.md checkbox
brackets = false                        # true: adopt, id new, and init --schema write [REQ-UA-001] in headers. The scan reads both forms.

[ids.paths]
UA = "user-auth"                        # capability path of each code. adopt writes the derived ones.

[bundle]
budget = 8000                           # characters
depth = 1

[verify]
timeout_s = 600
junit = []                              # globs of the JUnit reports of your tests. Empty means off.

[gate]
markdown = []                           # globs that gate lints. Empty means no lint. This repo opts in.
base = "origin/main"  # the ref whose merge base holds the baseline that gate compares with
openspec = ""                           # opt in: the command of the upstream validate. Empty means off.

[loop]
max_attempts = 3                        # Verify failures on one task before task done writes a question
archive = "ask"                         # "ask" stops before archive for a human. "auto" lets the loop archive.
commit = "off"                          # "task" writes one git commit per task, plus a plan and an archive commit. See below.

[skills]
plan = []                               # skills that next names before the plan question
review = []                             # skills that next names after the last task

[cli]
run = "specctx"                         # the prefix of every command that spec-ctx prints. init writes npx -y spec-ctx@<version> under npx.
```

The key `[gate] openspec` opts in to the validate of the OpenSpec CLI. It holds a command. `gate` runs `<command> validate --all --no-interactive --json`, with `--strict` for `gate --strict`, in the project root, after every native step passed. It prints `upstream: ok` or `upstream: fail`, and names each difference from the native verdict. The variable `SPECCTX_OPENSPEC` wins over the key. A set but empty variable is off, and so is an empty key. The 0.6.0 value `npx -y @fission-ai/openspec@latest` opts in too, and `init` never writes the key. Pin the version, for example `@fission-ai/openspec@2.2.0`. Upstream has no baseline, so a baselined fault fails `upstream`. OpenSpec refuses a change that has only its `proposal.md`, so `upstream` fails until that change has a delta. That is no bug. Any other difference between the two CLIs is a spec-ctx bug. See [Report a bug](#report-a-bug) and `https://github.com/sonqh/spec-ctx/issues`. For a repo that uses both CLIs, see [A repo with both CLIs](upstream.md).

The change name is the first folder under the fixed prefix of the `changes` glob. The fixed prefix is the literal path before the first wildcard. With `work/changes/**/*.md`, the file `work/changes/a/tasks.md` belongs to the change `a`. Under an `archive/` folder, the change is the next folder without its date. A file directly under the prefix has the change `main`. With several globs, the first glob that matches the path and yields a folder wins. `check`, `next`, and `gate --rerun` still read `openspec/changes`.

With `brackets = true`, `init --schema` installs templates with `[REQ-<CAP>-NNN]` and `[SCN-<CAP>-NNN-N]` in the headers. The merged rules show the same form. Task citations, `Refs:` lines, and tags stay bare. After you change the value, run `specctx init --schema` again. It switches each template and rule that you did not edit. It keeps the ones you edited, unless you add `--force`.

### Your own ID kinds

A project can keep its own IDs next to REQ, SCN, and ADR. Declare each grammar in an `[[ids.kind]]` table:

```toml
[[ids.kind]]
name = "fr"                             # lower case, not a built-in kind
pattern = 'FR-\d{3}'                    # a JavaScript regular expression, tested alone against the whole ID
site = "heading"                        # "heading" or "title"
level = 3                               # heading only: 1 to 6, default 3
label = "Amendment:"                    # optional, heading only: text before the ID
files = ["docs/spec/fr.md"]             # optional globs that limit the defining files
code = true                             # optional, default false: a citation in a code or test file links to the ID
```

A declared kind reads only the files that the `[scan]` globs already cover. `files` narrows that set and never widens it. The default globs cover `openspec/` and `decisions/*.md` only, so add the folder of your IDs, for example `specs = ["docs/**/*.md", "openspec/specs/**/*.md"]`.

A `heading` site is a header of the set level that starts with the ID, bare or in brackets, after the label. A `title` site is a level 1 header in the first 3 lines of a file. YAML front matter at the top of the file does not count. A `Refs:` line in any block can name the ID, and `Refs: none` names none. `query`, `related`, `bundle`, and `context` resolve it, and `query --kind fr` lists the kind. A bad key, name, pattern, or site, or a named group in `pattern`, gives one config error and exit 2. A declared kind never takes a built-in ID. The scan reserves the shapes of REQ, SCN, ADR, tasks, and decisions.

No declared kind defines an ID under `openspec/`, because OpenSpec owns the grammar there (ADR-014). A `files` glob under `openspec/` is a config error. The scan skips a file under `openspec/` for every declared kind, and it also skips a symlink or a scan base whose target is under `openspec/`. A spec there can still name a declared ID in its `Refs:` line.

With `code = true`, each file of the `code` and `tests` globs that names an ID of the kind links to it. The ID can be anywhere in the line, as a whole run of letters, digits, `_`, and `-`. The index holds one entry for each file and ID, at the first line, and `context FR-001` prints it. A file that names an unknown ID gives a `dangling-ref`.

To confirm the setup, run `specctx bundle FR-001` with one of your IDs. It prints the card of the defining header. `check` prints the advisory line `kind-without-entry fr` when a kind has no entry at all. Check `site`, `level`, `files`, and the `[scan]` globs then. `check` also reports `duplicate-task-id` when a tasks file of an active change defines one task number twice. This hard rule applies to every repository, with or without a kind. `baseline write` records an old duplicate as debt.

The index stores the declared kinds and the symlink targets. A change to either rebuilds the index. With no kind declared, the index is the same as before.

The scan tests `pattern` against each header and each reference token. A pattern with heavy backtracking, such as `(a+)+`, can make the build slow. Keep it anchored to a fixed prefix and a bounded count, like `FR-\d{3}`.

### Environment variables

Two environment variables change the engine:

| Variable | Effect |
| --- | --- |
| `SPECCTX_OPENSPEC` | The command of the upstream validate. It wins over `[gate] openspec`. An empty value turns the step off. Only `gate` reads it. |
| `SPECCTX_BASELINE_SUBJECT` | The commit subject that the `baseline` step of `gate` tests for `baseline:`. It replaces the subject of `HEAD`. Tests set it. |

## The specctx-run skill

`init --all` installs one skill, `specctx-run`, under `.claude/skills` and `.agents/skills`. The user types one prompt, such as "build this" or "continue". The skill loops until the change reaches the archive or a human must decide.

1. It runs `specctx next --json`. The engine reads the files on disk and prints one action, such as `start`, `fix`, or `archive`.
2. It runs the exact commands of that action.
3. It runs `specctx handoff write` and repeats.

It stops for a human at the plan and before archive. A Verify command that fails three times writes a question and stops too. The agent never opens `openspec/specs/` by hand, never ticks a checkbox, and never runs `/opsx:apply`. The skill is in [`skills/`](https://github.com/sonqh/spec-ctx/blob/main/skills/).

Release 0.8.0 also installed three short skills that only name `specctx-run`. They are `specctx-bootstrap`, `specctx-next`, and `specctx-done`. `init` leaves them in place, and you can delete them.

You can run the same commands by hand:

```bash
npx -y spec-ctx new change <name>       # a new change folder. Needs 0.7. The skill plans it
npx -y spec-ctx task next               # the next task and the command that proves it
npx -y spec-ctx task start <task>       # only the spec that this task needs
npx -y spec-ctx task done <task>        # runs that command. A pass ticks the box.
npx -y spec-ctx handoff write           # the state of the work for the next session
```

`status` prints a `next:` line that asks for plan approval with `handoff ask --plan`. The skill handles that step.

A later edit can break a task that passed. `check --strict` names each task whose files changed after its Verify passed. While a change has an open task or no task, it prints a `deferred:` line for the delta items it did not test yet.

## Test results

A `Covers:` tag says which test belongs to a requirement. It does not say that the test ran. For that, spec-ctx reads the JUnit reports of your test runner.

1. Let your test runner write a JUnit report into the project. Bun and Node do not create the folder of the report, and Bun then still exits 0. So keep the folder in git, with a `reports/.gitignore` that holds the two lines `*` and `!.gitignore`. For Bun, put `junit = "reports/junit.xml"` under `[test.reporter]` in `bunfig.toml`. For pytest, add `--junitxml=reports/junit.xml` to `addopts`. For `node --test`, use `--test-reporter=junit` with `--test-reporter-destination=reports/junit.xml`.
2. Name the reports in `spec-ctx.toml`:

```toml
[verify]
junit = ["reports/**/*.xml"]
```

3. Put the scenario ID into the name of the test, such as `SCN-UA-004-1 valid code`. In a language with no dash in a name, write `test_SCN_UA_004_1_valid_code`. The name of the class counts too. For Bun that is the `describe` block. The name of a suite in the report does not count, because Node writes a failed parent test as a suite with no failure. A `Covers:` tag gives no result.

`specctx results` then prints the table. `specctx results <change>` prints the requirements of one change, and an ID prints one requirement.

```text
REQ-UA-004  Second factor
  SCN-UA-004-1  passed     Valid code
  SCN-UA-004-2  skipped    Expired code
2 scenarios: 1 passed, 0 failed, 1 skipped, 0 with no result
report: reports/junit.xml  14 tests
```

- With several tests for one scenario, the worst result counts: failed, then skipped, then passed.
- `no result` means that no test in a report names the scenario.
- A result ends with `(old report)` when a code or test file is newer than the report. After a merge, run the tests again first.
- A requirement that the change removes gets one line and counts in no total.
- A git worktree below the project root keeps its own reports. The table leaves them out.
- The exit code is 0, also with a failed test. It is 1 when a report cannot be read.

With the key set, `task done`, `task verify`, and `task reverify` also read each report that the `Verify:` command wrote. When every test skipped, when no test ran, or when a report cannot be read, the run counts as a failed Verify. The task stays open. A command that writes no report, such as a build, counts by its exit code alone, and `task done` prints a note. A test that needs a device closes its task only on a machine where it runs.

Evidence never records a report, so the next run makes no closed task stale. `gate --rerun` compares exit codes only and reads no report.

Two cases stay open. `node --test` reports a file as one passed test when no test in it matches the filter. When two commands of one `Verify:` write the same report, only the last one counts.

## Questions

A question to you is a decision that the agent must not make. It holds only the work that needs the answer.

- The plan: you approve `proposal.md` alone. The agent then writes the spec and the tasks, and builds. It does not ask a second time.
- A task: `specctx handoff ask --task <id> "<question>"` asks before the work starts. The question holds that task, the later tasks of its lane, and the lanes that wait for it.
- A change: `specctx handoff ask --change <c> "<question>"` holds the whole change.

`next` gives the next free lane, and then the next approved change. The `reason` names each open question. With no other work, `next` returns `ask`. It also returns `ask` in these two cases, because a switch would lose work:

- Files changed since the start of the task that has the question. So ask before the edit.
- The archive of the change waits for your answer. New edits make its evidence stale.

A question that an agent asked in another worktree of this clone holds the same work here:

- `next` gives other work first. With none, it returns `stop` with `state: lanes_busy`, and the reason names the worktree.
- Answer the question in that worktree. The answer counts in all worktrees at once. Until the merge, the reason of `next` gives its text.
- A plan or an archive question counts only in its own worktree. So one approval starts one agent.
- When nobody works in that worktree any more, `git worktree remove` ends the wait.

`next` does not read the questions of a branch that has no worktree here, not even after a `git fetch`. So a question from another machine counts after you merge its branch.

With `[loop] archive = "auto"`, `next` does not ask before the archive. Use it when you review each change in a pull request.

## Skills of your project

The loop can call your own review skills. You still say only "run". ADR-017 holds the decision. List the skills in `spec-ctx.toml`:

```toml
[skills]
plan = ["product-manager", "architect"]
review = ["docs/skills/review/SKILL.md"]
```

- `plan` runs before the plan question. `review` runs after the last task and before the gate.
- A name is a skill, an agent type, or the path of a `SKILL.md`. It holds only letters, digits, and `. _ : / -`, with no `-` at the start. A bad name, a name that occurs twice in one list, or another key exits 2.
- Both lists are empty by default. Then `next` never returns `skill`. spec-ctx ships no such skill and starts no agent.

`next` returns the action `skill` for one name at a time, with the state `skill_plan` or `skill_review`. The agent runs the skill, fixes what it finds, and runs `specctx ran <name> "<result>" --change <c>`. The record is one file under `.ctx/ran/`. Each skill runs once for each moment. It runs again after you reject the plan or the archive.

The record shows that the step ran. It cannot show that the review was good.

An older copy of the `specctx-run` skill does not know the action. It stops and prints the reason, which holds the way out. Run `specctx init --skills --force` once after the upgrade.

## Report a bug

spec-ctx keeps a small run journal on your machine. It helps the team see where first runs fail. Nothing leaves your machine unless you file a report.

- What it holds: one JSON line per command in `.ctx/local/runs.jsonl`. Each line has the time, the version, the command name, the exit code, the run time, and signals such as `init-ok` or `empty-context`.
- What it never holds: flag values, paths, change names, free-text queries, spec text, or error messages. The one place for IDs is the key `q`.
- The key `q`: a `context`, `task start`, or `bundle` line holds requirement, scenario, and ADR IDs and counts in `q`. It lists the IDs that you asked for and the IDs whose card lost its body. `q` never holds a task or decision ID, a code or test path, or a change name, because those carry names from your repository. A line with `q` stays under 4 KB. A cut list sets `q.cut`.
- The query log: `specctx report` prints a `## Query log` section. It counts the IDs that most often lost their body. A `bundle` call counts as a follow-up when it asks for an ID that a run lost. It must come 30 minutes or less after that run, and before the next `context` or `task start`. The section stays local until you file the report.
- Where it is: `.ctx/local/` in the project root. A `.gitignore` of `*` in that folder keeps it out of git. The file rotates at 256 KB.
- Who reads it: `specctx report`, and `next`. `next` looks there for an agent that waits for a merge. It takes the command, the exit code, the time, and the signals.
- How to turn it off: set `SPECCTX_JOURNAL=0`. This also turns off the stop `merge_first` of `next`.
- How to file a bug:
  1. Run `specctx report > report.md`.
  2. Read `report.md`. Remove what you do not want to share.
  3. Run `gh issue create -R sonqh/spec-ctx --body-file report.md`.

`specctx report` only prints. It never runs `gh` and never uses the network.

## One commit per task

With `[loop] commit = "task"` in `spec-ctx.toml`, the loop writes three kinds of commits for a change. ADR-012 records the decision. The default is `"off"`, so spec-ctx writes no commit until you opt in.

| Commit | Who writes it | What it holds |
| --- | --- | --- |
| `plan: <change>` | `specctx commit plan <c>`, after the human approves the plan | The change folder, new or changed files under `decisions/`, the question files, and the records of the skills. |
| `<task id>: <task text>` | `task done`, after a pass, a `--manual` close, or a repair run | The files of the evidence and its diff, the paths deleted since `HEAD`, the evidence files of the task. It also holds the changed skill copies under `.claude/skills/` and `.agents/skills/`, and the `tasks.md` of the change. It also takes each changed question file. A `tasks.md` at any other path counts as work. A path removed with `git rm` counts, like one removed with `rm`. After the commit, `task done` prints one warning on stderr that lists the untracked files that it left out. Name each in the task line, then run `task reopen <id>` and `task done <id>`. |
| `archive: <change>` | `specctx commit archive <c>`, after the archive steps | The changes under `openspec/`, `decisions/`, `docs/`, and `.ctx/`, plus `CHANGELOG.md` and `README.md`. Each other changed path prints as `left out: <path>`. |

- A task commit uses `git commit --only`, so work that you staged before the task stays staged.
- A task commit also takes each changed file under `.ctx/questions/`, so a question from a lane reaches the merge. A revert of that commit removes it too.
- No commit holds a path that git ignores and does not track, such as `.ctx/handoff.md`.
- `git revert <sha>` of a task commit removes the code, the tests, the evidence, and the checkbox of that task. `next` then returns `start` for it.
- The body of a task commit holds `Refs: <REQ IDs>` and `Verify: <command>`. `git log --grep REQ-TASK-013` lists the commits of one requirement.
- A failed commit, for example from a `pre-commit` hook, keeps the task done. The error names `specctx commit task <id>` for the retry.
- A file that you edit outside the task while it runs joins the task commit when the diff holds it. The evidence holds it too.
- spec-ctx never pushes, amends, or rebases.
- With `"off"`, a reopen keeps only the time and the reason of the old evidence, in `reopens`. Commit before a reopen to keep the rest in git history.
- The local record of a reopen lives on one machine. A close on another machine reads `reopens` from the evidence in `HEAD`, so only the last reason is lost.

## Several branches

Two branches or worktrees can each plan and build a change. Their state merges with no conflict under `.ctx/`.

### Lanes

Several agents can build one plan at the same time.

1. Approve the plan and commit it. A new worktree has only committed files. With `[loop] commit = "task"` the agent makes each commit. With `"off"`, commit the work of each agent before you merge it.
2. Open one worktree for each agent, for example `git worktree add ../work-2 -b work-2`.
3. Say "run" to the agent in each worktree. Each one gets a different part of the plan.
4. When an agent stops, run each `git` command that the reason shows. Then say "run" to it again. With `merge_first`, also say "run" in each worktree that the reason names.

A lane is one group of `tasks.md`. A group waits for all groups before it. One optional line under the heading, before the first task, changes that:

```markdown
## 3. Search page

After: 1

- [ ] 3.1 Build `src/search.ts` [REQ-SEA-001] Verify: `bun test tests/search.test.ts`
```

| Line | The group waits for |
| --- | --- |
| No line | All groups before it |
| `After: 1` | Group 1. Use commas for more than one, as in `After: 1, 2` |
| `After: none` | Nothing |
| `After: 006/2` | Group 2 of change 006 |
| `After: 006` | All of change 006 |

The files of a lane are the paths in the code spans of its task lines. `task start` refuses a lane that shares a file with a running lane. A lane that names no file overlaps every other lane. When another worktree has a different `tasks.md`, the files in its plan count too. A path that an agent adds after both agents started protects only later starts.

An item that names another change waits for proof, not only for ticks. Each closed task with a Verify command needs valid evidence. When it is missing, the reason names the task and `next --change <change>`, which gives the repair.

`specctx lanes` shows each lane, its state, and what holds it:

| State | Meaning |
| --- | --- |
| `ready` | An agent can start it now. The line ends with the command. |
| `running` | A worktree has a current task in it, or another place closed a part of it. |
| `merge` | A branch closed all of its tasks. The line names the branch. |
| `waiting` | It waits for an approval, another lane, or a shared file. |
| `done` | This worktree has all of its tasks closed. |

While a plan with two or more lanes has no closed task in any place, `lanes` also prints its score:

```text
Plan 001-search. It has 5 lanes. At most 2 can run at the same time, and 4 of 6 tasks run one after the other.
  lane 1  starts the longest chain
  lane 2  shares src/one.ts with lane 1
  lane 5  waits for lane 2, and they share no file
```

- The first number says how many agents the plan can use. More agents than that wait.
- The other lines are the longest chain. Look there to split the plan. A lane that waits and shares no file may not need its order.
- The question of a finished plan holds the same sentence. An approval of the proposal comes before the lanes exist, so run `specctx lanes` to see them. The score never blocks a plan.
- The score counts each task as one step and a merge as nothing. The real build is slower. With minutes for each merge, a few larger lanes beat many small ones.
- A plan with a circle has no score. `check` reports the circle as `bad-after`.

Two lanes that share a file wait for each other, also when they belong to two changes. `lanes` ends with these files and the tasks that name them:

```text
Lanes that share a file do not run at the same time. The shared files and their tasks:
  src/cart.ts  001/1.2, 002/1.1
Lane 003/1 names no file, so it runs alone.
```

- Here one agent works on change 001, and the agent for change 002 waits. When you want both to work, move task 002/1.1 into a later group of 002. Give that group the line `After: 1, 001/1`. The `1` is there because an `After:` line replaces the default order. The file then leaves the list, because the plan has an order.
- When the wait does no harm, leave the plan as it is. `next` and `task start` keep the two lanes apart.
- A folder has one line, such as `src  004/1.1 with 001/1.1, 002/1.1`. Here task 004/1.1 names the whole folder, as in `src/**`. The tasks after `with` name files in it. Each of them meets 004/1.1, and this line does not keep them apart from each other.
- Each path in a code span counts, also in "Do not edit `src/cart.ts`". Write such a name without a code span.
- The list compares the changes of this worktree. A change that only another place has is not in it.
- An empty list does not prove that a merge has no conflict. A task can change a file that its line does not name.

What the agents do with the lanes:

- `next` gives each worktree a free lane. With none, it returns `stop` with `state: lanes_busy`. The reason names each worktree, and each `git merge` command to run. This is no failure. When the change is only in another worktree, `next` says to commit it there.
- `next` can also stop once with `state: merge_first`. It means that you can put another agent to work. Two or more lanes can start here, and an agent in another worktree asked for work and got none. The reason gives one `git -C <path> merge <branch>` for each such worktree. When work has no commit yet, the reason says where to commit it first. Run the merge and say "run" there. Then say "run" here. The agent here goes on, also when you merged nothing.
- `next` sees that an agent waits in the run journal of its worktree. With `SPECCTX_JOURNAL=0`, the stop `merge_first` never comes. A worktree that nobody uses any more can look like an agent that waits. Merge into it, or run `git worktree remove <path>`.
- `task start` exits 1 when another place holds the lane, or when a running lane shares a file with it. Run `next` again. The lane of your own current task counts too. Finish that task first, or add `--here`. When two agents start at the same moment, at most one gets the lane.
- `task done` exits 1 for a task that another place runs or closed. When you want it here, run `specctx task start <task> --here` first.
- An agent that stopped for good can hold a lane. Then a human merges its finished commits and removes the worktree. Each step alone can leave the lane held. When it was on its first task, `specctx task start <task> --here` in another worktree is enough. When it left an open question on that task, answer the question too.
- After a reopen, an old branch can still look like the holder of the lane. Merge it, delete it, or use `--here`.
- A lane has no holder until the first `task start` in it.
- `task start` checks neither the order of the lanes nor an open question. Use `next`, which checks both.
- A lane that waits for the answer to a question shows `waiting` with the number of the question.
- The facts come from the worktrees and branches of this clone. The state of another machine is as old as the last `git fetch`. The [questions](#questions) come only from the worktrees.

`check` reads the plan before the build:

| Rule | Level | It reports |
| --- | --- | --- |
| `bad-after` | Hard | An `After:` line in the wrong place, an unknown group, or a cycle |
| `unseen-after` | Warning | A change that this worktree does not have |
| `lane-overlap` | Warning, `--strict` only | Two open lanes of one change with one common file and no order |
| `shared-req` | Warning, `--strict` only | Two changes that modify or remove one requirement with no order |

### State files

- `id new` counts the IDs of the other worktrees, also uncommitted ones, and of each branch that `HEAD` does not contain. `new change` refuses a number that one of them has.
- Both read what git already has. They never fetch. Run `git fetch` first when another machine works on the project.
- Two agents that call `id new` in the same moment can get one ID. `check` reports it after the merge.
- Each question is one file, `.ctx/questions/<n>-<key>.json`. Two branches can both have a question 7. When both are open after a merge, `handoff resolve` takes `7-<key>`, and `next` prints that form.
- A stop follows the newest question by time. So a later rejection wins over an older approval from another branch.
- Archive one change at a time. The archive writes the main specs.

### Move an existing project

1. Upgrade spec-ctx everywhere at the same time: each clone, the CI, and a pinned `npx` version. Version 0.8.0 and older do not see the new question files. Their `next` can then pass an open question or a rejection.
2. Run `specctx init`. It adds `.ctx/handoff.md` to `.gitignore` and keeps your other files. When you use the `specctx-run` skill, also run `specctx init --skills --force`. An older skill does not know each new answer of `next`.
3. Run `git rm --cached .ctx/handoff.md` and commit. `status` prints a note until a commit holds this.
4. Leave `.ctx/questions.json` as it is. spec-ctx reads it and adds no question to it.

When `git pull` of that commit stops on local edits of the handoff, run `git checkout -- .ctx/handoff.md` and pull again. Then run `specctx handoff write`.

## Markdown linters

`specctx lint tells` and `specctx lint ste` replace `scripts/tells-lint.py` and `scripts/ste-lint.py` from the ste-humanize skill. They take the same flags and give the same output and exit codes as the scripts at one commit of ste-humanize-skill. `ORACLE_SHA` in `tests/lint/parity.sh` names that commit, `60bc25a`. Later versions of the skill added rules that the port does not hold, such as the three advisory shape rules `long-paragraph`, `inline-list`, and `buried-sequence`. So the two tools can give different advisory findings for one file. The exit codes still match, because those rules are advisory. They need Node only.

```bash
# before
python3 scripts/tells-lint.py --baseline 0 README.md
python3 scripts/ste-lint.py --baseline 0 --disable synonym-rotation README.md
# after
npx spec-ctx lint tells --baseline 0 README.md
npx spec-ctx lint ste --baseline 0 --disable synonym-rotation README.md
```

## GitHub Action rerun

```yaml
on: pull_request
permissions:
  contents: read
jobs:
  rerun:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: sonqh/spec-ctx@v0
        with:
          rerun: true
          base: origin/${{ github.base_ref }}
```

With `rerun: true` the action runs `specctx gate --rerun` and no other step. It runs the Verify command of each task that the pull request closed and compares the exit code with the evidence. `base` is the ref for the merge base. Without `rerun`, the action ignores `base`.

- A mismatch prints the last 20 lines of the output. When they do not hold all the lines around the first failure, the report also prints the missing ones. The block has at most 40 lines before the failure and 20 after. Each of these lines starts with its number. A failure line starts with `fail:`, `FAIL`, or `(fail)`.
- On `push`, the default base gives a merge base equal to HEAD, so the rerun compares nothing. It prints one line and passes. Pass `base: ${{ github.event.before }}` on push.
- A push that creates a branch gives forty zeros. The rerun prints `rerun: base is the zero commit (a new branch), nothing to compare` and passes.
- After a force push the old commit may be missing from the clone. The rerun then prints `rerun: base <ref> is not in this clone. Fetch it or use fetch-depth: 0` and exits 1.

### The plain gate step

```yaml
- uses: sonqh/spec-ctx@v0
  with:
    version: latest   # npm version, or a git spec such as github:sonqh/spec-ctx#main
    strict: true
```

The action runs `specctx gate`: `check --strict`, both markdown linters, the native validate, and the length check. By default the action runs no OpenSpec program, so an offline machine needs nothing. When `[gate] openspec` or `SPECCTX_OPENSPEC` holds a command, the action runs the upstream validate after the native one.

### The security boundary of rerun

A Verify command is code from the pull request. The boundary:

- Use the `pull_request` and `push` events only. The action exits 1 on any other event.
- Never use `pull_request_target` or `workflow_run` with code from a pull request. The action exits 1 on `pull_request_target`.
- Set `permissions: contents: read`.
- Give the job no secrets.
- For fork pull requests, turn on the repository setting that asks for approval before a workflow runs.
- Check out with `fetch-depth: 0`. The merge base needs full history.

