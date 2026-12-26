# spec-ctx

spec-ctx is a light ID retrieval script for OpenSpec repositories, plus prebuilt skills that automate programming on top of it. The CLI is `specctx`. Specs live in `openspec/`. Decisions live in `decisions/`. Every requirement has an ID. Read `decisions/ADR-002-id-scheme.md` once.

## Direction

The owner accepted the direction in `decisions/ADR-016-many-agents-one-repo.md` on 2026-12-23. It binds every agent. It is the only record of direction, order of work, and the 1.0 condition. Older records keep their rules only where its table says so.

Several agents work on one OpenSpec repository. spec-ctx has three jobs:

1. Context. `context <task>` gives an agent only the linked specs, decisions, code, and tests, through the IDs. `query`, `related`, and `bundle` answer the rest.
2. Coordination. The plan divides the work into lanes that share no file. The CLI checks the lanes and shows each agent what the others do. The facts come from git and the files.
3. Proof. Verify, evidence, `check`, and the gate show that a task holds, also after a merge.

- A CLI that reads files. No MCP server, no server of any kind, no LLM call, no embeddings.
- spec-ctx never starts, watches, or merges an agent. It holds no lock. Any orchestrator can read its `--json`.
- Upstream OpenSpec is the authority on the grammar. No spec-ctx writer emits grammar that upstream rejects (ADR-014).
- An answer never looks more complete or more current than it is (ADR-008 item 5).
- Every proposal names its job, its measure, and the reported problem that it answers. `next` names the review of the finished work, from `[skills]` in `spec-ctx.toml`. The agents are in `.claude/agents/`, and they review against this section.
- Do not advertise parallel agents in the README before the feature ships in 0.9.

## First thing in every session

To build a change, run the `specctx-run` skill. It runs `specctx next --json` and acts on the action it gets, until the change reaches the archive or a human must decide. The repo-local `bootstrap-context` skill still loads the specs for one task when you need them by hand. The engine is the TypeScript CLI. Run `bun run build` once if `dist/` is missing. In this repository `specctx` is `node dist/cli.js`.

The loop that the skill runs for every task:

```bash
node dist/cli.js next --json           # the next action, its task, and its command
node dist/cli.js task start <task>     # prints the bundle and sets the current task
# work
node dist/cli.js task done <task>      # runs Verify, writes evidence, sets the checkbox
node dist/cli.js handoff write
```

Tick no checkbox by hand. Allocate IDs with `node dist/cli.js id new`. Do not open `openspec/specs/` or `openspec/changes/*/specs/` by hand. Use `bundle` or `task start`.

## Workflow

- Ask the owner early, and only for a real choice. The owner approves the proposal alone. Then write the spec and the tasks, and build, with no second stop. A new choice becomes a question at once, before the edit, with `handoff ask --task`. Other work goes on.
- Make each choice that is easy to undo yourself. List it in the pull request.
- The archive goes into the pull request, and the merge is the decision of the owner. Never merge without the word of the owner.
- A bug fix that changes no requirement needs no change folder. It needs a test that fails without the fix, and a pull request.
- Run the `architect` agent on a plan only when the change touches stored data or work at the same time.
- A finished change gets one review, before the full test run. Only a wrong result opens a task again. List the rest in the pull request.
- Each agent takes a whole change, in its own worktree.
- Several changes can be active (ADR-016). Plain `next` takes a free lane of an approved change. `lanes` shows who works on what. Archive one change at a time. Run `git fetch` before `id new` and `new change`. Create a change with `node dist/cli.js new change <name>` and plan it with the `specctx-run` skill. Read specs with `specctx bundle` or `specctx query`. Archive with the command that `specctx next` prints, the native `specctx archive`. spec-ctx works with or without the OpenSpec CLI, and OpenSpec is the authority on the grammar. Never run `/opsx:apply`. The `specctx-run` skill replaces it.
- Tag code with its REQ: `// REQ-IDX-001`. Tag tests: `// Covers: REQ-IDX-001`.
- A task closes when `task done` ran its `Verify:` command with exit 0 and wrote the evidence under `.ctx/evidence/`. A Verify runs only the tests of its task.
- Before archive: `check --strict` must exit 0. It holds the native validate. Run it again after archive, before push.
- Run `bun run ci:local` before every push, except a push that holds only a plan. That one needs `node dist/cli.js gate --strict`. The script runs the same steps as CI on this machine and saves GitHub Actions minutes. It is the one full run of a change here, so it comes after the archive. The `pre-push` hook runs it for you. `SPECCTX_SKIP_PUSH_GATE=1` skips the hook and says so.
- `CHANGELOG.md` and `docs/metrics/` change only for a release. `README.md` promises only what the last release does. `docs/CONTRIBUTING.md` has the steps. The pull request names each step that a user must take after the upgrade.
- Write a file in `docs/verification/` only for a measurement or a known limit. The pull request holds the other results.
- With an open pull request, push at a stop for the owner, not after each task. Do not push while CI runs, because each push starts all jobs again. Push earlier only when an agent on another machine waits for the work.
- Run `node dist/cli.js handoff write` before you stop. Commit `.ctx/` with the work. Git ignores the handoff, the index, and the files of one session.

## Writing rules

- Every markdown file follows the `ste-humanize` skill, Human mode. Short sentences. Active voice. No semicolons. No dashes. Bullets for parallel parts. Technical terms stay as the field uses them.
- Help text and error strings in code follow Strict mode.
- Lint: `node dist/cli.js lint tells --baseline 0 <file>` and `node dist/cli.js lint ste --baseline 0 --disable synonym-rotation <file>`. Help text must pass `lint ste --baseline 0` with no disable.

## Hard rules

- No LLM call anywhere in the engine. No daemon, no file watcher. See ADR-003.
- Only Node 22 APIs. No `Bun.` global outside `scripts/`. See ADR-001.
- Runtime dependencies: `smol-toml` only. A new one needs an ADR.
- Never change `version` in `package.json` unless the user asks for a release. A version bump on `main` publishes to npm. The commit subject starts with `release:`. See REQ-GOV-007.
- Tests write only under a temp dir or `tests/fixtures/`. Never the real home or another repo.
- `tests/parity/run.sh` diffs the engine against the goldens in `tests/fixtures/parity-golden/`. A golden changes only with `run.sh --record` and a note in the pull request.

## Stack

TypeScript, Bun for dev and build, Node 22 at run time, `bun test` or vitest, `smol-toml`. No Python.
