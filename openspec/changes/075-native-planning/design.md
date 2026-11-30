# Design

## Context

- The reference is `@fission-ai/openspec@2.2.0`. `new change` lives in `commands/workflow/new-change.js` and `utils/change-utils.js` (`validateChangeName`, `createChange`). The status lives in `core/artifact-graph/` (`instruction-loader.js`, `state.js`, `graph.js`, `outputs.js`) and `core/change-status-policy.js` (`resolveNextStep`).
- `new change` writes `.openspec.yaml` with `schema` and `created`. It adds `openspec/specs/`, `openspec/changes/archive/`, and a one line config when none exists. It writes a `README.md` only when the caller passes `--description`.
- The `spec-driven` schema has four artifacts: `proposal` (`proposal.md`), `specs` (`specs/**/*.md`, needs `proposal`), `design` (`design.md`, needs `proposal`), `tasks` (`tasks.md`, needs `specs` and `design`). An artifact counts as done when its output file exists. `skip_specs: true` makes `specs` count as done and shows it as skipped.
- `next` calls `openspecStatus` in `src/loop/openspec.ts` at step 3 of `decideNext`. It reads two keys of the JSON: `isPlanningComplete` and `nextSteps[0]`. The no-change plan stop prints `${openspec} new change <name>`.
- This repo sets `schema: spec-driven` in `openspec/config.yaml`. The `spec-driven-ids` schema is gone (`LEGACY_SCHEMA_NOTE`). Changes 073 and 074 already read `.openspec.yaml` for `skip_specs` in `src/validate/change.ts`.

## Decisions

- D1 Goldens first. `scripts/record-planning-goldens.mjs --record` copies each fixture under `tests/fixtures/planning/` to a temp dir. It runs `npx -y @fission-ai/openspec@2.2.0` there. It sets `OPENSPEC_TELEMETRY=0` and a temp `HOME`. It saves `expected.json`. `new-<case>` runs `new change chg`. It keeps the exit code and the first error line. It keeps the bytes of every file under `openspec/`, with the date replaced by `DATE`. `status-<case>` runs `status --change chg --json`. It keeps `isPlanningComplete`, `nextSteps`, and for each artifact the `id`, `status`, and `missingDeps`. `--list` prints the cases and exits 1 when a case of D2 is missing. Only a human runs `--record`. Tests never start OpenSpec. Refs: ADR-011, REQ-CLI-017
- D2 The cases. For `new change`:
  - a plain run, a name with a digit prefix, and a bare `openspec/` folder
  - a root with a config and one without
  - each name error of 2.2.0, an existing change, and an unknown schema

  The empty name is a usage error before the name check. For `status`, the cases are these. No file. `proposal.md`. Proposal and specs. Proposal and design. All four. `tasks.md` alone. A `specs/` folder with a text file only. `specs/a/b/spec.md`. An empty `specs/` folder. Two cases set `skip_specs: true`, with and without `proposal.md`. One more case has no `.openspec.yaml`. Refs: REQ-LOOP-023
- D3 Modules. `src/planning/state.ts` holds the graph, the detection, and the step text. `src/planning/newchange.ts` holds the name check and the creation. `src/loop/openspec.ts` loses `openspecStatus`, `PlanningState`, and `StatusResult`. It keeps `openspecCommand`, which `gate` and `commands.ts` import until 076. Refs: ADR-011
- D4 The schema of a change. The order is the `schema:` key of `.openspec.yaml`, then the `schema:` key of `openspec/config.yaml`, then `spec-driven`. A line reader finds the key, as `init` does for its schema check, and strips quotes. The change adds no YAML parser. A name other than `spec-driven` gives `state: planning_unsupported` in `next` and `Unknown schema '<x>'. Available: spec-driven` in `new change`. OpenSpec 2.2.0 gives the second line for an unknown schema too. It also accepts a project schema under `openspec/schemas/`, and the native code does not. Refs: REQ-LOOP-024, ADR-011
- D5 The step text. `resolveNextStep` of 2.2.0 prints `Run openspec instructions <id> --change "<c>" --json ...`. That sentence names the CLI that this change removes. The native text is `Write <path> of <c>, the <artifact> artifact. See the plan action of specctx-run.` with `<path>` as `proposal.md`, `specs/<capability>/spec.md`, `design.md`, or `tasks.md`. The test compares the artifact, not the sentence. It takes the artifact from `nextSteps[0]` of the golden. When all four artifacts have files, `next` goes on. The old fallback `openspec status --change <c>` is gone. A graph with no cycle always has a ready artifact. Refs: REQ-LOOP-024
- D6 `new change` steps. Check the name, then the schema, then that the folder is absent. Then create the folder, `specs/`, `changes/archive/`, the config when it is absent, and `.openspec.yaml`. A failure after the first write removes what the run created, in reverse order. The message of each name error is the text of `validateChangeName`. The date comes from `localDate` of `src/archive/plan.ts`, which D10 of change 074 chose. The command needs `openspec/` under the root, as every command does until 076. It prints `Created change '<n>' at openspec/changes/<n>/` and `next: <run> next`. Refs: REQ-CLI-017
- D7 `--json`. The global flag already exists. `new change --json` prints `{change, path, schema}`. OpenSpec prints absolute paths and a `root` object. The native object holds relative paths and no root. Refs: REQ-CLI-017
- D8 The loop. `decideNext` calls `planningState(root, folder)` at step 3 and builds the no-change command with `rc("new change <name>")`. `status` prints the command of `next`, so it follows. `SPECCTX_OPENSPEC` stays read by `gate`'s config path until 076, and `next` ignores it. The stub script `tests/fixtures/openspec-stub.sh` stays. Change 076 removes it. Refs: REQ-LOOP-022, REQ-CLI-010
- D9 Fixtures. The `no-id-repo` change `add-mfa` has no `design.md`. The native reader needs it, as 2.2.0 does. Task 3.2 adds the file and then fixes every test that builds a change with no `design.md` or that stubs the status. The engineer finds them by running `bun test` once before the edit and keeps the list in `docs/verification/075.md`. The parity fixture change `007-parity-plant` has all four files, so no parity golden changes. Refs: REQ-LOOP-023
- D10 The skill. `skills/specctx-run/SKILL.md` gets a `plan` bullet with the steps. It gets a `Planning artifacts` section with the skeleton of each artifact. The skeleton has four parts. The first is the sections of `proposal.md` (Why, What Changes, Layer and benefit, Out of scope). The others are the delta headers of a spec, the decisions of `design.md`, and the `Verify:` form of `tasks.md`. The text comes from the schema of OpenSpec and the `rules` of `openspec/config.yaml` of this repo. It names no `openspec` command. The `archive` bullet still names `openspec validate --all --strict`. The header still names `[gate] openspec`. Change 076 removes both. The copies are `.claude/skills/specctx-run/`, `.agents/skills/specctx-run/`, and `src/assets.generated.ts`. Refs: ADR-011, REQ-SKL-008

## Not ported

- Schemas other than `spec-driven`, the project and user schema folders, and the `--schema` flag.
- The flags `--description`, `--goal`, `--store`, and the root search for a nearest `openspec/` folder above the current one.
- The implicit root. 2.2.0 creates `openspec/` when none exists. The native command stops with exit 2 until 076.
- The `instructions` command, the templates, the `context` and `rules` injection, the `apply` block of the schema, and `status --all`.
- The warnings for unknown metadata keys, the `skipped` state in `status` text output, and the absolute paths in JSON.
- Glob edge cases of `specs/**/*.md`: braces, symbolic link cycles, and containment checks. The native test is `any .md file at any depth under specs/`.

## Risks / Trade-offs

- A custom schema user loses planning state. The stop names the schema and says it is not supported. The owner accepted that scope in ADR-011 item 2.
- `next` now needs `design.md`. A change that never wrote one stays at the plan step. 2.2.0 behaves the same, and the test of D1 proves it.
- Carry-overs from 073 and 074, not fixed here: the `invalid-spec` baseline key uses an index path, and the per-task commit (`[loop] commit = "task"`) misses some new files. The lead adds them.
- Test churn is large in task 3.2, because many fixtures have no `design.md`. The task runs `bun test` in full and the parity script.
