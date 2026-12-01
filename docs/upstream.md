# A repo with both CLIs

This page is for a repo that uses the OpenSpec CLI and spec-ctx together. spec-ctx works with or without the OpenSpec CLI. OpenSpec is the authority on the grammar of specs. When `specctx` and `openspec` disagree on a repo, spec-ctx has the bug.

## What each CLI does

- OpenSpec owns the spec format, the change folders, and its own commands and skills.
- spec-ctx gives each requirement a stable ID. It gives your agent the specs, code, and tests that one task touches. It runs the `Verify` command of a task and keeps evidence.
- Both CLIs read the same `openspec/` tree. spec-ctx adds no grammar to a path that OpenSpec validates. Its extensions live in `spec-ctx.toml`.

## Where the commands overlap

| Job | spec-ctx | OpenSpec |
| --- | --- | --- |
| Create a change | `specctx new change <name>` | `openspec new change <name>` |
| Validate | `specctx check --strict` and `specctx gate` | `openspec validate --all --strict` |
| Archive | `specctx archive <change> -y` | `openspec archive <change> -y` |

For the same input, spec-ctx aims to write the same tree and the same bytes as the pinned OpenSpec release. Use either CLI for a job. Do not run both on the same change at the same time.

To make `gate` ask OpenSpec too, set `[gate] openspec` in `spec-ctx.toml` or set `SPECCTX_OPENSPEC`. By default `gate` runs the native validate only. See the [reference](reference.md#config-reference).

## The contract

"Compatible with OpenSpec" means that C1 to C7 hold for every version in the weekly check. The check runs against the floor 2.2.0 and the npm latest version.

| Item | What holds | Test today | Weekly check |
| --- | --- | --- | --- |
| C1 | `adopt` gives a tree that passes `openspec validate --all --strict`. | `tests/adopt/write.test.ts` | `scripts/upstream-check.mjs`, the adopt step |
| C2 | The `check --strict` verdict equals upstream on the validate fixtures. | `tests/validate/goldens.test.ts` | `scripts/record-validate-goldens.mjs --compare` |
| C3 | `archive` writes the same bytes as upstream, except the known differences. | `tests/archive/goldens.test.ts` and `tests/archive/replay.test.ts` | `scripts/record-archive-goldens.mjs --compare` and `scripts/record-replay-goldens.mjs --compare` |
| C4 | `new change` gives the same tree as upstream. | `tests/planning/newchange.test.ts` | `scripts/record-planning-goldens.mjs --compare` |
| C5 | No writer emits grammar that upstream rejects. The writers are `adopt`, `new change`, `archive`, and the `init` templates. | `tests/gov/upstream-check.test.ts` | `scripts/upstream-check.mjs` |
| C6 | spec-ctx reads IDs from header text. Upstream reads the same header as plain title text. | `tests/adopt/brackets.test.ts` | `scripts/upstream-check.mjs`, the adopt step |
| C7 | spec-ctx writes no key to `config.yaml` or `.openspec.yaml` beyond the keys that upstream defines. | `tests/gov/upstream-keys.test.ts` | `scripts/upstream-check.mjs`, the `new change` and `init` steps |

The weekly run needs the network. The tests in the table never do. They use a fake command, or the saved output of 2.2.0.

## Report drift

The workflow `upstream.yml` opens one issue with the label `upstream-drift` in the spec-ctx repository when the check fails. It comments on that issue while it stays open. To report a drift you found yourself:

1. Run `specctx report > report.md`.
2. Read `report.md` and remove what you do not want to share.
3. Run `gh issue create -R sonqh/spec-ctx --body-file report.md`.

Name the OpenSpec version and the command that differs. A fix ports the rule, records a known difference, or marks the version as not covered.
