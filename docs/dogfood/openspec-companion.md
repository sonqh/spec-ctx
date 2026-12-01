# Dogfood: spec-ctx on a new OpenSpec project

Date: 2026-12-01. This report gives the evidence for [ADR-014](../../decisions/ADR-014-openspec-companion.md). The developer ran it in a temporary directory. Nothing in this repository changed.

## Setup

- Upstream: [`@fission-ai/openspec`](https://www.npmjs.com/package/@fission-ai/openspec) 2.2.0, tag [`v2.2.0`](https://github.com/Fission-AI/OpenSpec/tree/v2.2.0), the latest release and the pinned version.
- spec-ctx path A: the published `spec-ctx@0.6.0` from npm.
- spec-ctx path B: a build of `main` at `682b11f`, which holds 0.7.
- The project: one capability `user-auth` with one requirement and one scenario, and one change `add-mfa` with a proposal, a design, an ADDED delta, and task `1.1`. Plain upstream grammar, with no IDs.

## Steps

| Step | Command | Exit | Key output |
| --- | --- | --- | --- |
| 1 | `npx -y @fission-ai/openspec@2.2.0 --version` | 0 | `2.2.0` |
| 2 | `git init`, then `openspec init --tools claude --scope project --no-animation` | 0 | Writes `.claude`, `.agents`, and `openspec/` |
| 3 | `openspec validate --all --strict`, Purpose of 12 characters | 1 | WARNING, the Purpose is too brief, so strict fails |
| 4 | The same, Purpose of 70 characters | 0 | 2 items pass |
| A1 | `npx -y spec-ctx@0.6.0 init --all` | 0 | Writes `spec-ctx.toml`, templates, and skills |
| A2 | `adopt --dry-run` | 1 | Exit 1 by design. Lists 4 headers to change. |
| A3 | `adopt` | 0 | Adopts 4 headers in 2 files and writes `adopt-report.md` |
| A4 | `context add-mfa/1.1` | 0 | The task card, then the requirement body and its scenario, with the note "cites no requirement" |
| A5 | `context "TOTP second factor"` | 0 | `no such file`. Free text is not a query. |
| A6 | `next` | 0 | `action: cite`, then a `query` command |
| A7 | `openspec validate --all --strict` after `adopt` | 0 | 2 items pass |
| A8 | `archive` and `new change x` | 2 | `unknown command`. 0.6.0 has neither. |
| B1 | The same flow with the `main` build | 0 | The same output. Hints print `specctx`. |
| B2 | `openspec validate --all --strict` after `adopt` | 0 | 2 items pass |
| B3 | `new change try-x` | 0 | Creates the change folder |
| B4 | Cite a requirement and a Verify on task 1.1, then `task start`, `task done`, and `check --strict` | 0 | 0 findings |
| B5 | `archive add-mfa` | 0 | One warning about a short Why section. The archive succeeds. |
| B6 | `check --strict` and upstream validate after the archive | 0 | Both pass |
| C1 | Upstream `openspec archive add-mfa -y` on a repo that `adopt` changed | 0 | Upstream accepts the ID headers |

The lead also ran upstream `openspec validate --all --strict` 2.2.0 on this repository at `682b11f`. All 17 items passed.

## Time to the first useful context

The 5 minute goal of ADR-008 holds with a warm `npx` cache:

- From the first spec-ctx command to the first useful `context` output took 3.1 seconds on 0.6.0.
- The same flow took 0.45 seconds on `main`.

A cold install was not measured. Its download time is unknown.

## Findings

- `adopt` does not lock a user out of OpenSpec. Upstream validate and upstream archive both pass on ID headers.
- No command or document removes the adopted IDs. The only way back is `git checkout` or a revert of the adopt commit. `adopt-report.md` lists each change. The rollback in `adopt --help` is internal. It undoes its own write when `check` finds a new problem.
- A stranger meets two rough edges first. `context` with free text says `no such file`. A task that cites no requirement prints "cites no requirement".
- Upstream has an `openspec context` command with another meaning. It builds a working set across repos, see [`src/commands/context.ts`](https://github.com/Fission-AI/OpenSpec/blob/144692617240da9d96ccbb41eae320833e910074/src/commands/context.ts).

## Upstream drift

- The latest release is 2.2.0, the same as the pinned version.
- Upstream `main` after 2.2.0 holds lifecycle actions, a skill text fix, docs, and CI. No change touches the validate or archive grammar.
- The last grammar changes landed from 2026-11-06 to 2026-11-18, and 2.2.0 holds all of them.

## Release blockers for 0.7.0

1. The 076 rule that matches a scenario by ID breaks contract C5 of ADR-014. Change `081-scenario-match-by-name` removes it.
2. The Status section of the README is wrong about OpenSpec#2157. Change `080-readme-truth` fixes it.
3. No document says how to undo `adopt`. Change `080-readme-truth` adds one line.
4. The version is still 0.6.0 on `main`. A `release:` commit must bump it when the owner asks.
5. Run `bun run ci:local` on the release commit.

The replay goldens of change 074 cover archive parity for MODIFIED, REMOVED, and RENAMED deltas on 35 cases. The manual run above tested ADDED only.

## Proposed README changes

The README on `main` describes 0.7. A user who runs `npx -y spec-ctx` gets 0.6.0 today. These lines change in `080-readme-truth`.

Status, until the release:

> Published: `spec-ctx@0.6.0` on npm. This README describes the next release, 0.7. Version 0.6.0 needs the OpenSpec CLI and has no `new change` or `archive` command.

Status, the upstream line:

> Upstream: the ID scheme has a proposal in OpenSpec#1967. OpenSpec lists spec-ctx on its community page under Community projects. It is an independent project. OpenSpec does not endorse it.

The Archived line names 073 to 077 only after the release.

Under the heading "Try it on your own repo":

> Adopt adds IDs to headers only. OpenSpec validate and archive still pass. To undo, run `git checkout` on `openspec/` or revert the adopt commit. `adopt-report.md` lists each change.

The first line of the README:

> Stable IDs for your OpenSpec requirements, and one command that gives your agent only the specs, code, and tests that one task touches. It works with or without the OpenSpec CLI.

## Unknowns

- The time of a cold install. A run on a clean machine measures it.
- The npm download counts. This session could not reach `api.npmjs.org`. The owner runs the command in ADR-014 to set the baseline.
- The text of OpenSpec issue 2157. The owner reads it before change `080-readme-truth`.
- Whether 0.6.0 `gate` fails or skips with no `openspec` program on the path. It stopped at `check` first.
