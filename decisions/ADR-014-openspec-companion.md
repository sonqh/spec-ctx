# ADR-014 A companion for OpenSpec projects

Status: accepted. Date: 2026-12-01. ADR-016 replaces the product line, the order of work, "What stops", and the 1.0 condition on 2026-12-23. Decisions 2 to 5, decision 8, and the contract stay in force. The owner accepted it after the merge of PR #45. The lead drafted it with the product owner, the architect, and the developer. It changes ADR-011 where the table below says so. ADR-003, ADR-007, and ADR-010 stay in force. ADR-013 stays proposed and parked.

## Context

The owner first planned to leave OpenSpec, because the OpenSpec team showed no interest in spec-ctx. On 2026-11-30 OpenSpec listed spec-ctx on its community page. The owner now wants to keep OpenSpec, to reach its users.

Facts on 2026-12-01:

- OpenSpec lists spec-ctx on its [community page](https://openspec.dev/docs/community). The page source is [`docs-lab/community/index.md`](https://github.com/Fission-AI/OpenSpec/blob/16e69c1e2a394472fa10c91ec9864f79c62a48fa/docs-lab/community/index.md#L37), added in commit [`16e69c1`](https://github.com/Fission-AI/OpenSpec/commit/16e69c1e2a394472fa10c91ec9864f79c62a48fa) of [pull request 2324](https://github.com/Fission-AI/OpenSpec/pull/2324). spec-ctx is in the table `Community projects`, line 37: "CLI that assigns stable IDs to requirements and scenarios and gives agents the relevant specs for each task."
- The page says the listed projects "are independently maintained and are not endorsed by OpenSpec". The listing is not a schema row, not an integration, and not a promise of support.
- The same table lists 9 other projects. Four are viewers or dashboards. Three automate the workflow. One reports test coverage. spec-ctx is the only one about context for one task.
- Upstream [`@fission-ai/openspec`](https://www.npmjs.com/package/@fission-ai/openspec) 2.2.0, tag [`v2.2.0`](https://github.com/Fission-AI/OpenSpec/tree/v2.2.0), is the latest release and the pinned version. It has no requirement IDs, no ID graph, no task level context, and no evidence. It has `instructions`, `status`, 12 workflow skills, and `references`.
- npm publishes `spec-ctx@0.6.0`. That release needs the OpenSpec CLI. `main` holds 0.7, changes 073 to 077, not released.
- An adopted repo still passes `openspec validate --all --strict` of 2.2.0, on 0.6.0 and on `main`. Upstream `openspec archive` accepts ID headers. This repository at `682b11f` passes 17 of 17. See [the evidence report](../docs/dogfood/openspec-companion.md).
- One rule on `main` breaks that. REQ-CHK-020 and REQ-CHK-021 of change 076 match a scenario of a MODIFIED block by ID and let a delta drop a retired scenario. Upstream raises an ERROR for a scenario omitted by name, in [`src/core/validation/validator.ts` lines 801 to 811](https://github.com/Fission-AI/OpenSpec/blob/144692617240da9d96ccbb41eae320833e910074/src/core/validation/validator.ts#L801-L811). A delta can pass `specctx check --strict` and fail `openspec validate`.
- Upstream changed its grammar 6 times from 2026-11-06 to 2026-11-30: [`83053dd`](https://github.com/Fission-AI/OpenSpec/commit/83053dd821f03fbc63374d793aa5dfa185ac5600), [`c887ab0`](https://github.com/Fission-AI/OpenSpec/commit/c887ab073e0fd27dbce28e51aff078efe238e457), [`499602e`](https://github.com/Fission-AI/OpenSpec/commit/499602e82cd2e389586a8b781f27deb8737d8537), [`168a5ea`](https://github.com/Fission-AI/OpenSpec/commit/168a5eacc639f9625f6c151613bcb5c46cb2c236), [`a1213fc`](https://github.com/Fission-AI/OpenSpec/commit/a1213fcdc768948034a48d8837c9e0543d124e16), and [`e0fdff3`](https://github.com/Fission-AI/OpenSpec/commit/e0fdff34466f1adf93d90cdb0e4382bcf0b6fd3d). Two of them reject more input: [`83053dd`](https://github.com/Fission-AI/OpenSpec/commit/83053dd821f03fbc63374d793aa5dfa185ac5600) adds an ERROR and [`499602e`](https://github.com/Fission-AI/OpenSpec/commit/499602e82cd2e389586a8b781f27deb8737d8537) adds a WARNING that fails `--strict`.
- Baselines: 0 stars and 1 fork. The 14 day traffic is 41 views and 5 unique visitors, and the only referrer is github.com. All 44 issues and pull requests come from the owner.

## Options

| Option | Value for an OpenSpec user | Maintenance | Compatibility risk | Reversibility |
| --- | --- | --- | --- | --- |
| A. ADR-011 unchanged, a spec framework of its own | Low. A second grammar drives this user away. | High. Native runtime, 079, `split`, and records. | High. The 076 rule and more. | Low once the grammar splits. |
| B. Companion that ports every upstream change | Medium to high | About 16 to 28 hours a month | Medium, held by the contract | Medium |
| C. Thin companion, retrieval only, native runtime frozen | High on the core job | Low to medium | Low | High |
| D. C, with upstream as the authority and an external repo as the 1.0 gate | High | About 5 to 8 hours a month | Lowest. Upstream wins on any difference. | High. spec-ctx writes nothing upstream rejects. |

The hours are estimates by the architect. A port of one upstream rule costs 3 to 6 hours.

## Decision

We choose option D.

1. spec-ctx is a companion for OpenSpec projects. It is not a spec framework of its own. The line: "Stable IDs for your OpenSpec requirements, and one command that gives your agent only the specs, code, and tests that one task touches."
2. The upstream OpenSpec CLI is the authority. When `specctx` and `openspec` disagree on a repo, spec-ctx has a bug.
3. The native validate, archive, and `new change` of 0.7 stay. spec-ctx claims parity with the pinned upstream version only. It never accepts grammar that the latest upstream release rejects. A new upstream rule that rejects more gets a port within one change cycle. Other upstream changes wait.
4. spec-ctx adds no grammar to a path that upstream validates. Extensions live in `spec-ctx.toml`, in a `**Key**:` metadata form that upstream skips, or outside `openspec/changes/*/specs/`. Each extension is opt in.
5. "No OpenSpec CLI required" leaves the headline. The README says that spec-ctx works with or without the OpenSpec CLI.
6. The product matches the description on the OpenSpec community page: a CLI that assigns stable IDs and gives agents the relevant specs for each task. Context for one task leads the README headline and the order of work.
7. The README states four outcomes in this order. The agent gets the context of one task. Each requirement links to its code and tests. A task closes only after its Verify command passes. Work resumes in a new session. Stable IDs are the means, not the headline. The loop skill `specctx-run` is optional. An agent triggers it, and it calls `next`, `task start`, and `task done`.
8. Never call the listing "official support" or "endorsement".

## Changes to ADR-011

| ADR-011 item | Verdict | Change |
| --- | --- | --- |
| Decision 1, native life cycle | Stays | Parity with the pinned version. Port new rejections. |
| Decision 2, the grammar stays | Stays | Change 081 reverts the 076 rule that matches scenarios by ID. |
| Consequences, "a spec framework of its own" | Replaced | spec-ctx is a companion. Upstream is the authority. |
| Decision 3, 1.0 condition on the reference fork | Changed | The first condition: one public OpenSpec repo that the owner does not own passes the contract after `adopt`. The fork run becomes a second measure. |
| Decision 4, file limit and `split` | Parked | A later `split` writes nested folders `<cap>/<sub>/spec.md`. Upstream reads only files named `spec.md`. |
| Decision 4, one file for each record | Parked | When it returns, records live outside `openspec/changes/*/specs/`. |
| Decision 5, bootstrap skill and pinned invariants | Stays, after the measures | Invariants live in `spec-ctx.toml`, never in the `context` key of `config.yaml`. |
| 0.8, ID kinds (change 078) | Stays | It lands on `main` after the contract test. A guard refuses `site = "heading"` under `openspec/specs/`. |
| 0.8, `amends` and `supersedes` (change 079) | Parked | In OpenSpec a MODIFIED delta is the amendment. The work stays on branch `feat/0.8-record-model` at `9cbf148`. |
| 0.8, query log | Stays | A layer 1 measure of ADR-010. |
| 1.0, `lint` in its own package | Moved | After 1.0. |

## Compatibility contract

"Compatible with OpenSpec" means that these hold for every supported upstream version:

- C1. `specctx adopt` on the fixture repos gives a tree that passes `openspec validate --all --strict`.
- C2. The `check --strict` verdict equals upstream on `tests/fixtures/validate`.
- C3. `specctx archive` output equals upstream byte for byte on `tests/fixtures/archive` and `tests/fixtures/archive-replay`, except the listed known differences.
- C4. `specctx new change` gives the same tree as upstream on `tests/fixtures/planning`.
- C5. No spec-ctx writer emits grammar that upstream rejects. The writers are `adopt`, `new change`, `archive`, and the `init` templates.
- C6. spec-ctx reads requirement IDs from header text. Upstream reads the same header as plain title text.
- C7. spec-ctx writes no key to `config.yaml` or `.openspec.yaml` beyond the ones upstream defines.

The test:

- A new workflow, `.github/workflows/upstream.yml`, runs each week and on demand. It is not a required check.
- It runs against the floor version 2.2.0 and the npm `latest` version. It stops early when `latest` has not changed.
- The recorder scripts gain a compare mode that writes nothing.
- A failure opens or updates one `upstream-drift` issue in this repository. The next change ports the rule, records a known difference, or marks the version unsupported.
- Cost: about 40 minutes of Actions time a month, an estimate.

## Order of work

Each item names one OpenSpec change. None exists yet.

1. `080-readme-truth`: write the README again with the `ste-humanize` skill. Retrieval leads, and the loop skill follows as an option. Correct the Status section, add the 0.6.0 note, and document how to undo `adopt`. This blocks 0.7.0.
2. `081-scenario-match-by-name`: match a MODIFIED scenario by its whole title again, remove REQ-CHK-020 and REQ-CHK-021, and keep the check for a retired ID in an active change. This blocks 0.7.0.
3. Release 0.7.0 when the owner asks, with a `release:` commit.
4. `083-upstream-compat-contract`: C1 to C7 as requirements, the weekly workflow, and a docs page for a repo that uses both CLIs.
5. `084-external-recall-bench`: label 20 tasks on 2 or 3 public OpenSpec repos that the owner does not own. Labels come from the task text and the delta, never from tags added by hand.
6. `085-context-first-touch`: free text in `context` points to `query`, and a task that cites no requirement falls back to the deltas of its change.
7. `086-query-log`: the query log of ADR-010.
8. Change 078 lands on `main` with the guard above.

## What stops

2026-12-01: the owner approved one gate feature, the opt-in upstream validate of change 082. The upstream contract change becomes 083, and later items shift by one.

- Change 079, as designed.
- `split` and the file limit.
- Bug and feedback record kinds, and the ADR-013 trial.
- New gate, lint, and Action features, and the move of `lint` to its own package.
- New grammar in any path that upstream validates.
- The reference fork as the only 1.0 condition.

## Measures

We review on 2027-01-30.

| Signal | Baseline on 2026-12-01 | Continue | Change | Leave the channel |
| --- | --- | --- | --- | --- |
| Views referred by openspec.dev or the OpenSpec repo | 0 | 10 or more in total | 1 to 9 | 0 |
| Unique visitors in 14 days | 5 | 15 or more in 2 snapshots | 6 to 14 | 5 or fewer |
| npm downloads in a week | To collect, see below | 2 times the baseline for 4 weeks after 0.7.0 | Higher, with no people | Flat |
| People who are not the owner: issue, discussion, pull request, or star | 0 | 3 or more | 1 or 2 | 0 |
| Public repos with `spec-ctx.toml` and `openspec/` | 0 | 1 or more | none | 0 |
| Upstream drift issues | none | Each closed within 7 days | Ports exceed half of all changes | none |

How we collect them, with no telemetry in the engine:

- Each Monday the owner runs `gh api repos/sonqh/spec-ctx/traffic/views` and `gh api repos/sonqh/spec-ctx/traffic/popular/referrers`. The output goes to `docs/metrics/traffic-YYYY-MM-DD.json`. GitHub keeps only 14 days, so a missed week loses data.
- The npm counts come from `https://api.npmjs.org/downloads/range/<start>:<end>/spec-ctx` on the owner's machine. This session could not reach that host. The first run sets the baseline. CI runs and `npx` runs inflate the count.
- People and repos come from `gh api` on issues, stargazers, forks, and code search.

The rule on 2027-01-30:

- Continue when the referrer signal holds, and at least one of the people or repo signals holds.
- Change when traffic rises and adoption stays at 0. Fix the first touch path and the README, then run one more window of 30 days.
- Leave the channel when every signal stays at its baseline. Keep only the contract.

## Disagreements

The roles agreed on option D after one review. The record:

- The architect first wanted to scope 079 down and keep it. The product owner wanted to park it. The architect agreed to park it, because MODIFIED already holds the amendment.
- The architect first wanted nested `split` now. The product owner parked it until a user asks. The architect agreed.
- The architect first wanted the external repo as a second 1.0 condition. The product owner made it the first. The architect agreed.
- The architect first allowed an opt in for the 076 rule. The product owner wanted it reverted. The architect agreed and checked that the revert is safe for this repository.
- On the frozen runtime the product owner wanted a plain freeze. The architect showed that a plain freeze breaks C5 when upstream rejects more. Decision 3 holds both views: parity with the pinned version, and a port of each new rejection.
- The developer listed a check of MODIFIED, REMOVED, and RENAMED archive parity as a blocker. The lead notes that the replay goldens of change 074 cover all three on 35 cases. The manual run of the developer tested ADDED only.

## Consequences

- spec-ctx depends on upstream for its grammar. A new upstream rule costs a port.
- spec-ctx gives up a grammar of its own. Amendment records and file splits wait for a user who asks.
- The work on branch `feat/0.8-record-model` stays there until each item returns by this order.
- That branch holds IDs that `main` does not know: REQ-IDX-016 to REQ-IDX-020, REQ-CHK-022 to REQ-CHK-025, REQ-QRY-031 and REQ-QRY-032, with their scenarios. `id new` on `main` would hand them out again. Before a change on `main` allocates an ID in one of these capabilities, merge the specs and `decisions/retired-ids.md` of that branch, or allocate above its highest number. The README `Archived:` line and the total row of `## Measured` also conflict, so `stats --write` runs again after the merge.
- The 1.0 date depends on an external OpenSpec user, which the owner cannot schedule.

Refs: ADR-003, ADR-007, ADR-008, ADR-010, ADR-011, ADR-013
